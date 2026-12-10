import type { Player } from '../types/game';

export const HOST_DISCONNECT_TIMEOUT_MS = 15_000;
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 5_000;
export const PRESENCE_STALE_HEARTBEAT_MS = 18_000;
export const PRESENCE_TEMP_BOT_TAKEOVER_MS = 30_000;
export const PRESENCE_GRACE_PERIOD_MS = PRESENCE_TEMP_BOT_TAKEOVER_MS;

let syncedServerTimeOffsetMs = 0;

export function setSyncedServerTimeOffset(offsetMs: number): void {
  if (typeof offsetMs === 'number' && Number.isFinite(offsetMs)) {
    syncedServerTimeOffsetMs = offsetMs;
  }
}

export function getSyncedServerNow(): number {
  return Date.now() + syncedServerTimeOffsetMs;
}

export function isPlayerOffline(
  player: Player | undefined,
  now = getSyncedServerNow(),
): boolean {
  if (!player) return true;
  if (player.isBot && !player.isTemporaryBot) return false;
  if (player.isOnline === false) return true;
  if (player.isConnected === false) return true;
  if (player.status === 'disconnected') return true;
  if (typeof player.disconnectedAt === 'number') return true;
  if (player.isTemporaryBot) return true;
  if (
    typeof player.lastSeen === 'number' &&
    now - player.lastSeen > PRESENCE_STALE_HEARTBEAT_MS
  ) {
    return true;
  }
  return false;
}

export function getOfflineElapsedSec(
  player: Player | undefined,
  now = getSyncedServerNow(),
): number {
  if (!player || !isPlayerOffline(player, now)) return 0;
  if (typeof player.disconnectedAt === 'number') {
    return Math.max(0, Math.floor((now - player.disconnectedAt) / 1000));
  }
  if (typeof player.lastSeen === 'number') {
    return Math.max(0, Math.floor((now - player.lastSeen) / 1000));
  }
  return 0;
}

export function formatOfflineDurationArabic(elapsedSec: number): string {
  if (elapsedSec < 5) return 'الآن';
  if (elapsedSec < 60) return `منذ ${elapsedSec}ث`;
  const mins = Math.floor(elapsedSec / 60);
  if (mins < 60) return `منذ ${mins} د`;
  return 'منذ أكثر من ساعة';
}

/**
 * Returns IDs of players who are actively participating (online humans + bots).
 * Excludes disconnected humans so rounds never hang waiting for an offline player.
 * Falls back to all player IDs if every player appears offline.
 */
export function getConnectedOrBotPlayerIds(
  players: Record<string, Player>,
  now = getSyncedServerNow(),
): string[] {
  const all = Object.values(players);
  if (all.length === 0) return [];
  const active = all.filter((p) => {
    if (!p) return false;
    if (p.isBot) return true;
    return !isPlayerOffline(p, now);
  });
  return (active.length > 0 ? active : all).map((p) => p.id);
}
