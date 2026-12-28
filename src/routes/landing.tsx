import { Hono } from 'hono';
import { jsx } from 'hono/jsx';
import { Headphones, BookOpen, PenTool, Mic, BarChart3, Landmark } from '../components/Icons';

const landing = new Hono<{ Bindings: CloudflareBindings }>();

landing.get('/', (c) => {
  return c.html(
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>DALF C1 Practice with AI Feedback | The DALF Dojo</title>
        <meta name="description" content="Practise DALF C1 with eight original exam-style mocks, criterion-based AI feedback and a transparent practice-readiness index." />
        <link rel="canonical" href="https://thedalfdojo.com/" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="The DALF Dojo" />
        <meta property="og:title" content="DALF C1 Practice with AI Feedback | The DALF Dojo" />
        <meta property="og:description" content="Original DALF C1 mock papers, criterion-based feedback and a transparent practice-readiness index with its limitations explained." />
        <meta property="og:url" content="https://thedalfdojo.com/" />
        <meta property="og:image" content="https://thedalfdojo.com/logo.png" />
        <meta property="og:image:alt" content="The DALF Dojo" />
        <meta name="twitter:card" content="summary" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': 'https://thedalfdojo.com/#website',
              url: 'https://thedalfdojo.com/',
              name: 'The DALF Dojo',
              description: 'Independent DALF C1 exam-style practice with criterion-based feedback.',
              inLanguage: 'en',
            },
            {
              '@type': 'SoftwareApplication',
              name: 'The DALF Dojo',
              url: 'https://thedalfdojo.com/',
              applicationCategory: 'EducationalApplication',
              operatingSystem: 'Web',
              description: 'Original DALF C1 mocks, AI-generated practice feedback and transparent readiness tracking.',
              author: { '@type': 'Person', name: 'James Pares' },
            },
          ],
        }) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <link rel="stylesheet" href="/static/landing.css?v=8" />
      </head>
      <body class="landing-page">

        {/* === NAVIGATION === */}
        <nav class="landing-nav" id="landingNav">
          <div class="nav-inner">
            <a href="/" class="nav-logo">
              <img src="/static/logo.png" alt="The DALF Dojo Logo" class="logo-img" />
              <span class="logo-name">The DALF Dojo</span>
            </a>

            <div class="nav-actions">
              <a href="/methodology" class="nav-link">Methodology</a>
              <a href="/login" class="nav-link">Sign In</a>
              <a href="/register" class="nav-cta-pill">Get Started →</a>
            </div>
          </div>
        </nav>

        {/* === HERO SECTION === */}
        <section class="hero-section" id="hero">
          <div class="hero-waves">
            <div class="wave wave-1"></div>
            <div class="wave wave-2"></div>
          </div>

          <div class="hero-content">
            {/* French tricolor accent */}
            <div class="hero-tricolor-accent">
              <span class="tca-blue"></span>
              <span class="tca-white"></span>
              <span class="tca-red"></span>
            </div>

            <h1 class="hero-title">
              Structured practice for the<br />
              <span class="highlight">DALF C1</span>
            </h1>

            <p class="hero-subtitle">
              Original exam-style mock papers for listening, reading and writing — plus optional transcript-based oral rehearsal. Get criterion-based feedback, spot the patterns costing you marks and track your readiness across every attempt.
            </p>

            <div class="hero-form-card">
              <form action="/register" method="get">
                <label class="form-label">Create a free beta account to start practising</label>
                <div class="form-input-row">
                  <select name="theme" id="topic-select" required>
                    <option value="" disabled selected>Select a topic...</option>
                    <option value="Environment and sustainable development">Environment & Sustainable Development</option>
                    <option value="Digital society">Digital Society</option>
                    <option value="Culture and arts">Culture & Arts</option>
                    <option value="Work and wellbeing">Work & Wellbeing</option>
                    <option value="Consumption and ethics">Consumption & Ethics</option>
                    <option value="Family and education">Family & Education</option>
                    <option value="Urbanism and city transformation">Urbanism & City Transformation</option>
                    <option value="Science and technology">Science & Technology</option>
                  </select>
                  <button type="submit" class="form-submit-btn">Start Practicing →</button>
                </div>
                <p class="form-microcopy">Free during the current beta — original mocks, AI feedback and practice-readiness tracking. No payment details.</p>
              </form>
            </div>
          </div>
        </section>

        {/* === TRICOLOR DIVIDER === */}
        <div class="tricolor-bar">
          <div class="bar-blue"></div>
          <div class="bar-white"></div>
          <div class="bar-red"></div>
        </div>

        {/* === STATS BAR === */}
        <section class="stats-bar">
          <div class="section-inner">
            <div class="stats-grid">
              <div class="stat-item reveal">
                <span class="stat-number">3+1</span>
                <span class="stat-label">Core sections + oral practice</span>
                <span class="stat-detail">Listening · Reading · Writing · Oral</span>
              </div>
              <div class="stat-item reveal">
                <span class="stat-number">/100</span>
                <span class="stat-label">Practice total scale</span>
                <span class="stat-detail">CO · CE · PE; oral excluded</span>
              </div>
              <div class="stat-item reveal">
                <span class="stat-number">Beta</span>
                <span class="stat-label">Current access: free</span>
                <span class="stat-detail">Original exam-style mocks</span>
              </div>
              <div class="stat-item reveal">
                <span class="stat-number">6</span>
                <span class="stat-label">Attempts per section</span>
                <span class="stat-detail">Rolling evidence window</span>
              </div>
            </div>
          </div>
        </section>

        {/* === CREDIBILITY === */}
        <section class="credibility-section">
          <div class="section-inner credibility-layout reveal">
            <div>
              <p class="proof-kicker">Built for deliberate DALF C1 practice</p>
              <h2 class="proof-heading">Eight full mocks. Every task built around the exam criteria.</h2>
            </div>
            <div class="credibility-copy">
              <p>Practise the complete exam arc: understand demanding French, build an objective synthèse, defend an argument and rehearse your oral answers. Each paper follows <a class="credibility-source-link" href="https://www.france-education-international.fr/article/dalf-c1" target="_blank" rel="noopener noreferrer">France Éducation international’s published format and criteria ↗</a>.</p>
              <small class="proof-independence">Independent practice materials. Not affiliated with or endorsed by FEI.</small>
            </div>
          </div>
        </section>

        {/* === PRACTICE LOOP === */}
        <section class="social-proof-section">
          <div class="section-inner proof-layout reveal">
            <div class="proof-intro">
              <p class="proof-kicker">From score to next step</p>
              <h2 class="proof-heading">Don’t just measure your French. Improve it.</h2>
              <p>See exactly where marks were lost, review the French behind the mistake, then retest that weakness in your next paper. Your dashboard turns completed attempts into a focused preparation plan.</p>
              <a class="proof-method-link" href="/methodology">Inspect the marking system →</a>
            </div>
            <div class="proof-ledger" aria-label="How the practice loop works">
              <div class="proof-ledger-row">
                <span class="proof-step-index">01</span>
                <div><strong>Diagnose</strong><p>Timed listening, reading and writing mocks, plus optional oral rehearsal.</p></div>
              </div>
              <div class="proof-ledger-row">
                <span class="proof-step-index">02</span>
                <div><strong>Understand the gap</strong><p>Criterion-level feedback, corrected answers and recurring error patterns.</p></div>
              </div>
              <div class="proof-ledger-row">
                <span class="proof-step-index">03</span>
                <div><strong>Retest and measure</strong><p>Up to six recent attempts per core section feed your practice-readiness index.</p></div>
              </div>
            </div>
          </div>
        </section>

        {/* === HOW IT WORKS === */}
        <section class="how-section" id="how">
          <div class="section-inner">
            <p class="section-eyebrow">Comment ça marche</p>
            <h2 class="section-title">From paper to readiness rating</h2>

            <div class="steps-grid">
              <div class="step-card reveal">
                <div class="step-number step-blue">1</div>
                <h3>Practise original exam-style mocks</h3>
                <p>Choose a free mock paper and practise listening, reading, and writing under exam conditions. Optional oral practice lets you record an exposé and spoken answers to on-screen examiner questions — self-study, not a live examiner.</p>
              </div>
              <div class="step-card reveal">
                <div class="step-number step-dark">2</div>
                <h3>Get criterion-based feedback</h3>
                <p>Objective answers are checked against answer keys. AI assesses subjective responses using criteria informed by public FEI materials. This is practice feedback, not official examiner marking.</p>
              </div>
              <div class="step-card reveal">
                <div class="step-number step-red">3</div>
                <h3>Track readiness with clear limits</h3>
                <p>Use up to six recent completed listening, reading and writing attempts per section. Sparse evidence reduces the index and any recent eliminatory result caps it. Oral rehearsal is excluded.</p>
              </div>
            </div>
          </div>
        </section>

        {/* === DEMO SECTION === */}
        <section class="demo-section" id="demo">
          <div class="section-inner">
            <p class="section-eyebrow">Aperçu</p>
            <h2 class="section-title">Original mocks built around the DALF C1 format</h2>

            <div class="demo-grid">
              <div class="demo-card reveal">
                <img src="/static/screenshots/demo-listening.png" alt="Listening Comprehension Exercise" class="demo-card-img" />
                <div class="demo-card-body">
                  <span class="demo-card-label label-blue">Listening</span>
                  <h3>Listening Comprehension</h3>
                  <p>One long audio document heard twice and two short extracts heard once — with MCQ, true/false, and open-ended questions worth up to 25 points.</p>
                </div>
              </div>

              <div class="demo-card reveal">
                <div style="background:#f9fafb; padding:1.25rem; border-bottom:1px solid var(--border); overflow:hidden; position:relative; height: 210px;">
                  <h4 style="font-family:'Patrick Hand',cursive; font-size:1.15rem; margin-bottom:0.25rem; color:var(--text); line-height: 1.2; font-weight: 600;">Reading Comprehension — DALF C1 — Culture and arts</h4>
                  <p style="color:var(--text-muted); font-size:0.7rem; margin-bottom:0.85rem;">Recommended time: 50 minutes</p>
                  <div style="background:white; border:1px solid var(--border); border-radius:8px; padding:1rem; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
                    <h5 style="font-weight:700; margin-bottom:0.5rem; font-size: 0.85rem; color: var(--text);">Text</h5>
                    <p style="font-size:0.65rem; line-height:1.6; color:var(--text); margin-bottom:0.5rem; text-align: justify;">
                      Dans une époque où la mondialisation semble homogénéiser les cultures, la question de l'identité culturelle devient cruciale. Les expressions artistiques, qu'elles soient traditionnelles ou contemporaines, constituent des vecteurs puissants pour la préservation et la promotion de cette identité. Dans ce contexte, il est pertinent d'examiner le rôle des artistes en tant que gardiens de la culture et comment leurs œuvres peuvent à la fois refléter et influencer la société.
                    </p>
                    <p style="font-size:0.65rem; line-height:1.6; color:var(--text); text-align: justify;">
                      Prenons par exemple le mouvement impressionniste du XIXe siècle. À une époque où l'art académique dominait, les impressionnistes ont osé rompre avec les conventions esthétiques établies...
                    </p>
                  </div>
                  <div style="position:absolute; bottom:0; left:0; right:0; height:50px; background:linear-gradient(to bottom, rgba(249,250,251,0), #f9fafb); border-bottom: 1px solid var(--border);"></div>
                </div>
                <div class="demo-card-body">
                  <span class="demo-card-label label-red">Reading</span>
                  <h3>Reading Comprehension</h3>
                  <p>1,500–2,000 word texts at C1 register. Practice global thesis identification, implicit meaning analysis, and precise reformulation with AI-generated feedback whose limitations are explicit.</p>
                </div>
              </div>

              <div class="demo-card reveal">
                <div style="background:#f9fafb; padding:1rem; border-bottom:1px solid var(--border); overflow:hidden; position:relative; height:210px;">
                  <div style="background:white; border:1px solid var(--border); border-radius:8px; padding:0.85rem; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
                    <h4 style="font-size:0.8rem; margin-bottom:0.35rem; color:var(--text);">Part 1 — Synthèse (200–240 words)</h4>
                    <p style="color:var(--text-muted); font-size:0.62rem; line-height:1.45; margin-bottom:0.55rem;">Rédigez une synthèse objective à partir du dossier. Reformulez les idées sans exprimer d’opinion personnelle.</p>
                    <div style="height:34px; border:1px solid var(--border); border-radius:5px; margin-bottom:0.7rem;"></div>
                    <h4 style="font-size:0.8rem; margin-bottom:0.35rem; color:var(--text);">Part 2 — Essai argumenté (250+ words)</h4>
                    <p style="color:var(--text-muted); font-size:0.62rem; line-height:1.45;">Prenez position et développez votre point de vue à partir des documents et de la problématique.</p>
                  </div>
                  <div style="position:absolute; bottom:0; left:0; right:0; height:42px; background:linear-gradient(to bottom, rgba(249,250,251,0), #f9fafb); border-bottom:1px solid var(--border);"></div>
                </div>
                <div class="demo-card-body">
                  <span class="demo-card-label label-blue">Writing</span>
                  <h3>Written Production</h3>
                  <p>Synthèse (200–240 words, 12.5 pts) and essai argumenté (250+ words, 12.5 pts). Marked on 6 criteria: length compliance, objectivity, task realisation, coherence, lexique, and morphosyntaxe.</p>
                </div>
              </div>

              <div class="demo-card reveal">
                <img src="/static/screenshots/demo-speaking.png" alt="Oral Production Exercise" class="demo-card-img" />
                <div class="demo-card-body">
                  <span class="demo-card-label label-red">Oral practice</span>
                  <h3>Oral Practice</h3>
                  <p>Record an exposé and answers to on-screen examiner questions. Transcript-based feedback covers four criteria worth /20 in total; pronunciation, prosody and live interaction are not assessed.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* === TRICOLOR DIVIDER === */}
        <div class="tricolor-bar">
          <div class="bar-blue"></div>
          <div class="bar-white"></div>
          <div class="bar-red"></div>
        </div>

        {/* === FEATURES === */}
        <section class="features-section" id="features">
          <div class="section-inner">
            <p class="section-eyebrow">Ce qui est inclus</p>
            <h2 class="section-title">Built around FEI’s published exam format and criteria</h2>

            <div class="features-grid">
              <div class="feature-card reveal">
                <div class="feature-icon icon-blue"><Headphones size={28} /></div>
                <div class="feature-text">
                  <h3>Listening · /25</h3>
                  <p>Curated listening papers with long and short documents. Question types: MCQ, true/false, and open-ended — matching the official exam protocol. Practice transcripts included alongside audio.</p>
                </div>
              </div>

              <div class="feature-card reveal">
                <div class="feature-icon icon-red"><BookOpen size={28} /></div>
                <div class="feature-text">
                  <h3>Reading · /25</h3>
                  <p>C1-register reading texts. Questions test global thesis identification, implicit meaning, argumentative structure analysis, and precise reformulation — scored to /25.</p>
                </div>
              </div>

              <div class="feature-card reveal">
                <div class="feature-icon icon-blue"><PenTool size={28} /></div>
                <div class="feature-text">
                  <h3>Writing · /25</h3>
                  <p>Synthèse and essai argumenté assessed using criteria informed by public FEI materials: task, coherence, lexique, morphosyntaxe, objectivity and sociolinguistic register as applicable.</p>
                </div>
              </div>

              <div class="feature-card reveal">
                <div class="feature-icon icon-red"><Mic size={28} /></div>
                <div class="feature-text">
                  <h3>Oral rehearsal · /20</h3>
                  <p>Record an exposé and spoken answers to on-screen examiner questions. Transcription + AI feedback on four text-observable criteria — no pronunciation, prosody or official oral score.</p>
                </div>
              </div>

              <div class="feature-card reveal">
                <div class="feature-icon icon-blue"><BarChart3 size={28} /></div>
                <div class="feature-text">
                  <h3>Practice readiness &amp; error tracking</h3>
                  <p>Track recent listening, reading and writing results with a transparent index. Evidence coverage and recent eliminatory scores matter; oral rehearsal is reported separately.</p>
                </div>
              </div>

              <div class="feature-card reveal">
                <div class="feature-icon icon-red"><Landmark size={28} /></div>
                <div class="feature-text">
                  <h3>Official pass rule, clearly separated</h3>
                  <p>The official exam has four /25 sections and requires 50/100 with at least 5/25 in each. App feedback is unofficial; its oral rehearsal uses a separate /20 scale.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* === FREE ACCESS === */}
        <section class="features-section" id="pricing">
          <div class="section-inner">
            <p class="section-eyebrow">Access</p>
            <h2 class="section-title">Free during the current beta</h2>
            <div class="pricing-card reveal">
              <div class="pricing-price-col">
                <div class="pricing-price">£0</div>
                <div class="pricing-period">current beta</div>
                <p class="pricing-desc">Full access to current DALF C1 practice materials</p>
              </div>
              <div class="pricing-details-col">
                <ul class="pricing-features">
                  <li>Original mock papers (listening, reading, writing)</li>
                  <li>Optional oral rehearsal with speech-to-text feedback</li>
                  <li>Criterion-based AI practice feedback</li>
                  <li>Score tracking &amp; transparent readiness index</li>
                  <li>No payment details or subscription during beta</li>
                </ul>
                <a href="/register" class="cta-btn pricing-cta">Start Practicing Now →</a>
              </div>
            </div>
          </div>
        </section>

        {/* === FAQ === */}
        <section class="faq-section" id="faq">
          <div class="section-inner">
            <p class="section-eyebrow">Questions fréquentes</p>
            <h2 class="section-title">Everything you need to know</h2>
            <div class="faq-grid">
              <div class="faq-item reveal">
                <h3>How much does it cost?</h3>
                <p>Nothing during the current beta. Create an account to save attempts, track scores and build a practice-readiness index from original mock-paper results.</p>
              </div>
              <div class="faq-item reveal">
                <h3>How accurate is the AI marking?</h3>
                <p>There is no validated examiner-agreement percentage yet. Objective answers are checked against answer keys; AI assesses subjective responses using public criteria. Feedback can differ from authorised examiner judgements, so use it to guide practice rather than treat it as an official result.</p>
              </div>
              <div class="faq-item reveal">
                <h3>Is there a speaking test?</h3>
                <p>There is optional oral rehearsal: record an exposé and spoken answers to on-screen examiner questions. Audio is transcribed for four text-observable criteria and a /20 rehearsal total. Pronunciation, prosody and live interaction are not assessed.</p>
              </div>
              <div class="faq-item reveal">
                <h3>Can I track my progress over time?</h3>
                <p>Yes. Completed attempts are logged. Your dashboard shows recent listening, reading and writing averages and a practice-readiness index based on up to six attempts per section. It is not a calibrated pass probability.</p>
              </div>
              <div class="faq-item reveal">
                <h3>Do I need to create an account?</h3>
                <p>Yes — an account lets us save your attempts, track error patterns and build your learner profile. Signing up takes about 30 seconds. No payment is required during the current beta.</p>
              </div>
              <div class="faq-item reveal">
                <h3>What exam format do the papers follow?</h3>
                <p>Original papers follow the post-2020 unified format — no domain specialisation. Listening, reading and writing use /25 practice totals. Optional oral rehearsal is reported separately on a transparent /20 text-based scale.</p>
              </div>
            </div>
          </div>
        </section>

        {/* === CTA === */}
        <section class="cta-section">
          <div class="cta-content">
            <div class="cta-flag">
              <span></span><span></span><span></span>
            </div>
            <h2 class="cta-title">Start your first paper now.</h2>
            <p class="cta-text">
              Free beta access to original DALF C1 mock papers for listening, reading and writing — plus optional oral rehearsal. Submit answers, get criterion-level feedback and build a transparent practice-readiness index.
            </p>
            <a href="/register" class="cta-btn">Start Practicing Now →</a>
            <p class="cta-microcopy">Free during the current beta. No payment details. Sign up and start practising.</p>
          </div>
        </section>

        {/* === TRICOLOR FOOTER BAR === */}
        <div class="tricolor-bar tricolor-footer-bar">
          <div class="bar-blue"></div>
          <div class="bar-white"></div>
          <div class="bar-red"></div>
        </div>

        {/* === FOOTER === */}
        <footer style="border-top:1px solid var(--border); padding:3rem 1.5rem; text-align:center; background: #f8f9fb; font-family: 'Inter', sans-serif;">
          <div style="display:flex; flex-direction:column; align-items:center; gap:1.5rem;">
            {/* Legal */}
            <div style="display:flex; align-items:center; gap:1rem; font-size:0.9rem; color:var(--text-muted);">
              <a href="/methodology" style="color:inherit; text-decoration:none; transition:color 0.2s;" onmouseover="this.style.color='var(--fr-blue)'" onmouseout="this.style.color='var(--text-muted)'">Methodology</a>
              <span>·</span>
              <a href="/terms" style="color:inherit; text-decoration:none; transition:color 0.2s;" onmouseover="this.style.color='var(--fr-blue)'" onmouseout="this.style.color='var(--text-muted)'">Terms</a>
              <span>·</span>
              <a href="/privacy" style="color:inherit; text-decoration:none; transition:color 0.2s;" onmouseover="this.style.color='var(--fr-blue)'" onmouseout="this.style.color='var(--text-muted)'">Privacy</a>
            </div>

            {/* Copyright */}
            <p style="font-size:0.9rem; color:var(--text-muted); margin:0;">
                &copy; {new Date().getFullYear()} Built by <a href="https://www.linkedin.com/in/james-p-ba7653207/" target="_blank" rel="noopener noreferrer" style="color:inherit; text-decoration:none; font-weight:600; transition:color 0.2s;" onmouseover="this.style.color='var(--fr-blue)'" onmouseout="this.style.color='var(--text-muted)'">James Pares</a>
            </p>
          </div>
        </footer>

        {/* === SCROLL REVEAL JS === */}
        <script dangerouslySetInnerHTML={{ __html: `
          document.addEventListener('DOMContentLoaded', function() {
            var reveals = document.querySelectorAll('.reveal');
            var observer = new IntersectionObserver(function(entries) {
              entries.forEach(function(entry) {
                if (entry.isIntersecting) {
                  entry.target.classList.add('visible');
                }
              });
            }, { threshold: 0.12 });
            reveals.forEach(function(el) { observer.observe(el); });

            // Sticky nav background
            var nav = document.getElementById('landingNav');
            window.addEventListener('scroll', function() {
              if (window.scrollY > 40) {
                nav.classList.add('nav-scrolled');
              } else {
                nav.classList.remove('nav-scrolled');
              }
            });
          });
        `}} />
      </body>
    </html>
  );
});

export default landing;
