import { Context } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { eq, sql } from 'drizzle-orm';
import { getDb } from './db';
import { users, baUser, baSession, baAccount, baVerification } from './db/schema';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

const BETTER_AUTH_COOKIE = 'better-auth.session_token';

type AuthEnv = {
  DB: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  SEND_EMAIL?: SendEmail;
};

// Unified user type used across the app
export type AppUser = {
  id: number;
  email: string;
  passwordHash: string;
  createdAt: Date | null;
};

export function createAuth(env: AuthEnv) {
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
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        const db = getDb(env.DB);
        let legacyUser: { id: number; passwordHash: string } | undefined;
        try {
          [legacyUser] = await db
            .select({ id: users.id, passwordHash: users.passwordHash })
            .from(users)
            .where(sql`lower(${users.email}) = lower(${user.email})`)
            .limit(1);
        } catch (err: any) {
          // Do not skip Better Auth's built-in revocation when this optional
          // migration lookup fails. Any legacy hash remains intact and locked.
          console.error('[onPasswordReset] legacy lookup failed:', err?.message || err);
          return;
        }

        // Modern accounts use Better Auth's built-in revocation below. The
        // extra fail-safe is needed only while migrating a protected legacy row.
        if (!legacyUser?.passwordHash) return;

        // Never clear the legacy marker unless session revocation succeeded.
        // If any later write fails, the row remains locked and can be recovered
        // by requesting and completing a fresh reset link.
        await db.delete(baSession).where(eq(baSession.userId, user.id));
        await db.update(baUser)
          .set({ emailVerified: true, updatedAt: new Date() })
          .where(eq(baUser.id, user.id));
        await db.update(users)
          .set({ passwordHash: '' })
          .where(eq(users.id, legacyUser.id));
      },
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
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      ipAddress: {
        ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for', 'x-real-ip'],
      },
    },
  });
}

/**
 * Some pre-Better-Auth bridge rows have no corresponding ba_user. Provision
 * only that empty identity so Better Auth can issue its normal reset email.
 * No credential or session is created; the legacy row remains locked until
 * onPasswordReset completes the migration.
 */
export async function prepareLegacyPasswordReset(request: Request, env: AuthEnv): Promise<void> {
  const body = await request.clone().json().catch(() => null) as { email?: unknown } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email) return;

  const db = getDb(env.DB);
  const [legacyUser] = await db
    .select({ email: users.email })
    .from(users)
    .where(sql`lower(${users.email}) = lower(${email}) AND ${users.passwordHash} <> ''`)
    .limit(1);
  if (!legacyUser) return;

  await db.insert(baUser).values({
    id: crypto.randomUUID(),
    name: null,
    email: legacyUser.email.toLowerCase(),
    emailVerified: false,
  }).onConflictDoNothing();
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
      // A legacy hash means this row predates Better Auth. Only a completed
      // password reset may clear it; email verification alone never unlocks it.
      if (!legacyUser.passwordHash) return legacyUser;
      c.set('authFailure', 'legacy_reset_required');
      console.error('[getCurrentUser] blocked unmigrated legacy identity claim');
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
      const reason = c.get('authFailure') === 'legacy_reset_required' ? '?reason=legacy-reset' : '';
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
      const reason = c.get('authFailure') === 'legacy_reset_required' ? '?reason=legacy-reset' : '';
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
