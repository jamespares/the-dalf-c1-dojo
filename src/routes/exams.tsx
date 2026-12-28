import { Hono } from 'hono';
import { eq, desc, and } from 'drizzle-orm';
import { getDb } from '../db';
import { exams, attempts } from '../db/schema';
import { authMiddleware, isAdmin } from '../auth';
import { DashboardLayout } from '../components/DashboardLayout';
import { Headphones, BookOpen, PenTool, Mic, ArrowRight } from '../components/Icons';
import { ensureStaticPapers, displayExamTitle, isStaticExamTitle } from '../data/seed-papers';
import { computePassReadiness, PASS_THRESHOLD_TOTAL } from '../lib/pass-readiness';
import { getAttemptScoreMax } from '../lib/formatters';

const examRoutes = new Hono<{ Bindings: CloudflareBindings }>();

function sectionRoute(section: string): string {
  switch (section) {
    case 'CO':
      return 'listening';
    case 'CE':
      return 'reading';
    case 'PE':
      return 'writing';
    case 'PO':
      return 'speaking';
    default:
      return section.toLowerCase();
  }
}

examRoutes.get('/exams', authMiddleware(), async (c) => {
  const user = c.get('user');
  const db = getDb(c.env.DB);

  await ensureStaticPapers(db);

  const allExams = await db
    .select()
    .from(exams)
    .where(eq(exams.status, 'active'))
    .orderBy(desc(exams.createdAt));

  // Prefer static curated papers; hide legacy AI-generated unless admin
  const visibleExams = isAdmin(user, c.env)
    ? allExams
    : allExams.filter((e) => isStaticExamTitle(e.title));

  const userAttempts = await db
    .select()
    .from(attempts)
    .where(eq(attempts.userId, user.id))
    .orderBy(desc(attempts.startedAt));

  const attemptMap = new Map<string, typeof attempts.$inferSelect>();
  for (const a of userAttempts) {
    // Prefer most recent attempt per exam+section (already ordered desc)
    const key = `${a.examId}-${a.section}`;
    if (!attemptMap.has(key)) attemptMap.set(key, a);
  }

  const readiness = computePassReadiness(userAttempts);

  const sectionConfig: Record<string, { label: string; icon: any }> = {
    CO: { label: 'Listening', icon: Headphones },
    CE: { label: 'Reading', icon: BookOpen },
    PE: { label: 'Writing', icon: PenTool },
    PO: { label: 'Oral practice', icon: Mic },
  };

  return c.html(
    <DashboardLayout title="Exam Practice" active="exams" user={user}>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;margin-bottom:var(--space-6);">
        <div>
          <h2 style="margin:0 0 0.35rem;">Practice Papers</h2>
          <p style="margin:0;color:var(--muted);font-size:0.95rem;">
            Free curated DALF C1 mocks — listening, reading, writing, plus optional oral practice.
          </p>
        </div>
        {readiness.confidence === 'High' && readiness.avgTotal != null && readiness.avgTotal >= PASS_THRESHOLD_TOTAL && readiness.belowEliminatory.length === 0 && (
          <span class="score-badge score-pass" style="align-self:center;">
            Pass readiness {readiness.readinessPct}%
          </span>
        )}
        {isAdmin(user, c.env) && (
          <a href="/admin/generate" class="btn btn-secondary">Admin Generate</a>
        )}
      </div>

      {visibleExams.length === 0 ? (
        <div class="card">
          <p>No practice papers available yet. Please refresh the page.</p>
        </div>
      ) : (
        visibleExams.map((exam) => (
          <div class="card">
            <h3 style="margin-top:0;">{displayExamTitle(exam.title)}</h3>
            <p style="color:var(--muted);margin-bottom:var(--space-4);">Theme: {exam.theme}</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:var(--space-4);">
              {['CO', 'CE', 'PE', 'PO'].map((section) => {
                const key = `${exam.id}-${section}`;
                const attempt = attemptMap.get(key);
                const cfg = sectionConfig[section];
                const SectionIcon = cfg.icon;
                return (
                  <div style="border:1px solid var(--base-border);border-radius:var(--radius-lg);padding:var(--space-4);background:white;display:flex;flex-direction:column;gap:var(--space-3);">
                    <div style="display:flex;align-items:center;gap:var(--space-3);">
                      <SectionIcon size={18} style={{ color: 'var(--accent)' }} />
                      <strong>{cfg.label}</strong>
                    </div>
                    {section === 'PO' && (
                      <span style="font-size:0.75rem;color:var(--muted);">Self-study rehearsal — not a live examiner</span>
                    )}
                    {attempt ? (
                      attempt.status === 'completed' ? (
                        <div style="display:flex;flex-direction:column;gap:var(--space-2);align-items:flex-start;">
                          <span class={section === 'PO' ? 'score-badge' : `score-badge ${((attempt.totalScore ?? 0) >= 5) ? 'score-pass' : 'score-fail'}`}>
                            {attempt.totalScore?.toFixed(1) || '-'} / {getAttemptScoreMax(section, attempt.scores)}
                          </span>
                          <div style="display:flex;gap:var(--space-2);">
                            <a href={`/review/${attempt.id}`} class="btn btn-secondary" style="font-size:0.85rem;">
                              Review
                            </a>
                            <form method="post" action={`/exams/${exam.id}/start`} style="margin:0;">
                              <input type="hidden" name="section" value={section} />
                              <button type="submit" class="btn btn-secondary" style="font-size:0.85rem;">
                                Retake
                              </button>
                            </form>
                          </div>
                        </div>
                      ) : (
                        <a
                          href={`/exams/${exam.id}/${sectionRoute(section)}?attempt=${attempt.id}`}
                          class="btn btn-secondary"
                          style="font-size:0.85rem;align-self:flex-start;"
                        >
                          Continue <ArrowRight size={14} />
                        </a>
                      )
                    ) : (
                      <form method="post" action={`/exams/${exam.id}/start`} style="margin:0;">
                        <input type="hidden" name="section" value={section} />
                        <button type="submit" class="btn btn-primary" style="font-size:0.85rem;">
                          Start
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </DashboardLayout>
  );
});

examRoutes.post('/exams/:id/start', authMiddleware(), async (c) => {
  const user = c.get('user');
  const examId = Number(c.req.param('id'));
  const body = await c.req.parseBody<{ section: string }>();
  const section = body.section;

  const db = getDb(c.env.DB);
  if (!['CO', 'CE', 'PE', 'PO'].includes(section)) return c.notFound();

  const [exam] = await db.select().from(exams).where(eq(exams.id, examId));
  if (!exam || exam.status !== 'active' || (!isAdmin(user, c.env) && !isStaticExamTitle(exam.title))) {
    return c.notFound();
  }

  // Reuse the latest attempt only if it's still active; completed or failed
  // attempts stay in history and a fresh attempt is created (retake).
  const [existing] = await db
    .select()
    .from(attempts)
    .where(
      and(
        eq(attempts.userId, user.id),
        eq(attempts.examId, examId),
        eq(attempts.section, section)
      )
    )
    .orderBy(desc(attempts.startedAt))
    .limit(1);

  if (existing && existing.status !== 'completed' && existing.status !== 'marking_failed') {
    return c.redirect(`/exams/${examId}/${sectionRoute(section)}?attempt=${existing.id}`);
  }

  const [attempt] = await db
    .insert(attempts)
    .values({ userId: user.id, examId, section, status: 'in_progress' })
    .returning();

  return c.redirect(`/exams/${examId}/${sectionRoute(section)}?attempt=${attempt.id}`);
});

export default examRoutes;
