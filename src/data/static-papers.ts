import type { ExamGeneratedContent } from '../types';
import { CURATED_PAPERS } from './papers';
import type { StaticPaper } from './papers/types';

export type { StaticPaper, ExamGeneratedContent };
export { CURATED_PAPERS };
export { audio } from './papers/audio';

/** Transcripts used by scripts/generate-paper-audio.py via paper-transcripts.json */
export function getPaperAudioTranscripts(): {
  slug: string;
  long: string;
  shorts: string[];
}[] {
  return STATIC_PAPERS.map((p) => ({
    slug: p.slug,
    long: p.content.listening.longDocument.transcript,
    shorts: p.content.listening.shortDocuments.map((d) => d.transcript),
  }));
}

export function staticPaperTitle(paper: StaticPaper): string {
  return `[static:${paper.slug}] ${paper.title}`;
}

/** Keep legacy curated prompts consistent with FEI's detailed 200–240-word criterion. */
function normaliseSynthesisPrompt(prompt: string): string {
  return prompt
    .replace(/220\s+à\s+240/g, '200–240')
    .replace(/200\s+à\s+240/g, '200–240')
    .replace(/environ\s+200–240/g, '200–240');
}

/** Curated free mock papers (CO / CE / PE / PO). Seeded into D1 on first visit. */
export const STATIC_PAPERS: StaticPaper[] = CURATED_PAPERS.map((paper) => ({
  ...paper,
  content: {
    ...paper.content,
    writing: {
      ...paper.content.writing,
      synthesisPrompt: normaliseSynthesisPrompt(paper.content.writing.synthesisPrompt),
    },
  },
}));
