import type {
  RoyalRumbleCategoryId,
  RoyalRumblePrompt,
  RoyalRumbleSettings,
} from '../types/game';
import { ROYAL_RUMBLE_DAILY_PROMPTS } from './royalRumbleBank/daily';
import { ROYAL_RUMBLE_FOOTBALL_PROMPTS } from './royalRumbleBank/football';
import { ROYAL_RUMBLE_GAMERS_PROMPTS } from './royalRumbleBank/gamers';
import { ROYAL_RUMBLE_GENERAL_PROMPTS } from './royalRumbleBank/general';

export const ROYAL_RUMBLE_CATEGORIES: Array<{
  id: RoyalRumbleCategoryId;
  label: string;
  description: string;
}> = [
  {
    id: 'mixed',
    label: 'عشوائي منوّع (الكل)',
    description:
      'بنك شامل يضم +530 سؤالاً متوازناً من الجيمرز والتكنولوجيا والرياضة والحياة اليومية والثقافة العامة',
  },
  {
    id: 'gamers',
    label: 'جيمرز وألعاب',
    description:
      'ألعاب الفيديو، الشخصيات، الخرائط، التكنولوجيا، البرمجة، والتطبيقات الشهيرة',
  },
  {
    id: 'football',
    label: 'كورة ورياضة',
    description:
      'أندية، منتخبات، ملاعب، بطولات، لاعبين عالميين وعرب، ورياضات أولمبية متنوعة',
  },
  {
    id: 'daily',
    label: 'حياتية ويومية',
    description:
      'مواقف يومية، مطبخ وأكلات، سفر، تحديات سرعة بديهة، وعادات حياتية عربية',
  },
  {
    id: 'general',
    label: 'منوعات وثقافة عامة',
    description:
      'جغرافيا وعواصم، تاريخ وحضارات، علوم وفضاء، أدب وفنون، وألغاز منطقية سريعة',
  },
];

export const DEFAULT_ROYAL_RUMBLE_SETTINGS: RoyalRumbleSettings = {
  category: 'mixed',
  totalRounds: 8,
  roundDurationSec: 30,
  autoAdvanceSec: 0,
};

export function normalizeRoyalRumbleCategoryId(
  value: unknown,
): RoyalRumbleCategoryId {
  if (
    value === 'mixed' ||
    value === 'gamers' ||
    value === 'football' ||
    value === 'daily' ||
    value === 'general'
  ) {
    return value;
  }
  return DEFAULT_ROYAL_RUMBLE_SETTINGS.category;
}

export function getRoyalRumbleCategoryLabel(
  category: RoyalRumbleCategoryId,
): string {
  return (
    ROYAL_RUMBLE_CATEGORIES.find((item) => item.id === category)?.label ??
    'عشوائي منوّع (الكل)'
  );
}

export const ROYAL_RUMBLE_PROMPTS: RoyalRumblePrompt[] = [
  ...ROYAL_RUMBLE_GAMERS_PROMPTS,
  ...ROYAL_RUMBLE_FOOTBALL_PROMPTS,
  ...ROYAL_RUMBLE_DAILY_PROMPTS,
  ...ROYAL_RUMBLE_GENERAL_PROMPTS,
];
