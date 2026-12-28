import { Hono } from 'hono';
import { eq, and } from 'drizzle-orm';
import { getDb } from '../db';
import { exams, attempts, answers } from '../db/schema';
import { authMiddleware } from '../auth';
import { getAudio } from '../storage';
import { Layout } from '../components/Layout';
import { Navbar } from '../components/Navbar';

const listening = new Hono<{ Bindings: CloudflareBindings }>();

function splitTfAnswer(answer: string | null | undefined): { choice: string; justification: string } {
  const [choice, ...rest] = String(answer || '').split('\nJustification: ');
  return { choice, justification: rest.join('\nJustification: ') };
}

listening.get('/exams/:id/listening', authMiddleware(), async (c) => {
  const user = c.get('user');
  const examId = Number(c.req.param('id'));
  const attemptId = Number(c.req.query('attempt'));

  const db = getDb(c.env.DB);
  const [exam] = await db.select().from(exams).where(eq(exams.id, examId));
  if (!exam) return c.notFound();

  const content = exam.generatedContent as any;
  const audioKeys = (exam.audioKeys as any) || {};
  const justificationRequired = new Set<string>(
    [
      ...content.listening.longDocument.answerKey,
      ...content.listening.shortDocuments.flatMap((d: any) => d.answerKey),
    ]
      .filter((ak: any) => ak.justificationRequired)
      .map((ak: any) => ak.questionId)
  );

  // Get or create attempt
  let attempt = attemptId
    ? (await db.select().from(attempts).where(eq(attempts.id, attemptId)))[0]
    : undefined;

  if (attemptId && (!attempt || attempt.userId !== user.id || attempt.examId !== examId || attempt.section !== 'CO')) {
    return c.notFound();
  }
  if (!attempt) {
    const [newAttempt] = await db
      .insert(attempts)
      .values({ userId: user.id, examId, section: 'CO', status: 'in_progress' })
      .returning();
    attempt = newAttempt;
  }

  // Load existing answers
  const existingAnswers = await db
    .select()
    .from(answers)
    .where(eq(answers.attemptId, attempt.id));

  const answerMap = new Map(existingAnswers.map((a) => [a.questionId, a.userAnswer]));

  function toAudioUrls(keys: string | string[] | undefined): { url: string; label: string }[] {
    if (!keys) return [];
    const arr = Array.isArray(keys) ? keys : [keys];
    return arr.map((k, i) => ({
      // Public static paths (start with /) are served directly; otherwise proxy via R2
      url: k.startsWith('/') ? k : `/exams/${examId}/audio/${encodeURIComponent(k)}`,
      label: arr.length > 1 ? `Part ${i + 1}` : '',
    }));
  }

  const longAudioUrls = toAudioUrls(audioKeys.listeningLong);
  const shortAudioUrls = toAudioUrls(audioKeys.listeningShort);
  const formError = c.req.query('error');

  return c.html(
    <Layout title={`Listening Comprehension — DALF C1`}>
      <Navbar user={user} />
      <div class="container">
      <h1>Listening Comprehension — {exam.title.replace(/^\[static:[^\]]+\]\s*/, '').replace(/^\[static\]\s*/, '')}</h1>
      <p style="color:var(--muted);margin-bottom:var(--space-6);">Recommended time: ~40 minutes. Long document played twice. Short documents played once.</p>

      {formError === 'empty' && (
        <div class="alert alert-danger">
          No answers were found for this attempt. Please answer at least one question before submitting for marking.
        </div>
      )}

      <form method="post" action={`/exams/${examId}/listening/save?attempt=${attempt.id}`}>
        <div class="card">
          <h2>Exercise 1 — Long Document</h2>
          {longAudioUrls.map((a) => (
            <div style="margin-bottom:var(--space-4);">
              {a.label && <span style="color:var(--muted);font-size:0.85rem;">{a.label}</span>}
              <audio controls preload="metadata">
                <source src={a.url} type="audio/mpeg" />
              </audio>
            </div>
          ))}
          {content.listening.longDocument.questions.map((q: any) => (
            <div class="form-group" style="margin-top:var(--space-5);border-top:1px solid var(--base-border);padding-top:var(--space-5);">
              <label>
                <strong>{q.id}</strong> ({q.points} pt{q.points > 1 ? 's' : ''}) {q.text}
              </label>
              {q.type === 'mcq' && q.options ? (
                q.options.map((opt: string, idx: number) => (
                  <label class="mcq-option">
                    <input
                      type="radio"
                      name={`q_${q.id}`}
                      value={String.fromCharCode(65 + idx)}
                      checked={answerMap.get(q.id) === String.fromCharCode(65 + idx)}
                    />
                    {opt}
                  </label>
                ))
              ) : q.type === 'tf' ? (
                <>
                  <select name={`q_${q.id}`}>
                    <option value="">Select...</option>
                    <option value="Vrai" selected={splitTfAnswer(answerMap.get(q.id)).choice === 'Vrai'}>Vrai</option>
                    <option value="Faux" selected={splitTfAnswer(answerMap.get(q.id)).choice === 'Faux'}>Faux</option>
                    <option value="Non mentionné" selected={splitTfAnswer(answerMap.get(q.id)).choice === 'Non mentionné'}>Non mentionné</option>
                  </select>
                  {justificationRequired.has(q.id) && (
                    <textarea
                      name={`q_${q.id}_justification`}
                      placeholder="Justifiez votre réponse en vos propres mots (obligatoire)."
                    >{splitTfAnswer(answerMap.get(q.id)).justification}</textarea>
                  )}
                </>
              ) : (
                <textarea name={`q_${q.id}`}>{answerMap.get(q.id) || ''}</textarea>
              )}
            </div>
          ))}
        </div>

        <div class="card">
          <h2>Exercise 2 — Short Documents</h2>
          <p style="color:var(--muted);">Each document is played once only.</p>
          {content.listening.shortDocuments.map((doc: any, idx: number) => {
            const a = shortAudioUrls[idx];
            return (
              <div style="margin-bottom:var(--space-6);">
                <h3>Document {idx + 1}</h3>
                {a && (
                  <div style="margin-bottom:var(--space-4);">
                    <audio controls preload="metadata">
                      <source src={a.url} type="audio/mpeg" />
                    </audio>
                  </div>
                )}
                {doc.questions.map((q: any) => (
                  <div class="form-group" style="margin-top:var(--space-4);">
                    <label>
                      <strong>{q.id}</strong> ({q.points} pt{q.points > 1 ? 's' : ''}) {q.text}
                    </label>
                    {q.type === 'mcq' && q.options ? (
                      q.options.map((opt: string, optIdx: number) => (
                        <label class="mcq-option">
                          <input
                            type="radio"
                            name={`q_${q.id}`}
                            value={String.fromCharCode(65 + optIdx)}
                            checked={answerMap.get(q.id) === String.fromCharCode(65 + optIdx)}
                          />
                          {opt}
                        </label>
                      ))
                    ) : q.type === 'tf' ? (
                      <>
                        <select name={`q_${q.id}`}>
                          <option value="">Select...</option>
                          <option value="Vrai" selected={splitTfAnswer(answerMap.get(q.id)).choice === 'Vrai'}>Vrai</option>
                          <option value="Faux" selected={splitTfAnswer(answerMap.get(q.id)).choice === 'Faux'}>Faux</option>
                          <option value="Non mentionné" selected={splitTfAnswer(answerMap.get(q.id)).choice === 'Non mentionné'}>Non mentionné</option>
                        </select>
                        {justificationRequired.has(q.id) && (
                          <textarea
                            name={`q_${q.id}_justification`}
                            placeholder="Justifiez votre réponse en vos propres mots (obligatoire)."
                          >{splitTfAnswer(answerMap.get(q.id)).justification}</textarea>
                        )}
                      </>
                    ) : (
                      <textarea name={`q_${q.id}`}>{answerMap.get(q.id) || ''}</textarea>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
          <div class="exam-actions" style="display:flex;gap:var(--space-4);justify-content:flex-end;flex-wrap:wrap;">
            <button type="submit" class="btn btn-secondary">Save Answers</button>
            <button
              type="submit"
              class="btn btn-success"
              formaction={`/exams/${examId}/listening/submit?attempt=${attempt.id}`}
            >
              Submit for Marking
            </button>
          </div>
        </div>
      </form>
      </div>
    </Layout>
  );
});

async function saveListeningAnswers(
  db: ReturnType<typeof getDb>,
  content: any,
  attemptId: number,
  body: Record<string, unknown>
): Promise<void> {
  const allQuestions = [
    ...content.listening.longDocument.questions,
    ...content.listening.shortDocuments.flatMap((d: any) => d.questions),
  ];

  for (const q of allQuestions as any[]) {
    const rawVal = body[`q_${q.id}`];
    const justification = body[`q_${q.id}_justification`];
    const val = q.type === 'tf' && typeof rawVal === 'string' && typeof justification === 'string' && justification.trim()
      ? `${rawVal || '(no choice selected)'}\nJustification: ${justification.trim()}`
      : rawVal;
    if (typeof val !== 'string') continue;

    const [existing] = await db
      .select()
      .from(answers)
      .where(and(eq(answers.attemptId, attemptId), eq(answers.questionId, q.id)));

    if (existing) {
      // Preserve existing marks when the answer is unchanged; clear them only
      // when the learner actually edits or clears an answer.
      if ((existing.userAnswer || '') !== val) {
        await db
          .update(answers)
          .set({ userAnswer: val, aiScore: null, aiFeedback: null })
          .where(eq(answers.id, existing.id));
      }
    } else if (val.trim()) {
      await db.insert(answers).values({ attemptId, questionId: q.id, userAnswer: val });
    }
  }
}

async function countSavedAnswers(db: ReturnType<typeof getDb>, attemptId: number): Promise<number> {
  const saved = await db.select().from(answers).where(eq(answers.attemptId, attemptId));
  return saved.filter((a) => a.userAnswer && a.userAnswer.trim()).length;
}

listening.post('/exams/:id/listening/save', authMiddleware(), async (c) => {
  const user = c.get('user');
  const examId = Number(c.req.param('id'));
  const attemptId = Number(c.req.query('attempt'));

  const db = getDb(c.env.DB);
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!attempt || attempt.userId !== user.id || attempt.examId !== examId || attempt.section !== 'CO') return c.notFound();
  if (attempt.status === 'completed') return c.redirect(`/review/${attemptId}`);
  if (attempt.status === 'pending_marking' || attempt.status === 'marking') return c.redirect(`/marking/${attemptId}`);

  const [exam] = await db.select().from(exams).where(eq(exams.id, examId));
  if (!exam) return c.notFound();

  const body = await c.req.parseBody();
  await saveListeningAnswers(db, exam.generatedContent, attemptId, body);

  return c.redirect(`/exams/${examId}/listening?attempt=${attemptId}`);
});

listening.post('/exams/:id/listening/submit', authMiddleware(), async (c) => {
  const user = c.get('user');
  const examId = Number(c.req.param('id'));
  const attemptId = Number(c.req.query('attempt'));

  const db = getDb(c.env.DB);
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!attempt || attempt.userId !== user.id || attempt.examId !== examId || attempt.section !== 'CO') return c.notFound();
  if (attempt.status === 'completed') return c.redirect(`/review/${attemptId}`);
  if (attempt.status === 'pending_marking' || attempt.status === 'marking') return c.redirect(`/marking/${attemptId}`);

  const [exam] = await db.select().from(exams).where(eq(exams.id, examId));
  if (!exam) return c.notFound();

  // The submit button posts the full answer form (formaction), so persist
  // everything first — answers entered since the last manual save must not be lost.
  const body = await c.req.parseBody();
  await saveListeningAnswers(db, exam.generatedContent, attemptId, body);

  if ((await countSavedAnswers(db, attemptId)) === 0) {
    return c.redirect(`/exams/${examId}/listening?attempt=${attemptId}&error=empty`);
  }

  await db
    .update(attempts)
    .set({ status: 'pending_marking', submittedAt: new Date(), totalScore: null, scores: {}, aiFeedback: {} })
    .where(eq(attempts.id, attemptId));

  return c.redirect(`/marking/${attemptId}`);
});

// Audio proxy: generated exam audio is restricted to its exam; learner recordings
// are restricted to the owning user, attempt and saved answer.
listening.get('/exams/:id/audio/:key', authMiddleware(), async (c) => {
  const examId = Number(c.req.param('id'));
  const user = c.get('user');
  const key = decodeURIComponent(c.req.param('key') || '');
  const db = getDb(c.env.DB);
  let allowed = false;
  let privateRecording = false;

  if (key.startsWith(`exams/${examId}/`)) {
    const [exam] = await db.select().from(exams).where(eq(exams.id, examId));
    allowed = !!exam && JSON.stringify(exam.audioKeys || {}).includes(JSON.stringify(key));
  } else {
    const match = key.match(/^users\/(\d+)\/attempts\/(\d+)\/[^/]+$/);
    if (match && Number(match[1]) === user.id) {
      const attemptId = Number(match[2]);
      const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
      if (attempt && attempt.userId === user.id && attempt.examId === examId) {
        const [ownedAnswer] = await db
          .select({ id: answers.id })
          .from(answers)
          .where(and(eq(answers.attemptId, attemptId), eq(answers.audioKey, key)))
          .limit(1);
        allowed = !!ownedAnswer;
      }
    }
    privateRecording = true;
  }

  if (!allowed) return c.notFound();
  const obj = await getAudio(c, key);
  if (!obj) return c.notFound();
  c.header('Content-Type', obj.httpMetadata?.contentType || 'audio/mpeg');
  c.header('Cache-Control', privateRecording ? 'private, no-store' : 'private, max-age=86400');
  return c.body(await obj.arrayBuffer());
});

export default listening;
