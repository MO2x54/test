import type { Player, PlayerDeviceType } from '../types/game';

export const DESKTOP_HOST_DISCONNECT_TIMEOUT_MS = 10_000;
export const MOBILE_GRACE_PERIOD_MS = 28_000;
export const MOBILE_HOST_DISCONNECT_TIMEOUT_MS = 10_000;
export const HOST_DISCONNECT_TIMEOUT_MS = DESKTOP_HOST_DISCONNECT_TIMEOUT_MS;

export const PRESENCE_HEARTBEAT_INTERVAL_MS = 5_000;
export const MOBILE_STALE_HEARTBEAT_MS = 28_000;
export const DESKTOP_STALE_HEARTBEAT_MS = 75_000;
export const PRESENCE_STALE_HEARTBEAT_MS = DESKTOP_STALE_HEARTBEAT_MS;
export const PRESENCE_TEMP_BOT_TAKEOVER_MS = 30_000;
export const PRESENCE_GRACE_PERIOD_MS = MOBILE_GRACE_PERIOD_MS;

let syncedServerTimeOffsetMs = 0;

export function setSyncedServerTimeOffset(offsetMs: number): void {
  if (typeof offsetMs === 'number' && Number.isFinite(offsetMs)) {
    syncedServerTimeOffsetMs = offsetMs;
  }
}

export function getSyncedServerNow(): number {
  return Date.now() + syncedServerTimeOffsetMs;
}

export function detectClientDeviceType(): PlayerDeviceType {
  if (typeof navigator === 'undefined') return 'desktop';
  const navWithUaData = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (navWithUaData.userAgentData?.mobile === true) {
    return 'mobile';
  }
  const ua = navigator.userAgent || '';
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(
      ua,
    );
  const isIpadOs =
    navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  if (isMobileUa || isIpadOs) {
    return 'mobile';
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth < 1024
  ) {
    return 'mobile';
  }
  return 'desktop';
}

export function getPlayerDeviceType(player: Player | undefined): PlayerDeviceType {
  return player?.deviceType === 'mobile' ? 'mobile' : 'desktop';
}

export function getStaleHeartbeatMs(player: Player | undefined): number {
  return getPlayerDeviceType(player) === 'mobile'
    ? MOBILE_STALE_HEARTBEAT_MS
    : DESKTOP_STALE_HEARTBEAT_MS;
}

export function getHostDisconnectTimeoutMs(player: Player | undefined): number {
  return getPlayerDeviceType(player) === 'mobile'
    ? MOBILE_HOST_DISCONNECT_TIMEOUT_MS
    : DESKTOP_HOST_DISCONNECT_TIMEOUT_MS;
}

export function getMobileAwaySinceMs(player: Player | undefined): number | null {
  if (!player) return null;
  if (typeof player.disconnectedAt === 'number' && typeof player.lastSeen === 'number') {
    // Cap disconnectedAt with lastSeen + one heartbeat interval so delayed Firebase
    // onDisconnect socket teardown cannot reset/extend the grace window.
    return Math.min(player.disconnectedAt, player.lastSeen + PRESENCE_HEARTBEAT_INTERVAL_MS);
  }
  if (typeof player.disconnectedAt === 'number') {
    return player.disconnectedAt;
  }
  if (typeof player.lastSeen === 'number') {
    return player.lastSeen;
  }
  return null;
}

export function isPlayerOffline(
  player: Player | undefined,
  now = getSyncedServerNow(),
): boolean {
  if (!player) return true;
  if (player.isBot && !player.isTemporaryBot) return false;
  if (player.isTemporaryBot) return true;

  const isMobile = getPlayerDeviceType(player) === 'mobile';
  const isExplicitlyDisconnected =
    player.isOnline === false ||
    player.isConnected === false ||
    player.status === 'disconnected' ||
    typeof player.disconnectedAt === 'number';

  if (isMobile) {
    if (isExplicitlyDisconnected) {
      const awaySince = getMobileAwaySinceMs(player);
      if (awaySince !== null && now - awaySince < MOBILE_GRACE_PERIOD_MS) {
        return false;
      }
      return true;
    }
    if (
      typeof player.lastSeen === 'number' &&
      now - player.lastSeen >= MOBILE_STALE_HEARTBEAT_MS
    ) {
      return true;
    }
    return false;
  }

  // Desktop: only considered offline on real tab-close / network disconnect,
  // or if heartbeats completely stopped for longer than browser background throttling.
  if (isExplicitlyDisconnected) return true;
  if (
    typeof player.lastSeen === 'number' &&
    now - player.lastSeen > DESKTOP_STALE_HEARTBEAT_MS
  ) {
    return true;
  }
  return false;
}

export function isHostDisconnected(
  player: Player | undefined,
  now = getSyncedServerNow(),
): boolean {
  if (!player) return true;
  if (player.isBot && !player.isTemporaryBot) return false;
  if (player.isTemporaryBot) return true;
  if (
    player.isOnline === false ||
    player.isConnected === false ||
    player.status === 'disconnected' ||
    typeof player.disconnectedAt === 'number'
  ) {
    return true;
  }
  return isPlayerOffline(player, now);
}

export function getOfflineElapsedSec(
  player: Player | undefined,
  now = getSyncedServerNow(),
): number {
  if (!player || !isPlayerOffline(player, now)) return 0;
  if (getPlayerDeviceType(player) === 'mobile') {
    const awaySince = getMobileAwaySinceMs(player);
    if (awaySince !== null) {
      return Math.max(0, Math.floor((now - awaySince) / 1000));
    }
  }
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
