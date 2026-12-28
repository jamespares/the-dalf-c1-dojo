import { Hono } from 'hono';
import { jsx } from 'hono/jsx';
import { Layout } from '../components/Layout';

const methodology = new Hono<{ Bindings: CloudflareBindings }>();

const methodologyJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'TechArticle',
  headline: 'How The DALF Dojo practice, marking and readiness work',
  description: 'The scoring, evidence-coverage and validation limitations behind The DALF Dojo’s DALF C1 practice feedback.',
  url: 'https://thedalfdojo.com/methodology',
  dateModified: '2026-12-28',
  inLanguage: 'en',
  author: {
    '@type': 'Person',
    name: 'James Pares',
  },
  isBasedOn: [
    'https://www.france-education-international.fr/article/dalf-c1',
    'https://www.france-education-international.fr/diplome/dalf/exemples-sujets?langue=fr',
  ],
};

const headingStyle = 'font-size: 1.35rem; margin-top: 2.25rem; scroll-margin-top: 6rem;';
const tableCellStyle = 'padding: 0.75rem; border-bottom: 1px solid var(--border, #e5e7eb); text-align: left; vertical-align: top;';

methodology.get('/methodology', (c) => {
  return c.html(
    <Layout
      title="DALF C1 Marking & Readiness Methodology — The DALF Dojo"
      description="See how DALF Dojo marks original C1 mocks, calculates practice readiness, limits oral feedback and avoids unvalidated pass-probability claims."
      canonicalPath="/methodology"
      jsonLd={methodologyJsonLd}
    >
      <main style="max-width: 860px; margin: 0 auto; padding: 3rem 1.5rem; font-family: 'Inter', sans-serif; line-height: 1.7; color: var(--base-text);">
        <p><a href="/" style="color: var(--accent);">← Back to home</a></p>
        <h1 style="font-size: 2.25rem; line-height: 1.2; margin-bottom: 1rem;">How practice, marking and readiness work</h1>
        <p style="font-size: 1.1rem;">
          The DALF Dojo provides original DALF C1 exam-style mocks, deterministic answer-key checks,
          AI-generated criterion-based feedback, and a transparent practice-readiness index. It does
          not provide official examiner marking or a validated probability of passing.
        </p>
        <p style="color: var(--base-text-muted);">Methodology reviewed: 28 December 2026 · Applies to the current beta</p>

        <h2 id="independence" style={headingStyle}>Scope and independence</h2>
        <p>
          Papers are original practice materials, not official or leaked past papers. The format and
          feedback criteria are informed by public France Éducation international (FEI) documentation.
          The DALF Dojo is independent and is not affiliated with, endorsed by, or examined by FEI.
          Only an authorised exam centre can award an official DALF result.
        </p>
        <p>
          Primary sources: <a href="https://www.france-education-international.fr/article/dalf-c1" target="_blank" rel="noopener noreferrer">FEI’s DALF C1 format and pass rules</a>{' '}
          and <a href="https://www.france-education-international.fr/diplome/dalf/exemples-sujets?langue=fr" target="_blank" rel="noopener noreferrer">FEI’s example papers and evaluation criteria</a>.
        </p>

        <h2 id="section-scores" style={headingStyle}>What each practice score means</h2>
        <div style="overflow-x: auto;">
          <table style="width: 100%; border-collapse: collapse; min-width: 680px; margin-top: 1rem;">
            <thead>
              <tr>
                <th scope="col" style={tableCellStyle}>Practice section</th>
                <th scope="col" style={tableCellStyle}>Scale</th>
                <th scope="col" style={tableCellStyle}>Feedback method</th>
                <th scope="col" style={tableCellStyle}>In readiness?</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tableCellStyle}>Listening (CO)</td>
                <td style={tableCellStyle}>/25</td>
                <td style={tableCellStyle}>Answer-key checks plus AI assessment of subjective responses</td>
                <td style={tableCellStyle}>Yes</td>
              </tr>
              <tr>
                <td style={tableCellStyle}>Reading (CE)</td>
                <td style={tableCellStyle}>/25</td>
                <td style={tableCellStyle}>Answer-key checks plus AI assessment of subjective responses</td>
                <td style={tableCellStyle}>Yes</td>
              </tr>
              <tr>
                <td style={tableCellStyle}>Writing (PE)</td>
                <td style={tableCellStyle}>/25</td>
                <td style={tableCellStyle}>Deterministic safeguards plus AI feedback on the synthèse and essay criteria</td>
                <td style={tableCellStyle}>Yes</td>
              </tr>
              <tr>
                <td style={tableCellStyle}>Oral rehearsal (PO)</td>
                <td style={tableCellStyle}>/20</td>
                <td style={tableCellStyle}>Speech transcription followed by four transcript-observable criteria</td>
                <td style={tableCellStyle}>No</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          The official DALF C1 has four sections marked out of 25. FEI states that candidates need at
          least 50/100 overall and at least 5/25 in every section. The app’s /20 oral rehearsal score
          is deliberately separate and must not be compared directly with an official /25 oral result.
        </p>

        <h2 id="objective-marking" style={headingStyle}>Listening and reading marking</h2>
        <p>
          Objective responses that require no substantiation are checked deterministically against the
          paper’s answer key. Open responses, and true/false responses requiring justification, are
          assessed against the expected meaning and substantiation. A true/false choice alone is not
          enough when a justification is required; an open question does not require a true/false label.
        </p>
        <p>
          Subjective marking uses an AI model prompted with the source, question, answer key and maximum
          points. A final total is shown only when every required response has a valid result. Missing,
          malformed or incomplete model results cause a visible marking failure rather than a partial
          set of answers being silently converted into a final-looking score.
        </p>

        <h2 id="writing-marking" style={headingStyle}>Writing feedback</h2>
        <p>
          The synthèse and essai argumenté are assessed separately and combined for a /25 practice
          total. Synthèse feedback covers length compliance, objectivity, task completion, coherence,
          lexis and morphosyntax. Essay feedback covers task completion, coherence, sociolinguistic
          appropriateness, lexis and morphosyntax. Deterministic safeguards handle empty or materially
          insufficient submissions before subjective assessment.
        </p>
        <p>
          Word-count note: FEI’s evaluation-criteria page says strictly 200–240 words, while its
          overview currently displays 220–240. The app follows the more specific evaluation-criteria
          instruction of 200–240. Candidates should follow their exam centre’s current candidate
          instructions if those differ.
        </p>

        <h2 id="oral-rehearsal" style={headingStyle}>What oral rehearsal can and cannot assess</h2>
        <p>
          Recordings are transcribed, then evaluated on four transcript-observable criteria worth five
          points each: exposé task completion, entretien task completion, lexis, and morphosyntax.
          The resulting /20 score is rehearsal feedback, not an official oral mark.
        </p>
        <p>
          Transcription can introduce errors. The system cannot validly assess pronunciation, prosody,
          intonation, speech rate, the quality of live interaction with examiners, or everything an
          authorised examiner observes. Those limitations are why oral rehearsal is excluded from the
          readiness index. A human teacher or accredited examiner remains necessary for full oral assessment.
        </p>

        <h2 id="readiness-formula" style={headingStyle}>How the practice-readiness index is calculated</h2>
        <p>The index uses completed listening, reading and writing attempts only:</p>
        <ol>
          <li>Take up to the six most recent completed scores in each included section.</li>
          <li>Average each section’s available scores out of 25.</li>
          <li>Average the available section means and multiply by four, producing a practice total scaled to /100.</li>
          <li>Convert that total to an index with 50/100 as the 100% reference point, capped at 100%.</li>
          <li>If any score in the six-attempt windows is below 5/25, cap the index at 15 before applying the evidence-coverage adjustment.</li>
          <li>Reduce the index when evidence is sparse: 60% remains with Low coverage (fewer than three attempts in the weakest section), 85% with Medium coverage (three to five), and 100% with High coverage (six).</li>
        </ol>
        <p>
          When some sections have no results, the index is explicitly partial and Low coverage applies.
          Replacing old attempts with newer evidence changes the rolling windows. “Evidence coverage”
          describes the amount of recent practice data; it is not statistical confidence in an exam outcome.
        </p>

        <h2 id="not-a-probability" style={headingStyle}>Why this is not a pass probability</h2>
        <p>
          A probability requires evidence about what happened to comparable candidates in the real exam.
          The DALF Dojo currently has no validated mapping from its marks to verified official DALF
          outcomes. Its practice papers and AI judgements can differ from authorised examiner decisions,
          and oral performance is absent from the index. A percentage such as 80% therefore means a
          position on this transparent practice formula, not an 80% chance of passing.
        </p>

        <h2 id="validation" style={headingStyle}>What stronger claims would require</h2>
        <p>Before claiming examiner-level accuracy or a calibrated pass probability, the product would need:</p>
        <ul>
          <li>a representative, versioned sample of learner work independently marked by authorised DALF examiners;</li>
          <li>published agreement, bias and error analysis rather than selected examples;</li>
          <li>prospective comparison with verified official results, with informed consent;</li>
          <li>out-of-sample calibration tests, calibration curves and appropriate error metrics; and</li>
          <li>ongoing monitoring whenever papers, prompts or models change.</li>
        </ul>
        <p>Until then, use the index to organise practice—not to predict an exam result.</p>

        <h2 id="using-feedback" style={headingStyle}>A sensible preparation workflow</h2>
        <p>
          Complete a full timed diagnostic, review the relevant FEI criteria, retest specific weaknesses,
          and seek qualified human feedback on writing and speaking. Combine original mocks with FEI’s
          official examples rather than relying on one automated source.
        </p>
        <p><a href="/register" style="color: var(--accent); font-weight: 600;">Create a free beta account →</a></p>
      </main>
    </Layout>
  );
});

export default methodology;
