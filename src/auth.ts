import { Context } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { eq, sql } from 'drizzle-orm';
import { getDb } from './db';
import { users, baUser, baSession, baAccount, baVerification } from './db/schema';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

const BETTER_AUTH_COOKIE = 'better-auth.session_token';

// Unified user type used across the app
export type AppUser = {
  id: number;
  email: string;
  passwordHash: string;
  createdAt: Date | null;
};

export function createAuth(env: { DB: D1Database; BETTER_AUTH_SECRET: string; BETTER_AUTH_URL: string; SEND_EMAIL?: SendEmail }) {
  return betterAuth({
    database: drizzleAdapter(getDb(env.DB), {
      provider: 'sqlite',
      schema: {
        user: baUser,
        session: baSession,
        account: baAccount,
        verification: baVerification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: 6,
      resetPasswordTokenExpiresIn: 3600,
      sendResetPassword: async ({ user, url }) => {
        if (!env.SEND_EMAIL) {
          console.error('[sendResetPassword] SEND_EMAIL binding is missing. Cannot send reset password email.');
          throw new Error('Email service is not configured.')
        }

        console.log('[sendResetPassword] Attempting to send reset email')

        try {
          const result = await env.SEND_EMAIL.send({
            from: { name: 'The DALF Dojo', email: 'noreply@thedalfdojo.com' },
            to: user.email,
            subject: 'Reset your password',
            text: `Click the following link to reset your password: ${url}`,
            html: `<p>Click <a href="${url}">here</a> to reset your password.</p>`,
          })
          console.log('[sendResetPassword] Email accepted by Cloudflare. Message ID:', result.messageId)
        } catch (e: any) {
          console.error('[sendResetPassword] Failed to send reset password email:', e?.message || e, '| Stack:', e?.stack)
          throw new Error(`Failed to send reset password email: ${e?.message || 'Unknown Cloudflare email error'}`)
        }
      },
    },
    emailVerification: {
      expiresIn: 3600,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        if (!env.SEND_EMAIL) {
          console.error('[sendVerificationEmail] SEND_EMAIL binding is missing. Cannot send verification email.');
          throw new Error('Email service is not configured.');
        }

        try {
          const result = await env.SEND_EMAIL.send({
            from: { name: 'The DALF Dojo', email: 'noreply@thedalfdojo.com' },
            to: user.email,
            subject: 'Verify your email for The DALF Dojo',
            text: `Click the following link to verify your email and continue to your account: ${url}`,
            html: `<p>Click <a href="${url}">here</a> to verify your email and continue to your account.</p>`,
          });
          console.log('[sendVerificationEmail] Email accepted by Cloudflare. Message ID:', result.messageId);
        } catch (e: any) {
          console.error('[sendVerificationEmail] Failed to send verification email:', e?.message || e);
          throw new Error('Failed to send verification email. Please try again.');
        }
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      ipAddress: {
        ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for', 'x-real-ip'],
      },
    },
  });
}

export async function getCurrentUser(c: Context): Promise<AppUser | null> {
  const db = getDb(c.env.DB);

  try {
    const auth = createAuth(c.env);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session?.user?.email) return null;

    // Find bridge user by email (case-insensitive to avoid duplicates)
    const [legacyUser] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = lower(${session.user.email})`)
      .limit(1);
    if (legacyUser) {
      // Pre-Better-Auth rows contain a legacy password hash. Never attach those
      // identities to an unverified email-only registration; modern bridge rows
      // (empty hash) and verified legacy users remain backwards compatible.
      if (!legacyUser.passwordHash || session.user.emailVerified) return legacyUser;
      c.set('authFailure', 'legacy_verification_required');
      console.error('[getCurrentUser] blocked unverified legacy identity claim');
      return null;
    }

    // Auto-create bridge user for new Better Auth accounts
    const [newUser] = await db.insert(users).values({
      email: session.user.email,
      passwordHash: '',
    }).returning();
    return newUser;
  } catch (err: any) {
    console.error('[getCurrentUser] error:', err?.message || err);
    return null;
  }
}

export async function logout(c: Context) {
  try {
    const auth = createAuth(c.env);
    await auth.api.signOut({ headers: c.req.raw.headers });
  } catch (err: any) {
    console.error('[logout] signOut error:', err?.message || err);
  }
  deleteCookie(c, BETTER_AUTH_COOKIE);
}

export function authMiddleware() {
  return async (c: Context, next: () => Promise<void>) => {
    const user = await getCurrentUser(c);
    if (!user) {
      const reason = c.get('authFailure') === 'legacy_verification_required' ? '?reason=legacy-verification' : '';
      return c.redirect(`/login${reason}`);
    }
    c.set('user', user);
    await next();
  };
}

export function isAdmin(user: { email: string }, env: unknown): boolean {
  const adminEmails = (((env as any)?.ADMIN_EMAILS) || '').split(',').map((e: string) => e.trim()).filter(Boolean);
  return adminEmails.includes(user.email);
}

export function adminMiddleware() {
  return async (c: Context, next: () => Promise<void>) => {
    const user = await getCurrentUser(c);
    if (!user) {
      const reason = c.get('authFailure') === 'legacy_verification_required' ? '?reason=legacy-verification' : '';
      return c.redirect(`/login${reason}`);
    }

    if (!isAdmin(user, c.env)) {
      return c.text('Forbidden', 403);
    }

    c.set('user', user);
    await next();
  };
}

// Types
declare module 'hono' {
  interface ContextVariableMap {
    user: AppUser;
    authFailure: string;
  }
}
