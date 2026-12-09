export type AutoAdvanceOption = 0 | 3 | 5 | 8;

export const AUTO_ADVANCE_OPTIONS: {
  value: AutoAdvanceOption;
  label: string;
  shortLabel: string;
}[] = [
  { value: 0, label: 'يدوي (زر الهوست)', shortLabel: 'انتقال يدوي' },
  { value: 3, label: 'تلقائي (٣ ثوانٍ)', shortLabel: 'تلقائي ٣ ث' },
  { value: 5, label: 'تلقائي (٥ ثوانٍ)', shortLabel: 'تلقائي ٥ ث' },
  { value: 8, label: 'تلقائي (٨ ثوانٍ)', shortLabel: 'تلقائي ٨ ث' },
];

export function normalizeAutoAdvanceSec(val: unknown): AutoAdvanceOption {
  if (val === 3 || val === 5 || val === 8) return val;
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    if (val <= 3) return 3;
    if (val <= 5) return 5;
    return 8;
  }
  return 0;
}

export function formatAutoAdvanceSummary(val: unknown): string {
  const sec = normalizeAutoAdvanceSec(val);
  return sec > 0 ? `انتقال تلقائي (${sec} ث)` : 'انتقال يدوي';
}
