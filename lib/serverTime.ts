/**
 * Firebase RTDB Server Time Sync
 * -------------------------------------------------------------------
 * Tracks `.info/serverTimeOffset` (serverTime - Date.now() in ms)
 * so all players compute countdown deadlines and reading fairness windows
 * against a single shared clock regardless of mobile/PC clock drift.
 */

let serverTimeOffsetMs = 0;

export function setServerTimeOffsetMs(offsetMs: number): void {
  if (typeof offsetMs === 'number' && Number.isFinite(offsetMs)) {
    serverTimeOffsetMs = offsetMs;
  }
}

export function getServerTimeOffsetMs(): number {
  return serverTimeOffsetMs;
}

export function getServerNow(): number {
  return Date.now() + serverTimeOffsetMs;
}
