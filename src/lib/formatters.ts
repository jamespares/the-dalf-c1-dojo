export const STATUS_MAP: Record<string, { label: string; variant: 'info' | 'warning' | 'success' | 'danger' }> = {
  in_progress: { label: 'In Progress', variant: 'info' },
  pending_marking: { label: 'Pending Marking', variant: 'warning' },
  completed: { label: 'Completed', variant: 'success' },
  marking_failed: { label: 'Marking Failed', variant: 'danger' },
};

export function formatStatus(status: string) {
  return STATUS_MAP[status] || { label: status.replace(/_/g, ' '), variant: 'info' as const };
}

export const SECTION_MAP: Record<string, string> = {
  CO: 'Compréhension orale',
  CE: 'Compréhension écrite',
  PE: 'Production écrite',
  PO: 'Production orale',
};

export function formatSection(code: string) {
  return SECTION_MAP[code] || code;
}

/**
 * Oral attempts completed before the text-only rehearsal rubric used five
 * criteria (including phonologie) and were scored out of 25. New attempts use
 * four transcript-observable criteria and are scored out of 20.
 */
export function getAttemptScoreMax(section: string, scores: unknown): 20 | 25 {
  if (section !== 'PO') return 25;
  return !!scores && typeof scores === 'object' && 'phonologie' in scores ? 25 : 20;
}

export function formatErrorType(type: string) {
  if (!type) return type;
  return type.charAt(0).toUpperCase() + type.slice(1);
}
