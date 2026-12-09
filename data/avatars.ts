import { createElement } from 'react';
import type { AvatarOption, Player } from '../types/game';

function createAvatarImage(src: string, alt: string) {
  return createElement('img', {
    src,
    alt,
    draggable: false,
    decoding: 'async',
    className:
      'inline-block w-[1.3em] h-[1.3em] max-w-full max-h-full object-contain align-middle shrink-0 select-none pointer-events-none',
  });
}

export const AVATARS: AvatarOption[] = [
  { id: 'fox', emoji: '🦊', label: 'ثعلب ذكي', bgClass: 'bg-amber-500/20' },
  { id: 'lion', emoji: '🦁', label: 'أسد اللمّة', bgClass: 'bg-orange-500/20' },
  { id: 'owl', emoji: '🦉', label: 'سهران', bgClass: 'bg-indigo-500/20' },
  { id: 'cat', emoji: '🐱', label: 'قط رايق', bgClass: 'bg-rose-500/20' },
  { id: 'panda', emoji: '🐼', label: 'باندا', bgClass: 'bg-emerald-500/20' },
  { id: 'octo', emoji: '🐙', label: 'أخطبوط', bgClass: 'bg-sky-500/20' },
  { id: 'frog', emoji: '🐸', label: 'فرفوش', bgClass: 'bg-teal-500/20' },
  { id: 'monkey', emoji: '🐵', label: 'مشاكس', bgClass: 'bg-yellow-500/20' },
  { id: 'penguin', emoji: '🐧', label: 'بطريق', bgClass: 'bg-cyan-500/20' },
  { id: 'unicorn', emoji: '🦄', label: 'خيالي', bgClass: 'bg-fuchsia-500/20' },
  { id: 'bear', emoji: '🐻', label: 'دبدوب', bgClass: 'bg-amber-700/25' },
  { id: 'dragon', emoji: '🐲', label: 'تنين', bgClass: 'bg-red-500/20' },
  { id: 'wolf', emoji: '🐺', label: 'ذئب الليل', bgClass: 'bg-slate-500/25' },
  { id: 'tiger', emoji: '🐯', label: 'نمر جريء', bgClass: 'bg-orange-600/20' },
  { id: 'rabbit', emoji: '🐰', label: 'أرنب سريع', bgClass: 'bg-pink-500/20' },
  { id: 'koala', emoji: '🐨', label: 'كوالا هادئ', bgClass: 'bg-zinc-500/25' },
  { id: 'dolphin', emoji: '🐬', label: 'دولفين', bgClass: 'bg-sky-600/20' },
  { id: 'shark', emoji: '🦈', label: 'قرش البحر', bgClass: 'bg-blue-500/20' },
  { id: 'bee', emoji: '🐝', label: 'نحلة نشيطة', bgClass: 'bg-yellow-400/20' },
  { id: 'butterfly', emoji: '🦋', label: 'فراشة', bgClass: 'bg-violet-500/20' },
  { id: 'dino', emoji: '🦖', label: 'ديناصور', bgClass: 'bg-lime-500/20' },
  { id: 'flamingo', emoji: '🦩', label: 'فلامنجو', bgClass: 'bg-rose-400/20' },
  { id: 'turtle', emoji: '🐢', label: 'سلحفاة حكيمة', bgClass: 'bg-emerald-600/20' },
  { id: 'wizard', emoji: '🧙', label: 'ساحر ذكي', bgClass: 'bg-purple-500/20' },
  { id: 'astro', emoji: '🧑‍🚀', label: 'رائد فضاء', bgClass: 'bg-cyan-600/20' },
  { id: 'robot', emoji: '🤖', label: 'روبوت', bgClass: 'bg-indigo-600/20' },
  { id: 'deer', emoji: '🦌', label: 'emma', bgClass: 'bg-amber-400/20' },
  { id: 'blossom', emoji: '🎀', label: 'فيونكة', bgClass: 'bg-pink-500/25' },
  { id: 'buttercup', emoji: '⚡', label: 'برق', bgClass: 'bg-emerald-500/25' },
  { id: 'bubbles', emoji: '🫧', label: 'بلونة', bgClass: 'bg-sky-400/25' },
  { id: 'ninja-shell', emoji: '🥋', label: 'نينجا', bgClass: 'bg-teal-600/25' },
  {
    id: 'ppg-blossom',
    imageUrl: '/assets/aistudio/bria-rmbg3-cutout__1__28c20697.png',
    emoji: createAvatarImage('/assets/aistudio/bria-rmbg3-cutout__1__28c20697.png', 'Blossom'),
    label: 'Blossom',
    bgClass: 'bg-rose-500/20',
  },
  {
    id: 'ppg-buttercup',
    imageUrl: '/assets/aistudio/Removal-597_ba643ecd.png',
    emoji: createAvatarImage('/assets/aistudio/Removal-597_ba643ecd.png', 'Buttercup'),
    label: 'Buttercup',
    bgClass: 'bg-emerald-500/20',
  },
  {
    id: 'ppg-bubbles',
    imageUrl: '/assets/aistudio/Removal-417_e1daa5af.png',
    emoji: createAvatarImage('/assets/aistudio/Removal-417_e1daa5af.png', 'Bubbles'),
    label: 'Bubbles',
    bgClass: 'bg-sky-500/20',
  },
];

export const DEMO_ARABIC_NAMES = [
  'أحمد',
  'سارة',
  'يوسف',
  'نور',
  'كريم',
  'مريم',
  'عمر',
  'ليلى',
  'طارق',
  'هنا',
];

export function getAvatarById(avatarId: string): AvatarOption {
  return AVATARS.find((item) => item.id === avatarId) ?? AVATARS[0];
}

export function getUsedAvatarIds(
  players: Record<string, Player> | undefined | null,
  excludePlayerId?: string,
): Set<string> {
  const used = new Set<string>();
  if (!players) return used;
  for (const player of Object.values(players)) {
    if (excludePlayerId && player.id === excludePlayerId) continue;
    if (player.avatarId) {
      used.add(player.avatarId);
    }
  }
  return used;
}

export function isAvatarTakenInRoom(
  players: Record<string, Player> | undefined | null,
  avatarId: string,
  excludePlayerId?: string,
): boolean {
  return getUsedAvatarIds(players, excludePlayerId).has(avatarId);
}

export function pickUnusedAvatarId(
  players: Record<string, Player> | undefined | null,
  preferredAvatarId?: string,
  excludePlayerId?: string,
): string {
  const used = getUsedAvatarIds(players, excludePlayerId);
  if (
    preferredAvatarId &&
    AVATARS.some((a) => a.id === preferredAvatarId) &&
    !used.has(preferredAvatarId)
  ) {
    return preferredAvatarId;
  }
  const available = AVATARS.find((a) => !used.has(a.id));
  if (available) return available.id;
  return preferredAvatarId && AVATARS.some((a) => a.id === preferredAvatarId)
    ? preferredAvatarId
    : AVATARS[0].id;
}
