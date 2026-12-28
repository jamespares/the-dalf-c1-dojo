import { Hono } from 'hono';
import { eq, and } from 'drizzle-orm';
import { getDb } from '../db';
import { attempts, exams, answers, errorLogs } from '../db/schema';
import { authMiddleware } from '../auth';
import { chatCompletion, transcribeAudio, extractJson } from '../ai';
import { getAudio } from '../storage';
import {
  MARKING_COMPREHENSION_BATCH_PROMPT,
  MARKING_SYNTHESIS_PROMPT,
  MARKING_ESSAY_PROMPT,
  MARKING_SPEAKING_PROMPT,
} from '../ai-prompts';
import { Layout } from '../components/Layout';
import { Navbar } from '../components/Navbar';

const marking = new Hono<{ Bindings: CloudflareBindings }>();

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

function clamp(num: any, min: number, max: number): number {
  if (typeof num !== 'number' || !Number.isFinite(num)) {
    throw new Error('AI marking returned a missing or invalid score');
  }
  return Math.max(min, Math.min(max, num));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Retry a marking call once on transient Workers AI failures before giving up. */
async function chatCompletionWithRetry(
  c: any,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  opts: Parameters<typeof chatCompletion>[2]
): Promise<string> {
  let lastErr: any;
  for (let i = 0; i < 2; i++) {
    try {
      return await chatCompletion(c, messages, opts);
    } catch (err) {
      lastErr = err;
      console.error(`Marking AI call failed (attempt ${i + 1}/2):`, err);
      if (i === 0) await sleep(1000);
    }
  }
  throw lastErr;
}

function clampSyntheseScores(s: any) {
  const length = clamp(s?.length, 0, 0.5);
  const objectivity = clamp(s?.objectivity, 0, 1.5);
  const taskCompletion = clamp(s?.taskCompletion, 0, 2.5);
  const coherence = clamp(s?.coherence, 0, 2.5);
  const lexique = clamp(s?.lexique, 0, 3);
  const morphosyntaxe = clamp(s?.morphosyntaxe, 0, 2.5);
  const total = length + objectivity + taskCompletion + coherence + lexique + morphosyntaxe;
  return { length, objectivity, taskCompletion, coherence, lexique, morphosyntaxe, total: Math.round(total * 10) / 10 };
}

function clampEssaiScores(s: any) {
  const taskCompletion = clamp(s?.taskCompletion, 0, 2.5);
  const coherence = clamp(s?.coherence, 0, 2.5);
  const sociolinguistic = clamp(s?.sociolinguistic, 0, 2.5);
  const lexique = clamp(s?.lexique, 0, 2.5);
  const morphosyntaxe = clamp(s?.morphosyntaxe, 0, 2.5);
  const total = taskCompletion + coherence + sociolinguistic + lexique + morphosyntaxe;
  return { taskCompletion, coherence, sociolinguistic, lexique, morphosyntaxe, total: Math.round(total * 10) / 10 };
}

function clampSpeakingScores(s: any) {
  const expose = clamp(s?.expose, 0, 5);
  const entretien = clamp(s?.entretien, 0, 5);
  const lexique = clamp(s?.lexique, 0, 5);
  const morphosyntaxe = clamp(s?.morphosyntaxe, 0, 5);
  const total = expose + entretien + lexique + morphosyntaxe;
  return { expose, entretien, lexique, morphosyntaxe, total: Math.round(total * 10) / 10 };
}

function normalizeErrorTags(tags: any) {
  const validTypes = new Set(['grammar', 'vocabulary', 'pronunciation', 'register', 'structure']);
  return (Array.isArray(tags) ? tags : [])
    .filter((t: any) => t && typeof t === 'object')
    .map((t: any) => ({
      type: validTypes.has(t.type) ? t.type : 'grammar',
      original: String(t.original ?? ''),
      correction: String(t.correction ?? ''),
      explanation: String(t.explanation ?? ''),
    }));
}

async function runMarking(c: any, attemptId: number, userId: number) {
  const db = getDb(c.env.DB);
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!attempt || attempt.userId !== userId) return;
  if (attempt.status !== 'pending_marking') return;

  // Atomically claim the attempt so concurrent /marking page reloads don't
  // start duplicate marking runs against Workers AI. Refreshing submittedAt
  // marks when THIS run started, so the stale-run detector doesn't thrash
  // while a legitimate run is still working.
  const claimed = await db
    .update(attempts)
    .set({ status: 'marking', submittedAt: new Date() })
    .where(and(eq(attempts.id, attemptId), eq(attempts.status, 'pending_marking')))
    .returning({ id: attempts.id });
  if (claimed.length === 0) return;

  const [exam] = await db.select().from(exams).where(eq(exams.id, attempt.examId));
  if (!exam) {
    await db
      .update(attempts)
      .set({ status: 'marking_failed', aiFeedback: { error: 'Exam not found' } as any })
      .where(eq(attempts.id, attemptId));
    return;
  }

  const content = exam.generatedContent as any;
  const userAnswers = await db.select().from(answers).where(eq(answers.attemptId, attemptId));

  try {
    let totalScore = 0;
    let scores: Record<string, any> = {};
    let feedback: Record<string, string> = {};

    if (attempt.section === 'CO' || attempt.section === 'CE') {
      const isListening = attempt.section === 'CO';
      const allQuestions = isListening
        ? [
            ...content.listening.longDocument.questions,
            ...content.listening.shortDocuments.flatMap((d: any) => d.questions),
          ]
        : [...content.reading.questions];
      const answerKeyMap = new Map(
        (isListening
          ? [
              ...content.listening.longDocument.answerKey,
              ...content.listening.shortDocuments.flatMap((d: any) => d.answerKey),
            ]
          : [...content.reading.answerKey]
        ).map((ak: any) => [ak.questionId, ak])
      );

      // Only mark rows that actually contain an answer; unanswered questions
      // score 0 (as in the real exam) without burning an AI call.
      const answeredRows = userAnswers.filter((a) => a.userAnswer && a.userAnswer.trim());
      if (answeredRows.length === 0) {
        throw new Error('No answers found for this attempt — nothing to mark.');
      }
      const seenQids = new Set<string>();
      const duplicateQids = answeredRows
        .filter((a) => {
          if (seenQids.has(a.questionId)) return true;
          seenQids.add(a.questionId);
          return false;
        })
        .map((a) => a.questionId);
      if (duplicateQids.length > 0) {
        throw new Error(`Duplicate saved answers for question(s): ${duplicateQids.join(', ')}`);
      }

      // A saved answer that doesn't match the paper's questions/answer key is
      // data corruption — fail loudly rather than silently dropping the score.
      const unmatchedIds = answeredRows
        .filter(
          (a) => !allQuestions.some((q: any) => q.id === a.questionId) || !answerKeyMap.has(a.questionId)
        )
        .map((a) => a.questionId);
      if (unmatchedIds.length > 0) {
        throw new Error(
          `Could not mark ${unmatchedIds.length} answer(s): unknown question id(s) ${unmatchedIds.join(', ')}`
        );
      }

      // Resume support: answers already marked by an earlier interrupted run
      // keep their scores and are not re-marked.
      const markedRowIds = new Set<number>(
        answeredRows.filter((a) => a.aiScore != null).map((a) => a.id)
      );
      totalScore += answeredRows
        .filter((a) => a.aiScore != null)
        .reduce((sum, a) => sum + (a.aiScore ?? 0), 0);
      const pendingRows = answeredRows.filter((a) => a.aiScore == null);

      // Objective questions without a required justification are deterministic:
      // mark them locally instead of paying for an LLM to reinterpret a fixed key.
      const normalizeObjective = (value: any) => String(value ?? '').trim().toLocaleLowerCase('fr');
      for (let i = pendingRows.length - 1; i >= 0; i--) {
        const row = pendingRows[i];
        const q = allQuestions.find((qq: any) => qq.id === row.questionId);
        const ak = answerKeyMap.get(row.questionId);
        if ((q?.type === 'mcq' || q?.type === 'tf') && !ak?.justificationRequired) {
          const accepted = q?.type === 'mcq'
            ? [normalizeObjective(ak.correctAnswer)]
            : [ak.correctAnswer, ...(ak.acceptableAnswers || [])].map(normalizeObjective);
          const score = accepted.includes(normalizeObjective(row.userAnswer)) ? clamp(ak.points, 0, ak.points) : 0;
          const feedbackText = score > 0 ? 'Correct.' : `Incorrect. Correct answer: ${ak.correctAnswer}`;
          await db.update(answers).set({ aiScore: score, aiFeedback: feedbackText }).where(eq(answers.id, row.id));
          totalScore += score;
          markedRowIds.add(row.id);
          pendingRows.splice(i, 1);
        }
      }

      // Group pending answers by source document, so each AI call carries the
      // transcript/text once and marks a batch of questions. A full section is
      // ~4-5 calls instead of one call per question — sequential per-question
      // calls exceeded the worker's post-response lifetime and left attempts
      // stuck in 'marking' forever.
      interface MarkTask {
        qid: string;
        q: any;
        ak: any;
        row: (typeof answeredRows)[number];
      }
      const taskFor = (row: (typeof answeredRows)[number]): MarkTask => ({
        qid: row.questionId,
        q: allQuestions.find((qq: any) => qq.id === row.questionId),
        ak: answerKeyMap.get(row.questionId)!,
        row,
      });

      const groups: { sourceText: string; tasks: MarkTask[] }[] = [];
      if (isListening) {
        const longIds = new Set(
          content.listening.longDocument.questions.map((q: any) => q.id)
        );
        const longTasks = pendingRows.filter((r) => longIds.has(r.questionId)).map(taskFor);
        if (longTasks.length) {
          groups.push({ sourceText: content.listening.longDocument.transcript, tasks: longTasks });
        }
        for (const d of content.listening.shortDocuments) {
          const docIds = new Set(d.questions.map((q: any) => q.id));
          const docTasks = pendingRows.filter((r) => docIds.has(r.questionId)).map(taskFor);
          if (docTasks.length) groups.push({ sourceText: d.transcript, tasks: docTasks });
        }
      } else {
        // Reading shares one long text — batch in chunks of 5 questions.
        const pending = pendingRows.map(taskFor);
        for (let i = 0; i < pending.length; i += 5) {
          groups.push({ sourceText: content.reading.text, tasks: pending.slice(i, i + 5) });
        }
      }

      for (const group of groups) {
        const resultJson = await chatCompletionWithRetry(
          c,
          [
            { role: 'system', content: MARKING_COMPREHENSION_BATCH_PROMPT },
            {
              role: 'user',
              content: `SOURCE TEXT:\n${group.sourceText}\n\nQUESTIONS, ANSWER KEYS AND STUDENT ANSWERS:\n\n${group.tasks
                .map(
                  (t) =>
                    `[${t.qid}] MAX POINTS: ${t.ak.points}\nQUESTION TYPE: ${t.q.type}\nQUESTION: ${t.q.text}\nCORRECT ANSWER: ${t.ak.correctAnswer}\nACCEPTABLE ANSWERS: ${(t.ak.acceptableAnswers || []).join(', ')}\nJUSTIFICATION REQUIRED: ${t.ak.justificationRequired ? (t.q.type === 'tf' ? 'YES — assess both the true/false choice and the justification' : 'YES — assess the required substantiation; no true/false choice is required for this open question') : 'NO'}\nSTUDENT ANSWER:\n${t.row.userAnswer}`
                )
                .join('\n\n')}`,
            },
          ],
          { temperature: 0.3, max_tokens: 4000, jsonMode: true, timeoutMs: 60000 }
        );

        const parsed = JSON.parse(extractJson(resultJson));
        const results: any[] = Array.isArray(parsed?.results) ? parsed.results : [];
        const resultMap = new Map(results.map((r: any) => [String(r?.questionId ?? ''), r]));

        for (const t of group.tasks) {
          const r = resultMap.get(t.qid);
          if (!r) continue; // integrity check below turns this into a loud failure
          const score = clamp(r.score, 0, t.ak.points);
          const feedbackText = typeof r.feedback === 'string' ? r.feedback : '';
          totalScore += score;
          markedRowIds.add(t.row.id);

          await db
            .update(answers)
            .set({ aiScore: score, aiFeedback: feedbackText })
            .where(eq(answers.id, t.row.id));

          for (const tag of normalizeErrorTags(r.errorTags)) {
            await db.insert(errorLogs).values({
              userId,
              attemptId,
              errorType: tag.type,
              originalText: tag.original,
              correction: tag.correction,
              explanation: tag.explanation,
            });
          }
        }
      }

      // Integrity: every answered question must have a score before the attempt
      // completes — never present a partial mark as final.
      const missingIds = answeredRows
        .filter((a) => !markedRowIds.has(a.id))
        .map((a) => a.questionId);
      if (missingIds.length > 0) {
        throw new Error(`Marking incomplete — no result for question(s): ${missingIds.join(', ')}`);
      }

      const maxScore = allQuestions.reduce((sum: number, q: any) => sum + q.points, 0);
      if (!Number.isFinite(maxScore) || maxScore <= 0 || totalScore < 0 || totalScore > maxScore) {
        throw new Error(`Invalid comprehension score total: ${totalScore}/${maxScore}`);
      }
      scores = { raw: totalScore, max: maxScore, scaled: (totalScore / maxScore) * 25 };
      totalScore = scores.scaled;
    } else if (attempt.section === 'PE') {
      const synthese = userAnswers.find((a) => a.questionId === 'synthese')?.userAnswer || '';
      const essai = userAnswers.find((a) => a.questionId === 'essai')?.userAnswer || '';
      if (!synthese.trim() && !essai.trim()) {
        throw new Error('No writing answers found for this attempt — nothing to mark.');
      }
      const dossier = content.writing.dossier.map((d: any) => d.text).join('\n\n');
      const countWords = (text: string) => text.trim() ? text.trim().split(/\s+/).length : 0;
      const synWords = countWords(synthese);
      const essWords = countWords(essai);
      let synRaw: any = null;
      let essRaw: any = null;
      let synScores = { length: 0, objectivity: 0, taskCompletion: 0, coherence: 0, lexique: 0, morphosyntaxe: 0, total: 0 };
      let essScores = { taskCompletion: 0, coherence: 0, sociolinguistic: 0, lexique: 0, morphosyntaxe: 0, total: 0 };

      // Official non-response rule: fewer than 100 words means there is not
      // enough evaluable material. Do not ask an LLM to turn that into points.
      if (synWords >= 100) {
        const synResultJson = await chatCompletionWithRetry(
          c,
          [
            { role: 'system', content: MARKING_SYNTHESIS_PROMPT },
            { role: 'user', content: `DOSSIER:\n${dossier}\n\nSTUDENT SYNTHESIS:\n${synthese}` },
          ],
          { temperature: 0.3, max_tokens: 1500, jsonMode: true, timeoutMs: 45000 }
        );
        synRaw = JSON.parse(extractJson(synResultJson));
        synScores = clampSyntheseScores(synRaw.scores);
        synScores.length = synWords >= 200 && synWords <= 240 ? 0.5 : 0;
        if (synWords >= 300) synScores.taskCompletion = Math.min(synScores.taskCompletion, 1);
        synScores.total = Math.round((synScores.length + synScores.objectivity + synScores.taskCompletion + synScores.coherence + synScores.lexique + synScores.morphosyntaxe) * 10) / 10;
      }

      if (essWords >= 100) {
        const essResultJson = await chatCompletionWithRetry(
          c,
          [
            { role: 'system', content: MARKING_ESSAY_PROMPT },
            {
              role: 'user',
              content: `PROBLÉMATIQUE: ${content.writing.problematique}\n\nDOSSIER:\n${dossier}\n\nSTUDENT ESSAY:\n${essai}`,
            },
          ],
          { temperature: 0.3, max_tokens: 1500, jsonMode: true, timeoutMs: 45000 }
        );
        essRaw = JSON.parse(extractJson(essResultJson));
        essScores = clampEssaiScores(essRaw.scores);
      }

      scores = { synthese: synScores, essai: essScores };
      totalScore = synScores.total + essScores.total;
      feedback = {
        synthese: synRaw
          ? (typeof synRaw.feedback === 'string' ? synRaw.feedback : '')
          : `Insufficient evaluable material (${synWords} words; fewer than 100): 0/12.5.`,
        essai: essRaw
          ? (typeof essRaw.feedback === 'string' ? essRaw.feedback : '')
          : `Insufficient evaluable material (${essWords} words; fewer than 100): 0/12.5.`,
      };

      for (const tag of normalizeErrorTags([
        ...(Array.isArray(synRaw?.errorTags) ? synRaw.errorTags : []),
        ...(Array.isArray(essRaw?.errorTags) ? essRaw.errorTags : []),
      ])) {
        await db.insert(errorLogs).values({
          userId,
          attemptId,
          errorType: tag.type,
          originalText: tag.original,
          correction: tag.correction,
          explanation: tag.explanation,
        });
      }

      const synAns = userAnswers.find((a) => a.questionId === 'synthese');
      const essAns = userAnswers.find((a) => a.questionId === 'essai');
      if (synAns) await db.update(answers).set({ aiScore: synScores.total, aiFeedback: feedback.synthese }).where(eq(answers.id, synAns.id));
      if (essAns) await db.update(answers).set({ aiScore: essScores.total, aiFeedback: feedback.essai }).where(eq(answers.id, essAns.id));
    } else if (attempt.section === 'PO') {
      const examinerQuestions: string[] = content.speaking?.examinerQuestions || [];
      const expectedQids = ['speaking', ...examinerQuestions.map((_, i) => `speaking-q${i}`)];
      const answerByQid = new Map(
        userAnswers
          .filter((a) => a.questionId.startsWith('speaking'))
          .map((a) => [a.questionId, a])
      );
      const missingQids = expectedQids.filter((qid) => !answerByQid.get(qid)?.audioKey);
      if (missingQids.length > 0) {
        throw new Error(`Speaking attempt is incomplete — missing recording(s): ${missingQids.join(', ')}`);
      }

      const transcripts: string[] = [];
      for (const qid of expectedQids) {
        const speakingAns = answerByQid.get(qid)!;
        // Reuse a transcript saved by an interrupted run. Re-recording clears
        // userAnswer, so only the current recording can be resumed this way.
        let transcription = speakingAns.userAnswer?.trim() || '';
        if (!transcription) {
          const obj = await getAudio(c, speakingAns.audioKey!);
          if (!obj) throw new Error(`Speaking recording is unavailable: ${qid}`);
          const buffer = await obj.arrayBuffer();
          transcription = (await transcribeAudio(c, buffer, `${qid}.webm`, 'audio/webm', {
            timeoutMs: 45000,
          })).trim();
          if (!transcription) throw new Error(`Whisper returned an empty transcription: ${qid}`);
          await db
            .update(answers)
            .set({ userAnswer: transcription })
            .where(eq(answers.id, speakingAns.id));
        }
        const label = qid === 'speaking' ? 'EXPOSÉ' : `QUESTION ${Number(qid.replace('speaking-q', '')) + 1}`;
        transcripts.push(`[${label}]\n${transcription}`);
      }

      const examinerQs = examinerQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n');
      const resultJson = await chatCompletionWithRetry(
        c,
        [
          { role: 'system', content: MARKING_SPEAKING_PROMPT },
          {
            role: 'user',
            content: `DOSSIER:\n${content.speaking.dossier.map((d: any) => d.text).join('\n\n')}\n\nEXAMINER QUESTIONS:\n${examinerQs || '(none)'}\n\nSTUDENT TRANSCRIPTIONS:\n${transcripts.join('\n\n')}`,
          },
        ],
        { temperature: 0.3, max_tokens: 1500, jsonMode: true, timeoutMs: 45000 }
      );

      const rawResult = JSON.parse(extractJson(resultJson));
      const speakingScores = clampSpeakingScores(rawResult.scores);
      scores = speakingScores;
      totalScore = speakingScores.total;
      feedback = {
        general: typeof rawResult.feedback === 'string' ? rawResult.feedback : '',
        transcription: transcripts.join('\n\n'),
      };

      for (const tag of normalizeErrorTags(rawResult.errorTags)) {
        await db.insert(errorLogs).values({
          userId,
          attemptId,
          errorType: tag.type,
          originalText: tag.original,
          correction: tag.correction,
          explanation: tag.explanation,
        });
      }

      const exposeAns = answerByQid.get('speaking');
      if (exposeAns) {
        await db
          .update(answers)
          .set({ aiScore: speakingScores.total, aiFeedback: feedback.general })
          .where(eq(answers.id, exposeAns.id));
      }
    }

    await db
      .update(attempts)
      .set({
        status: 'completed',
        totalScore: Math.round(totalScore * 10) / 10,
        scores: scores as any,
        aiFeedback: feedback as any,
      })
      .where(eq(attempts.id, attemptId));
  } catch (err: any) {
    console.error('Background marking failed:', err);
    await db
      .update(attempts)
      .set({ status: 'marking_failed', aiFeedback: { error: err.message } as any })
      .where(eq(attempts.id, attemptId));
  }
}

marking.get('/marking/:attemptId', authMiddleware(), async (c) => {
  const user = c.get('user');
  const attemptId = Number(c.req.param('attemptId'));

  const db = getDb(c.env.DB);
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!attempt || attempt.userId !== user.id) return c.notFound();

  if (attempt.status === 'completed') {
    return c.redirect(`/review/${attemptId}`);
  }

  if (attempt.status === 'marking_failed') {
    return c.html(
      <Layout title="Marking Failed">
        <Navbar user={user} />
        <div class="container">
          <div class="card">
            <div class="alert alert-danger">Marking failed. Please try submitting again.</div>
            <a href={`/exams/${attempt.examId}/${sectionRoute(attempt.section)}?attempt=${attemptId}`} class="btn btn-secondary">
              Back to exam
            </a>
          </div>
        </div>
      </Layout>
    );
  }

  if (attempt.status === 'marking') {
    // A marking run is already in progress (started by another page load), so
    // don't start a duplicate. Live runs heartbeat submittedAt every 10s, so a
    // timestamp older than ~75s means the run died (tab closed / invocation
    // killed) and a fresh run should take over below.
    const submittedAtMs = attempt.submittedAt ? new Date(attempt.submittedAt).getTime() : 0;
    const isStale = submittedAtMs > 0 && Date.now() - submittedAtMs > 75 * 1000;
    if (isStale) {
      await db
        .update(attempts)
        .set({ status: 'pending_marking' })
        .where(and(eq(attempts.id, attemptId), eq(attempts.status, 'marking')));
      attempt.status = 'pending_marking';
    }
  }

  if (attempt.status === 'marking') {
    // Fresh run in progress elsewhere — just show the spinner; it reloads until done.
    return markingSpinner(c, user);
  }

  if (attempt.status !== 'pending_marking') {
    return c.redirect(`/exams/${attempt.examId}/${sectionRoute(attempt.section)}?attempt=${attemptId}`);
  }

  // Stream the spinner page, then run marking INSIDE this request: a connected,
  // streaming response has no wall-time limit, whereas ctx.waitUntil is capped
  // at 30s after the response is sent — which is what used to kill long marking
  // runs mid-question and leave attempts stuck. Heartbeats keep the connection
  // alive and the attempt's timestamp fresh. If the user closes the tab, the run
  // dies but already-marked answers persist and the next visit resumes.
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          // client disconnected
        }
      };
      send(markingStreamPageHtml());

      const heartbeat = setInterval(() => {
        send('\n<!-- marking -->\n');
        db.update(attempts)
          .set({ submittedAt: new Date() })
          .where(and(eq(attempts.id, attemptId), eq(attempts.status, 'marking')))
          .catch(() => {});
      }, 10000);

      try {
        await runMarking(c, attemptId, user.id);
      } catch (err) {
        console.error('Marking run error:', err);
      } finally {
        clearInterval(heartbeat);
      }

      // Review page shows the score on success or a retry banner on failure.
      send(`<script>window.location.replace('/review/${attemptId}');</script>`);
      try {
        controller.close();
      } catch {}
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
});

/** Spinner page for the streaming marking runner (plain HTML so it can stream). */
function markingStreamPageHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Marking…</title>
<link rel="icon" type="image/png" href="/logo.png" />
<link rel="stylesheet" href="/static/style.css?v=11" />
</head>
<body>
<div class="container">
  <div class="card" style="max-width:480px;margin:var(--space-12) auto;text-align:center;">
    <div class="marking-spinner"></div>
    <h1 style="font-family:var(--font-fun);font-size:1.5rem;margin-bottom:var(--space-3);">Marking your answers…</h1>
    <p style="color:var(--base-text-secondary);margin:0;">This usually takes 1–3 minutes. Keep this page open — you'll be sent to your results automatically.</p>
  </div>
</div>
</body>
</html>`;
}

function markingSpinner(c: any, user: any) {
  return c.html(
    <Layout title="Marking…">
      <Navbar user={user} />
      <div class="container">
        <div class="card" style="max-width:480px;margin:var(--space-12) auto;text-align:center;">
          <div class="marking-spinner"></div>
          <h1 style="font-family:var(--font-fun);font-size:1.5rem;margin-bottom:var(--space-3);">Marking your answers…</h1>
          <p style="color:var(--base-text-secondary);margin:0;">This usually takes 1–3 minutes. Keep this page open.</p>
          <script dangerouslySetInnerHTML={{ __html: `
            setTimeout(() => window.location.reload(), 4000);
          `}} />
        </div>
      </div>
    </Layout>
  );
}

export default marking;
