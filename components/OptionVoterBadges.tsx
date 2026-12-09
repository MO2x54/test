import { getAvatarById } from '../data/avatars';
import type { Player } from '../types/game';

export interface OptionVoterEntry {
  player: Player;
  outcome?: 'correct' | 'wrong';
}

interface OptionVoterBadgesProps {
  voters?: Player[];
  entries?: OptionVoterEntry[];
  bordered?: boolean;
  compact?: boolean;
  prefixLabel?: string;
}

export function OptionVoterBadges({
  voters,
  entries,
  bordered = true,
  compact = false,
  prefixLabel,
}: OptionVoterBadgesProps) {
  const items: OptionVoterEntry[] =
    entries ?? (voters ? voters.map((player) => ({ player })) : []);

  if (items.length === 0) return null;

  return (
    <div
      className={`w-full flex flex-wrap items-center gap-1.5 ${
        bordered ? 'pt-2 border-t border-white/[0.08]' : ''
      }`}
    >
      {prefixLabel && (
        <span className="text-[11px] font-medium text-slate-400 ml-0.5">
          {prefixLabel}
        </span>
      )}
      {items.map(({ player, outcome }) => {
        const avatar = getAvatarById(player.avatarId);
        const borderTone =
          outcome === 'correct'
            ? 'border-emerald-400/35'
            : outcome === 'wrong'
              ? 'border-rose-400/35'
              : 'border-white/10';

        return (
          <span
            key={player.id}
            title={player.name}
            className={`inline-flex items-center gap-1 rounded-lg bg-[#0B0C10]/75 border ${borderTone} ${
              compact ? 'px-1.5 py-0.5' : 'px-1.5 py-0.5'
            }`}
          >
            <span
              className={`${
                compact ? 'w-4 h-4 text-[10px]' : 'w-5 h-5 text-xs'
              } rounded-md ${avatar.bgClass} flex items-center justify-center leading-none shrink-0`}
              aria-hidden="true"
            >
              {avatar.emoji}
            </span>
            <span className="text-[11px] font-medium text-slate-200 max-w-[76px] truncate">
              {player.name}
            </span>
          </span>
        );
      })}
    </div>
  );
}
