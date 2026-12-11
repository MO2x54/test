import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AVATARS } from '../data/avatars';
import { hasPendingBotAction } from '../lib/botEngine';
import { getServerNow } from '../lib/serverTime';
import {
  subscribeToFirebaseConnection,
  type RealtimeConnectionStatus,
} from '../lib/firebaseConfig';
import { normalizePlayerName, stripTempBotSuffix } from '../lib/playerName';
import { sound } from '../lib/sound';
import {
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  PRESENCE_TEMP_BOT_TAKEOVER_MS,
  detectClientDeviceType,
  getHostDisconnectTimeoutMs,
  getKickCooldownRemainingSec,
  getMobileAwaySinceMs,
  getPlayerDeviceType,
  getRoomService,
  getStaleHeartbeatMs,
  isHostDisconnected,
  isPlayerBannedFromRoom,
  isPlayerOffline,
  normalizeRoomCode,
} from '../services/roomService';
import type {
  BankSettings,
  BaraSettings,
  BilliardsSettings,
  BilliardsTeamId,
  BotDifficulty,
  BuzzerSettings,
  CodenamesRole,
  CodenamesSettings,
  CodenamesTeam,
  DominoSettings,
  DominoSide,
  DrawSettings,
  DrawStroke,
  FlagsSettings,
  GameId,
  IkhdaahomSettings,
  LetterSettings,
  MafiaSettings,
  MazadSettings,
  MeenElaqrabSettings,
  MeenSettings,
  Player,
  PlayerProfile,
  ProverbsSettings,
  ReversedWordsSettings,
  RoomState,
  RoyalRumbleJudgeAction,
  RoyalRumbleSettings,
  SnakesLaddersSettings,
  SpadesSettings,
  TelephoneSettings,
  TriviaSettings,
  WhoAmIAnswerValue,
  WhoAmISettings,
  WordRushSettings,
  WyrChoice,
  WyrSettings,
} from '../types/game';

const PROFILE_STORAGE_KEY = 'lametna_player_profile_v1';
const DEVICE_ID_STORAGE_KEY = 'lametna_device_id_v1';
const ROOM_SESSIONS_STORAGE_KEY = 'lametna_room_sessions_v1';
const MAX_SAVED_ROOM_SESSIONS = 12;
const TAB_PLAYER_ID_KEY = 'lametna_tab_player_id';
const TAB_PLAYER_NAME_KEY = 'lametna_tab_player_name';
const TAB_PLAYER_AVATAR_KEY = 'lametna_tab_player_avatar';
const TAB_ACTIVE_ROOM_KEY = 'lametna_tab_active_room';

export interface RoomNotice {
  message: string;
  tone: 'kicked' | 'banned' | 'info' | 'host';
}

interface SavedRoomSession {
  playerId: string;
  playerName: string;
  avatarId: string;
  updatedAt: number;
}

function readAllSavedRoomSessions(): Record<string, SavedRoomSession> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ROOM_SESSIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<SavedRoomSession>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, SavedRoomSession> = {};
    for (const [rawCode, entry] of Object.entries(parsed)) {
      const code = normalizeRoomCode(rawCode);
      if (
        code.length === 4 &&
        entry &&
        typeof entry.playerId === 'string' &&
        entry.playerId.trim().length > 0
      ) {
        result[code] = {
          playerId: entry.playerId,
          playerName: typeof entry.playerName === 'string' ? entry.playerName : '',
          avatarId:
            typeof entry.avatarId === 'string' &&
            AVATARS.some((a) => a.id === entry.avatarId)
              ? entry.avatarId
              : AVATARS[0].id,
          updatedAt:
            typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

function getSavedRoomSession(rawCode: string): SavedRoomSession | null {
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 4) return null;
  const all = readAllSavedRoomSessions();
  return all[code] ?? null;
}

function saveRoomSession(
  rawCode: string,
  session: Omit<SavedRoomSession, 'updatedAt'>,
) {
  if (typeof window === 'undefined') return;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 4 || !session.playerId) return;
  try {
    const all = readAllSavedRoomSessions();
    all[code] = {
      ...session,
      updatedAt: Date.now(),
    };
    const entries = Object.entries(all).sort(
      ([, a], [, b]) => b.updatedAt - a.updatedAt,
    );
    const trimmed = Object.fromEntries(entries.slice(0, MAX_SAVED_ROOM_SESSIONS));
    localStorage.setItem(ROOM_SESSIONS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage failures
  }
}

function clearSavedRoomSession(rawCode: string | null | undefined) {
  if (typeof window === 'undefined' || !rawCode) return;
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 4) return;
  try {
    const all = readAllSavedRoomSessions();
    if (all[code]) {
      delete all[code];
      localStorage.setItem(ROOM_SESSIONS_STORAGE_KEY, JSON.stringify(all));
    }
  } catch {
    // Ignore storage failures
  }
}

function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

let fallbackDeviceId: string | null = null;

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') {
    if (!fallbackDeviceId) {
      fallbackDeviceId = `dev_${Math.random().toString(36).slice(2, 12)}`;
    }
    return fallbackDeviceId;
  }
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 6) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    if (!fallbackDeviceId) {
      fallbackDeviceId = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    return fallbackDeviceId;
  }
}

function generateTabSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ses_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function pickRandomAvatarId(): string {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
}

function getInviteCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const hashMatch = window.location.hash.match(/(?:^#|&)room=([A-Za-z0-9]+)/i);
  if (hashMatch?.[1]) {
    return normalizeRoomCode(hashMatch[1]);
  }
  const params = new URLSearchParams(window.location.search);
  return normalizeRoomCode(params.get('room') || '');
}

function getTabActiveRoomCode(profileName: string): string | null {
  if (typeof window === 'undefined' || profileName.trim().length < 2) return null;
  try {
    const savedRoom = normalizeRoomCode(sessionStorage.getItem(TAB_ACTIVE_ROOM_KEY) || '');
    if (savedRoom.length !== 4) return null;
    const urlCode = getInviteCodeFromUrl();
    if (urlCode.length === 4 && urlCode !== savedRoom) {
      return null;
    }
    return savedRoom;
  } catch {
    return null;
  }
}

function persistTabActiveRoomCode(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (code && normalizeRoomCode(code).length === 4) {
      sessionStorage.setItem(TAB_ACTIVE_ROOM_KEY, normalizeRoomCode(code));
    } else {
      sessionStorage.removeItem(TAB_ACTIVE_ROOM_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

function loadInitialProfile(): PlayerProfile {
  try {
    let tabPlayerId = sessionStorage.getItem(TAB_PLAYER_ID_KEY);
    if (!tabPlayerId) {
      tabPlayerId = generatePlayerId();
      sessionStorage.setItem(TAB_PLAYER_ID_KEY, tabPlayerId);
    }

    const tabPlayerName = sessionStorage.getItem(TAB_PLAYER_NAME_KEY);
    const tabPlayerAvatar = sessionStorage.getItem(TAB_PLAYER_AVATAR_KEY);
    const tabActiveRoom = normalizeRoomCode(
      sessionStorage.getItem(TAB_ACTIVE_ROOM_KEY) || '',
    );
    const urlCode = getInviteCodeFromUrl();
    const isSameRoomRefresh =
      tabActiveRoom.length === 4 && (!urlCode || urlCode === tabActiveRoom);
    const hasForeignInviteLink = urlCode.length === 4 && !isSameRoomRefresh;

    const validTabAvatar =
      typeof tabPlayerAvatar === 'string' &&
      AVATARS.some((a) => a.id === tabPlayerAvatar)
        ? tabPlayerAvatar
        : null;

    // Never pre-fill another user's saved localStorage name when arriving via a new invite link
    if (hasForeignInviteLink) {
      return {
        id: tabPlayerId,
        name: typeof tabPlayerName === 'string' ? tabPlayerName : '',
        avatarId: validTabAvatar ?? pickRandomAvatarId(),
      };
    }

    const savedRaw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (savedRaw) {
      const saved = JSON.parse(savedRaw) as Partial<PlayerProfile>;
      return {
        id: tabPlayerId,
        name:
          typeof tabPlayerName === 'string'
            ? tabPlayerName
            : typeof saved.name === 'string'
              ? saved.name
              : '',
        avatarId:
          validTabAvatar ??
          (typeof saved.avatarId === 'string' &&
          AVATARS.some((a) => a.id === saved.avatarId)
            ? saved.avatarId
            : AVATARS[0].id),
      };
    }

    return {
      id: tabPlayerId,
      name: typeof tabPlayerName === 'string' ? tabPlayerName : '',
      avatarId: validTabAvatar ?? pickRandomAvatarId(),
    };
  } catch {
    return {
      id: generatePlayerId(),
      name: '',
      avatarId: AVATARS[0].id,
    };
  }
}

function syncRoomParamInUrl(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    url.hash = code ? `room=${code}` : '';
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history API restrictions in sandboxed frames
  }
}

export function useRoom() {
  const service = useMemo(() => getRoomService(), []);
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const [tabSessionId] = useState<string>(() => generateTabSessionId());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadInitialProfile());
  const [inviteCode, setInviteCode] = useState<string>(() => getInviteCodeFromUrl());
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() =>
    getTabActiveRoomCode(profile.name),
  );
  const [room, setRoom] = useState<RoomState | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() => {
    const tabRoom = getTabActiveRoomCode(profile.name);
    if (tabRoom) return true;
    const urlCode = getInviteCodeFromUrl();
    return urlCode.length === 4;
  });
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomNotice, setRoomNotice] = useState<RoomNotice | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<RealtimeConnectionStatus>(
    () => (service.mode === 'firebase' ? 'connecting' : 'local'),
  );

  const prevPlayerCountRef = useRef<number>(0);
  const reclaimInFlightRef = useRef<boolean>(false);
  const intentionallyLeavingRef = useRef<boolean>(false);
  const seenOwnSessionRef = useRef<boolean>(false);
  const claimedRoomSessionRef = useRef<string | null>(null);
  const lastSeenHostTransferIdRef = useRef<string | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const connectionStatusRef = useRef(connectionStatus);
  connectionStatusRef.current = connectionStatus;

  useEffect(() => {
    const unsubscribe = subscribeToFirebaseConnection((status) => {
      connectionStatusRef.current = status;
      setConnectionStatus(status);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const seat = room?.players?.[profile.id];
    if (!seat || !room) return;
    const seatAvatarId = seat.avatarId;
    const cleanSeatName =
      stripTempBotSuffix(seat.originalName || seat.name || profile.name).trim() ||
      profile.name;
    saveRoomSession(room.code, {
      playerId: profile.id,
      playerName: cleanSeatName,
      avatarId: seatAvatarId || profile.avatarId,
    });
    if (seatAvatarId && seatAvatarId !== profile.avatarId) {
      setProfile((prev) =>
        prev.avatarId === seatAvatarId ? prev : { ...prev, avatarId: seatAvatarId },
      );
    }
  }, [room, profile.id, profile.avatarId, profile.name]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => {
      const code = getInviteCodeFromUrl();
      if (code.length === 4 && !activeRoomCode) {
        if (getSavedRoomSession(code)) {
          setIsRestoringSession(true);
        }
        setInviteCode(code);
        try {
          if (!sessionStorage.getItem(TAB_PLAYER_NAME_KEY)) {
            setProfile((prev) => ({
              ...prev,
              name: '',
              avatarId: pickRandomAvatarId(),
            }));
          }
        } catch {
          // Ignore storage restrictions
        }
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [activeRoomCode]);

  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_PLAYER_NAME_KEY, profile.name);
      sessionStorage.setItem(TAB_PLAYER_AVATAR_KEY, profile.avatarId);
      // Do not overwrite host's saved localStorage profile from an invite-link screen until joining
      if (!inviteCode || activeRoomCode) {
        localStorage.setItem(
          PROFILE_STORAGE_KEY,
          JSON.stringify({ name: profile.name, avatarId: profile.avatarId }),
        );
      }
    } catch {
      // Ignore storage failures
    }
  }, [profile.name, profile.avatarId, inviteCode, activeRoomCode]);

  // When opening an invite link, verify if this device/player already has an active seat (or was kicked) in Firebase RTDB
  useEffect(() => {
    if (activeRoomCode) return;
    const code = normalizeRoomCode(inviteCode);
    if (code.length !== 4) {
      setIsRestoringSession(false);
      return;
    }

    const saved = getSavedRoomSession(code);
    let cancelled = false;
    setIsRestoringSession(true);

    void (async () => {
      try {
        const fetchedRoom = await service.getRoomSnapshot(code);
        if (cancelled) return;

        if (!fetchedRoom) {
          clearSavedRoomSession(code);
          setIsRestoringSession(false);
          return;
        }

        const wasBanned = isPlayerBannedFromRoom(
          fetchedRoom,
          saved?.playerId,
          deviceId,
        );
        if (wasBanned) {
          clearSavedRoomSession(code);
          syncRoomParamInUrl(null);
          setInviteCode('');
          const banMessage =
            'تم حظرك من هذه الغرفة بواسطة صاحب الغرفة ولا يمكنك دخولها مجدداً.';
          setError(banMessage);
          setRoomNotice({ message: banMessage, tone: 'banned' });
          setIsRestoringSession(false);
          return;
        }

        const kickCooldownSec = getKickCooldownRemainingSec(
          fetchedRoom,
          saved?.playerId,
          deviceId,
        );
        if (kickCooldownSec > 0) {
          clearSavedRoomSession(code);
          syncRoomParamInUrl(null);
          setInviteCode('');
          const kickMessage = `تم طردك من هذه الغرفة مؤقتاً. يمكنك الانضمام مجدداً بعد ${kickCooldownSec} ثانية.`;
          setError(kickMessage);
          setRoomNotice({ message: kickMessage, tone: 'kicked' });
          setIsRestoringSession(false);
          return;
        }

        // Reuse existing seat ONLY by saved playerId OR by matching deviceId + normalized player name,
        // and never auto-steal an active online seat belonging to another tab/session.
        const serverNow = service.getServerNow ? service.getServerNow() : Date.now();
        const seatBySavedId = saved ? fetchedRoom.players?.[saved.playerId] : undefined;
        const savedNorm = saved?.playerName ? normalizePlayerName(saved.playerName) : '';
        const profileNorm = normalizePlayerName(profileRef.current.name);
        const expectedNorm = savedNorm || profileNorm;
        const seatByDevice = expectedNorm
          ? Object.values(fetchedRoom.players ?? {}).find(
              (p) =>
                (!p.isBot || p.isTemporaryBot) &&
                p.deviceId &&
                p.deviceId === deviceId &&
                normalizePlayerName(p.originalName ?? p.name) === expectedNorm,
            )
          : undefined;
        const candidateSeat = seatBySavedId ?? seatByDevice;
        const seat =
          candidateSeat &&
          (candidateSeat.sessionId === tabSessionId ||
            isHostDisconnected(candidateSeat, serverNow) ||
            Boolean(candidateSeat.isTemporaryBot))
            ? candidateSeat
            : undefined;

        if (!seat) {
          if (saved) {
            clearSavedRoomSession(code);
          }
          setIsRestoringSession(false);
          return;
        }

        const cleanSeatName =
          stripTempBotSuffix(
            seat.originalName || seat.name || saved?.playerName || '',
          ).trim() ||
          saved?.playerName ||
          'لاعب';
        const resolvedAvatarId =
          seat.avatarId || saved?.avatarId || profileRef.current.avatarId;

        if (service.reclaimDisconnectedPlayer) {
          await service.reclaimDisconnectedPlayer(code, {
            id: seat.id,
            name: cleanSeatName,
            avatarId: resolvedAvatarId,
            joinedAt: seat.joinedAt || Date.now(),
            deviceId,
            sessionId: tabSessionId,
          });
          if (cancelled) return;
        }

        try {
          sessionStorage.setItem(TAB_PLAYER_ID_KEY, seat.id);
          sessionStorage.setItem(TAB_PLAYER_NAME_KEY, cleanSeatName);
          sessionStorage.setItem(TAB_PLAYER_AVATAR_KEY, resolvedAvatarId);
        } catch {
          // Ignore storage failures
        }
        persistTabActiveRoomCode(code);
        syncRoomParamInUrl(code);
        saveRoomSession(code, {
          playerId: seat.id,
          playerName: cleanSeatName,
          avatarId: resolvedAvatarId,
        });

        intentionallyLeavingRef.current = false;
        seenOwnSessionRef.current = true;
        claimedRoomSessionRef.current = code;
        setError(null);
        setRoomNotice(null);
        setProfile({
          id: seat.id,
          name: cleanSeatName,
          avatarId: resolvedAvatarId,
        });
        setInviteCode('');
        setActiveRoomCode(code);
      } catch {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeRoomCode, deviceId, inviteCode, service, tabSessionId]);

  useEffect(() => {
    if (!activeRoomCode) {
      setRoom(null);
      prevPlayerCountRef.current = 0;
      reclaimInFlightRef.current = false;
      seenOwnSessionRef.current = false;
      claimedRoomSessionRef.current = null;
      return;
    }

    let unsubscribed = false;
    let pendingVerifyTimer: number | null = null;

    const clearPendingVerify = () => {
      if (pendingVerifyTimer !== null) {
        window.clearTimeout(pendingVerifyTimer);
        pendingVerifyTimer = null;
      }
    };

    const finalizeRoomClosed = (msg: string, tone: RoomNotice['tone'] = 'info') => {
      clearPendingVerify();
      void service.cancelPresence?.(activeRoomCode, profile.id);
      clearSavedRoomSession(activeRoomCode);
      setRoom(null);
      setActiveRoomCode(null);
      persistTabActiveRoomCode(null);
      syncRoomParamInUrl(null);
      setInviteCode('');
      if (!intentionallyLeavingRef.current) {
        setError(msg);
        setRoomNotice({ message: msg, tone });
      }
    };

    const scheduleVerifiedExit = (
      reason: 'room-missing' | 'seat-missing',
      msg: string,
    ) => {
      if (intentionallyLeavingRef.current) {
        finalizeRoomClosed(msg, 'info');
        return;
      }
      if (pendingVerifyTimer !== null) return;

      const isCurrentlyOffline =
        connectionStatusRef.current !== 'connected' ||
        (typeof navigator !== 'undefined' && navigator.onLine === false);
      const delayMs = isCurrentlyOffline ? 3500 : 1800;

      pendingVerifyTimer = window.setTimeout(() => {
        pendingVerifyTimer = null;
        if (unsubscribed || intentionallyLeavingRef.current) return;

        // If browser is still offline/reconnecting, wait and re-check instead of throwing a false room-closed error
        if (
          connectionStatusRef.current !== 'connected' ||
          (typeof navigator !== 'undefined' && navigator.onLine === false)
        ) {
          scheduleVerifiedExit(reason, msg);
          return;
        }

        void (async () => {
          try {
            let verified = await service.getRoomSnapshot(activeRoomCode);
            if (unsubscribed || intentionallyLeavingRef.current) return;

            // If room/seat appears missing, wait briefly and re-verify once to defeat transient RTDB blips
            if (!verified || !verified.players?.[profile.id]) {
              await new Promise((resolve) => window.setTimeout(resolve, 1000));
              if (unsubscribed || intentionallyLeavingRef.current) return;
              const rechecked = await service.getRoomSnapshot(activeRoomCode);
              if (unsubscribed || intentionallyLeavingRef.current) return;
              verified = rechecked;
            }

            if (!verified) {
              finalizeRoomClosed('تم إغلاق الغرفة أو انتهت الجلسة.', 'info');
              return;
            }
            const verifiedBanned = isPlayerBannedFromRoom(verified, profile.id, deviceId);
            if (verifiedBanned) {
              finalizeRoomClosed(
                'تم حظرك من هذه الغرفة بواسطة صاحب الغرفة ولا يمكنك دخولها مجدداً.',
                'banned',
              );
              return;
            }
            const verifiedKickSec = getKickCooldownRemainingSec(
              verified,
              profile.id,
              deviceId,
            );
            if (verifiedKickSec > 0) {
              finalizeRoomClosed(
                `تم طردك من الغرفة بواسطة صاحب الغرفة. يمكنك الانضمام مجدداً بعد ${verifiedKickSec} ثانية.`,
                'kicked',
              );
              return;
            }
            const verifiedSeat = verified.players?.[profile.id];
            if (!verifiedSeat) {
              finalizeRoomClosed(
                'انتهت جلستك في الغرفة بسبب انتهاء مهلة الاتصال، يمكنك الانضمام مجدداً.',
                'info',
              );
              return;
            }
            // Room and seat are still alive — transient glitch recovered cleanly!
            setRoom(verified);
          } catch {
            // Network read error during verification — keep session alive and let Firebase reconnect
          }
        })();
      }, delayMs);
    };

    const unsubscribe = service.subscribeToRoom(
      activeRoomCode,
      (updatedRoom) => {
        setIsRestoringSession(false);
        if (!updatedRoom) {
          scheduleVerifiedExit('room-missing', 'تم إغلاق الغرفة أو انتهت الجلسة.');
          return;
        }

        const wasBanned = isPlayerBannedFromRoom(updatedRoom, profile.id, deviceId);
        const kickCooldownSec = getKickCooldownRemainingSec(
          updatedRoom,
          profile.id,
          deviceId,
        );
        const mySeat = updatedRoom.players?.[profile.id];
        if (wasBanned || kickCooldownSec > 0) {
          if (wasBanned) {
            finalizeRoomClosed(
              'تم حظرك من هذه الغرفة بواسطة صاحب الغرفة ولا يمكنك دخولها مجدداً.',
              'banned',
            );
          } else {
            finalizeRoomClosed(
              `تم طردك من الغرفة بواسطة صاحب الغرفة. يمكنك الانضمام مجدداً بعد ${kickCooldownSec} ثانية.`,
              'kicked',
            );
          }
          return;
        }

        if (!mySeat) {
          scheduleVerifiedExit(
            'seat-missing',
            'انتهت جلستك في الغرفة بسبب انتهاء مهلة الاتصال، يمكنك الانضمام مجدداً.',
          );
          return;
        }

        // Valid live room + seat received: cancel any pending transient-null verification
        clearPendingVerify();

        // Track whether this tab's sessionId has been confirmed live in the room
        if (mySeat.sessionId === tabSessionId) {
          seenOwnSessionRef.current = true;
          claimedRoomSessionRef.current = activeRoomCode;
        } else if (
          mySeat.sessionId &&
          mySeat.sessionId !== tabSessionId &&
          seenOwnSessionRef.current
        ) {
          // Another tab on the same device took over this seat; cleanly step aside without removing the player
          void service.cancelPresence?.(activeRoomCode, profile.id);
          setRoom(null);
          setActiveRoomCode(null);
          persistTabActiveRoomCode(null);
          syncRoomParamInUrl(null);
          setInviteCode('');
          setRoomNotice({
            message: 'تم فتح جلستك في تبويب آخر على هذا الجهاز لمنع تكرار اللاعب.',
            tone: 'info',
          });
          return;
        }

        const needsInitialSessionClaim =
          claimedRoomSessionRef.current !== activeRoomCode &&
          (mySeat.sessionId !== tabSessionId || mySeat.deviceId !== deviceId);

        const clientDeviceType = detectClientDeviceType();
        const isHiddenMobile =
          clientDeviceType === 'mobile' &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden';

        // If connection temporarily dropped (offline mark / temp bot) OR this tab just reloaded/restored, reclaim cleanly
        if (
          !isHiddenMobile &&
          (mySeat.isTemporaryBot ||
            mySeat.isOnline === false ||
            mySeat.isConnected === false ||
            mySeat.status === 'disconnected' ||
            typeof mySeat.disconnectedAt === 'number' ||
            needsInitialSessionClaim) &&
          !intentionallyLeavingRef.current &&
          !reclaimInFlightRef.current &&
          service.reclaimDisconnectedPlayer
        ) {
          reclaimInFlightRef.current = true;
          claimedRoomSessionRef.current = activeRoomCode;
          void service
            .reclaimDisconnectedPlayer(activeRoomCode, {
              id: profile.id,
              name: mySeat.originalName || profileRef.current.name,
              avatarId: mySeat.avatarId || profileRef.current.avatarId,
              joinedAt: mySeat.joinedAt || Date.now(),
              deviceId,
              sessionId: tabSessionId,
              deviceType: clientDeviceType,
            })
            .finally(() => {
              reclaimInFlightRef.current = false;
            });
        }

        const nextCount = Object.keys(updatedRoom.players).length;
        if (prevPlayerCountRef.current > 0 && nextCount > prevPlayerCountRef.current) {
          sound.join();
        }
        prevPlayerCountRef.current = nextCount;

        setRoom(updatedRoom);
      },
      (err) => {
        setIsRestoringSession(false);
        setError(err.message || 'حدث خطأ في الاتصال بالغرفة.');
      },
    );

    return () => {
      unsubscribed = true;
      clearPendingVerify();
      unsubscribe();
    };
  }, [activeRoomCode, deviceId, profile.id, service, tabSessionId]);

  // Re-reclaim seat cleanly whenever network connection recovers while still in a room
  useEffect(() => {
    const clientDeviceType = detectClientDeviceType();
    const isHiddenMobile =
      clientDeviceType === 'mobile' &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden';
    if (
      !activeRoomCode ||
      !room ||
      connectionStatus !== 'connected' ||
      intentionallyLeavingRef.current ||
      isHiddenMobile ||
      !service.reclaimDisconnectedPlayer
    ) {
      return;
    }
    const mySeat = room.players?.[profile.id];
    const isBlocked =
      isPlayerBannedFromRoom(room, profile.id, deviceId) ||
      getKickCooldownRemainingSec(room, profile.id, deviceId) > 0;
    if (isBlocked) return;
    if (
      mySeat &&
      (mySeat.isTemporaryBot ||
        mySeat.isOnline === false ||
        mySeat.isConnected === false ||
        mySeat.status === 'disconnected' ||
        typeof mySeat.disconnectedAt === 'number') &&
      (!mySeat.sessionId || mySeat.sessionId === tabSessionId) &&
      !reclaimInFlightRef.current
    ) {
      reclaimInFlightRef.current = true;
      void service
        .reclaimDisconnectedPlayer(activeRoomCode, {
          id: profile.id,
          name: mySeat.originalName || profileRef.current.name,
          avatarId: mySeat.avatarId || profileRef.current.avatarId,
          joinedAt: mySeat.joinedAt || Date.now(),
          deviceId,
          sessionId: tabSessionId,
          deviceType: clientDeviceType,
        })
        .finally(() => {
          reclaimInFlightRef.current = false;
        });
    }
  }, [activeRoomCode, room, connectionStatus, deviceId, profile.id, service, tabSessionId]);

  // Device-aware presence heartbeat (5s):
  // - Desktop: stays continuously online across tab switches via an unthrottled Worker ticker;
  //   only marks offline on real tab-close (pagehide/beforeunload) or network loss.
  // - Mobile: starts a 28s grace period on visibilitychange('hidden') / pagehide, and immediately
  //   restores online status if the user returns before the grace period expires.
  const heartbeatSeat = room?.players?.[profile.id];
  const hasHeartbeatSeat = Boolean(
    activeRoomCode &&
      room?.code &&
      heartbeatSeat &&
      (!heartbeatSeat.sessionId || heartbeatSeat.sessionId === tabSessionId),
  );

  useEffect(() => {
    if (
      !activeRoomCode ||
      !hasHeartbeatSeat ||
      connectionStatus === 'disconnected' ||
      intentionallyLeavingRef.current ||
      !service.heartbeatPresence
    ) {
      return;
    }

    const clientDeviceType = detectClientDeviceType();
    const isMobileDevice = clientDeviceType === 'mobile';

    const sendHeartbeat = () => {
      if (intentionallyLeavingRef.current) return;
      if (
        isMobileDevice &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      void service.heartbeatPresence?.(
        activeRoomCode,
        profile.id,
        tabSessionId,
        clientDeviceType,
      );
    };

    const markAway = () => {
      if (intentionallyLeavingRef.current) return;
      void service.markDisconnected?.(activeRoomCode, profile.id, tabSessionId);
    };

    // Immediately refresh presence & room activity upon joining/reconnecting/host-change
    sendHeartbeat();

    // On Desktop, use a Web Worker timer so hidden browser tabs never get throttled to >60s.
    let worker: Worker | null = null;
    let workerUrl: string | null = null;
    let intervalId: number | null = null;

    if (!isMobileDevice && typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
      try {
        const script = `setInterval(function(){ postMessage(1); }, ${PRESENCE_HEARTBEAT_INTERVAL_MS});`;
        const blob = new Blob([script], { type: 'application/javascript' });
        workerUrl = URL.createObjectURL(blob);
        worker = new Worker(workerUrl);
        worker.onmessage = () => {
          sendHeartbeat();
        };
      } catch {
        worker = null;
      }
    }

    if (!worker) {
      intervalId = window.setInterval(sendHeartbeat, PRESENCE_HEARTBEAT_INTERVAL_MS);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      } else if (isMobileDevice) {
        markAway();
      }
    };

    const handleFocusOrShow = () => {
      sendHeartbeat();
    };

    const handlePageHide = () => {
      markAway();
    };

    window.addEventListener('focus', handleFocusOrShow);
    window.addEventListener('pageshow', handleFocusOrShow);
    window.addEventListener('online', handleFocusOrShow);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (worker) {
        worker.terminate();
      }
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
      }
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      window.removeEventListener('focus', handleFocusOrShow);
      window.removeEventListener('pageshow', handleFocusOrShow);
      window.removeEventListener('online', handleFocusOrShow);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeRoomCode, hasHeartbeatSeat, connectionStatus, profile.id, service, tabSessionId]);

  // Automatic host failover watchdog when the room host disconnects past their device timeout/grace
  useEffect(() => {
    if (!activeRoomCode || !room || !service.transferHostIfTimedOut) return;
    const now = service.getServerNow ? service.getServerNow() : Date.now();
    const mySeat = room.players?.[profile.id];
    if (!mySeat || isPlayerOffline(mySeat, now)) {
      return;
    }

    const hostPlayer = room.hostId ? room.players?.[room.hostId] : undefined;
    const hostMissingOrPermanentBot =
      !hostPlayer || (Boolean(hostPlayer.isBot) && !hostPlayer.isTemporaryBot);

    if (hostMissingOrPermanentBot) {
      void service.transferHostIfTimedOut(activeRoomCode);
      return;
    }

    if (hostPlayer.id === profile.id) return;

    const hostTimeoutMs = getHostDisconnectTimeoutMs(hostPlayer);
    const hostStaleMs = getStaleHeartbeatMs(hostPlayer);
    const hostAwaySince =
      getPlayerDeviceType(hostPlayer) === 'mobile'
        ? getMobileAwaySinceMs(hostPlayer)
        : typeof hostPlayer.disconnectedAt === 'number'
          ? hostPlayer.disconnectedAt
          : typeof hostPlayer.lastSeen === 'number'
            ? hostPlayer.lastSeen
            : null;

    if (isHostDisconnected(hostPlayer, now)) {
      const elapsed =
        hostAwaySince !== null ? Math.max(0, now - hostAwaySince) : hostTimeoutMs;
      const delayMs = Math.max(150, hostTimeoutMs - elapsed + 100);
      const timerId = window.setTimeout(() => {
        void service.transferHostIfTimedOut?.(activeRoomCode);
      }, delayMs);
      return () => window.clearTimeout(timerId);
    }

    if (typeof hostPlayer.lastSeen === 'number') {
      const msUntilStale = hostStaleMs - Math.max(0, now - hostPlayer.lastSeen);
      const timerId = window.setTimeout(() => {
        void service.transferHostIfTimedOut?.(activeRoomCode);
      }, Math.max(500, msUntilStale + 500));
      return () => window.clearTimeout(timerId);
    }
  }, [activeRoomCode, room, profile.id, service]);

  // Seat-preserving presence sync: persists offline state on stale heartbeats
  // and activates temporary bots in turn-based games (30s) so matches never hang — without deleting seats
  useEffect(() => {
    if (!activeRoomCode || !room || !service.sweepDisconnectedPlayers) return;
    if (connectionStatus !== 'connected') return;
    const now = service.getServerNow ? service.getServerNow() : Date.now();
    const mySeat = room.players?.[profile.id];
    if (!mySeat || isPlayerOffline(mySeat, now)) return;

    let earliestDelayMs: number | null = null;

    for (const player of Object.values(room.players ?? {})) {
      if (player.id === profile.id) continue;
      if (player.isBot && !player.isTemporaryBot) continue;
      if (player.isTemporaryBot) continue;

      const playerStaleMs = getStaleHeartbeatMs(player);
      const isMarkedOfflineInDb =
        player.isOnline === false &&
        player.isConnected === false &&
        player.status === 'disconnected' &&
        typeof player.disconnectedAt === 'number';

      if (isMarkedOfflineInDb) {
        if (
          room.status === 'playing' &&
          player.id !== room.hostId &&
          typeof player.disconnectedAt === 'number'
        ) {
          const remaining =
            PRESENCE_TEMP_BOT_TAKEOVER_MS - Math.max(0, now - player.disconnectedAt);
          const candidateDelay = Math.max(300, remaining + 400);
          earliestDelayMs =
            earliestDelayMs === null
              ? candidateDelay
              : Math.min(earliestDelayMs, candidateDelay);
        }
      } else if (
        player.isOnline === false ||
        player.isConnected === false ||
        player.status === 'disconnected' ||
        typeof player.disconnectedAt === 'number'
      ) {
        earliestDelayMs = earliestDelayMs === null ? 300 : Math.min(earliestDelayMs, 300);
      } else if (typeof player.lastSeen === 'number') {
        const remainingUntilStale =
          playerStaleMs - Math.max(0, now - player.lastSeen);
        const candidateDelay = Math.max(400, remainingUntilStale + 400);
        earliestDelayMs =
          earliestDelayMs === null
            ? candidateDelay
            : Math.min(earliestDelayMs, candidateDelay);
      }
    }

    if (earliestDelayMs === null) return;

    const timerId = window.setTimeout(() => {
      void service.sweepDisconnectedPlayers?.(activeRoomCode, profile.id);
    }, earliestDelayMs);

    return () => window.clearTimeout(timerId);
  }, [activeRoomCode, room, connectionStatus, profile.id, service]);

  // Surface a clear in-room notification whenever host authority transfers to another player
  useEffect(() => {
    const evt = room?.hostTransferEvent;
    if (!evt || !evt.id) return;
    if (lastSeenHostTransferIdRef.current === evt.id) return;
    lastSeenHostTransferIdRef.current = evt.id;

    // Only announce fresh transfer events (avoid re-showing stale historical transfers on late joins)
    if (Date.now() - evt.timestamp > 25_000) return;

    const message =
      evt.newHostId === profile.id
        ? evt.reason === 'manual'
          ? `قام ${evt.previousHostName} بنقل صلاحية صاحب الغرفة (الهوست) إليك.`
          : evt.reason === 'timeout'
            ? `أصبحت الآن صاحب الغرفة (الهوست) بعد انقطاع اتصال ${evt.previousHostName}.`
            : `أصبحت الآن صاحب الغرفة (الهوست) بعد مغادرة ${evt.previousHostName}.`
        : evt.reason === 'manual'
          ? `تم نقل صلاحية الهوست يدوياً من ${evt.previousHostName} إلى ${evt.newHostName}.`
          : evt.reason === 'timeout'
            ? `تم نقل صلاحية الهوست تلقائياً إلى ${evt.newHostName} بعد انقطاع اتصال ${evt.previousHostName}.`
            : `تم نقل صلاحية الهوست إلى ${evt.newHostName} بعد مغادرة ${evt.previousHostName}.`;

    sound.reveal();
    setRoomNotice({ message, tone: 'host' });
  }, [room?.hostTransferEvent, profile.id]);

  // Auto-dismiss transient host transfer notices after 8 seconds
  useEffect(() => {
    if (!roomNotice || roomNotice.tone !== 'host') return;
    const timer = window.setTimeout(() => {
      setRoomNotice((prev) => (prev === roomNotice ? null : prev));
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [roomNotice]);

  const setPlayerName = useCallback((name: string) => {
    setError(null);
    setProfile((prev) => ({ ...prev, name: name.slice(0, 18) }));
  }, []);

  const setAvatarId = useCallback((avatarId: string) => {
    sound.click();
    setProfile((prev) => ({ ...prev, avatarId }));
  }, []);

  const dismissRoomNotice = useCallback(() => {
    setRoomNotice(null);
  }, []);

  const buildPlayer = useCallback((): Player => {
    const trimmed = profile.name.trim();
    if (trimmed.length < 2) {
      throw new Error('اكتب اسمك الأول (حرفين على الأقل) قبل ما تدخل الغرفة.');
    }
    return {
      id: profile.id,
      name: trimmed,
      avatarId: profile.avatarId,
      joinedAt: Date.now(),
      deviceId,
      sessionId: tabSessionId,
      deviceType: detectClientDeviceType(),
    };
  }, [deviceId, profile, tabSessionId]);

  const createRoom = useCallback(async () => {
    setError(null);
    setRoomNotice(null);
    setIsBusy(true);
    intentionallyLeavingRef.current = false;
    try {
      const player = buildPlayer();
      const created = await service.createRoom(player);
      sound.join();
      saveRoomSession(created.code, {
        playerId: player.id,
        playerName: player.name,
        avatarId: player.avatarId,
      });
      seenOwnSessionRef.current = true;
      claimedRoomSessionRef.current = created.code;
      setRoom(created);
      setActiveRoomCode(created.code);
      persistTabActiveRoomCode(created.code);
      setInviteCode('');
      syncRoomParamInUrl(created.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الغرفة، حاول مرة أخرى.');
    } finally {
      setIsBusy(false);
    }
  }, [buildPlayer, service]);

  const joinRoom = useCallback(
    async (rawCode: string) => {
      setError(null);
      setRoomNotice(null);
      setIsBusy(true);
      intentionallyLeavingRef.current = false;
      try {
        const player = buildPlayer();
        const joined = await service.joinRoom(rawCode, player);

        // If the device reclaimed an existing seat (by deviceId or matching name), adopt that seat ID
        let resolvedId = player.id;
        let resolvedName = player.name;
        let resolvedAvatarId = joined.players?.[player.id]?.avatarId ?? player.avatarId;
        if (!joined.players?.[player.id]) {
          const allPlayers = Object.values(joined.players);
          const targetNorm = normalizePlayerName(player.name);
          const reclaimedByDevice = allPlayers.find(
            (p) =>
              (!p.isBot || p.isTemporaryBot) &&
              p.deviceId === deviceId &&
              normalizePlayerName(p.originalName ?? p.name) === targetNorm,
          );
          const reclaimedByName = allPlayers.find(
            (p) =>
              (!p.isBot || p.isTemporaryBot) &&
              normalizePlayerName(p.originalName ?? p.name) === targetNorm,
          );
          const reclaimed = reclaimedByDevice ?? reclaimedByName;
          if (reclaimed) {
            resolvedId = reclaimed.id;
            resolvedName = reclaimed.name;
            resolvedAvatarId = reclaimed.avatarId;
            try {
              sessionStorage.setItem(TAB_PLAYER_ID_KEY, resolvedId);
              sessionStorage.setItem(TAB_PLAYER_NAME_KEY, resolvedName);
              sessionStorage.setItem(TAB_PLAYER_AVATAR_KEY, resolvedAvatarId);
            } catch {
              // Ignore storage errors
            }
            setProfile({
              id: resolvedId,
              name: resolvedName,
              avatarId: resolvedAvatarId,
            });
          }
        } else {
          resolvedName = joined.players[player.id]?.name ?? player.name;
        }

        saveRoomSession(joined.code, {
          playerId: resolvedId,
          playerName: resolvedName,
          avatarId: resolvedAvatarId,
        });

        sound.join();
        seenOwnSessionRef.current = true;
        claimedRoomSessionRef.current = joined.code;
        setRoom(joined);
        setActiveRoomCode(joined.code);
        persistTabActiveRoomCode(joined.code);
        setInviteCode('');
        syncRoomParamInUrl(joined.code);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر الانضمام للغرفة، تأكد من الكود.');
      } finally {
        setIsBusy(false);
      }
    },
    [buildPlayer, deviceId, service],
  );

  const leaveRoom = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    intentionallyLeavingRef.current = true;
    seenOwnSessionRef.current = false;
    claimedRoomSessionRef.current = null;
    const codeToLeave = activeRoomCode;
    const leavingPlayerId = profile.id;
    clearSavedRoomSession(codeToLeave);
    persistTabActiveRoomCode(null);
    syncRoomParamInUrl(null);
    const freshTabPlayerId = generatePlayerId();
    try {
      sessionStorage.setItem(TAB_PLAYER_ID_KEY, freshTabPlayerId);
    } catch {
      // Ignore storage errors
    }
    setProfile((prev) => ({ ...prev, id: freshTabPlayerId }));
    setActiveRoomCode(null);
    setRoom(null);
    setError(null);
    setRoomNotice(null);
    setInviteCode('');
    try {
      await service.leaveRoom(codeToLeave, leavingPlayerId);
    } catch {
      // Ignore cleanup errors
    } finally {
      intentionallyLeavingRef.current = false;
    }
  }, [activeRoomCode, profile.id, service]);

  const selectGame = useCallback(
    async (gameId: GameId) => {
      if (!activeRoomCode) return;
      setError(null);
      sound.click();
      await service.selectGame(activeRoomCode, profile.id, gameId);
    },
    [activeRoomCode, profile.id, service],
  );

  const updateBaraSettings = useCallback(
    async (settings: BaraSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateBaraSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const updateMeenSettings = useCallback(
    async (settings: MeenSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateMeenSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const updateDrawSettings = useCallback(
    async (settings: DrawSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateDrawSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const updateTelephoneSettings = useCallback(
    async (settings: TelephoneSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateTelephoneSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const startGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.startGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء اللعبة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Bara El Salfa ----------

  const startNextBaraRound = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.startNextBaraRound(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء الجولة الجديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  const markBaraReady = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.markBaraReady(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const beginBaraDiscussion = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.beginBaraDiscussion(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const beginBaraVoting = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    sound.click();
    try {
      await service.beginBaraVoting(activeRoomCode, profile.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الانتقال إلى مرحلة التصويت.');
    }
  }, [activeRoomCode, profile.id, service]);

  const castBaraVote = useCallback(
    async (targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.castBaraVote(activeRoomCode, profile.id, targetPlayerId);
    },
    [activeRoomCode, profile.id, service],
  );

  const finalizeBaraVoting = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.finalizeBaraVoting(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const submitBaraOutsiderGuess = useCallback(
    async (word: string) => {
      if (!activeRoomCode) return;
      sound.victory();
      await service.submitBaraOutsiderGuess(activeRoomCode, profile.id, word);
    },
    [activeRoomCode, profile.id, service],
  );

  const simulateDemoBaraVotes = useCallback(async () => {
    if (!activeRoomCode || !service.simulateDemoBaraVotes) return;
    sound.vote();
    await service.simulateDemoBaraVotes(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  // ---------- Meen Feena ----------

  const castMeenVote = useCallback(
    async (targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.castMeenVote(activeRoomCode, profile.id, targetPlayerId);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealMeenRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealMeenRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextMeenRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextMeenRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const skipMeenRound = useCallback(async () => {
    if (!activeRoomCode || !service.skipMeenRound) return;
    setError(null);
    try {
      await service.skipMeenRound(activeRoomCode, profile.id);
      sound.click();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تخطي السؤال.');
    }
  }, [activeRoomCode, profile.id, service]);

  const restartMeenGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartMeenGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إعادة بدء اللعبة.');
    }
  }, [activeRoomCode, profile.id, service]);

  const simulateDemoMeenVotes = useCallback(async () => {
    if (!activeRoomCode || !service.simulateDemoMeenVotes) return;
    sound.vote();
    await service.simulateDemoMeenVotes(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  // ---------- Codenames ----------

  const assignCodenamesPlayer = useCallback(
    async (
      targetPlayerId: string,
      team: CodenamesTeam | null,
      role: CodenamesRole | 'spectator',
    ) => {
      if (!activeRoomCode) return;
      setError(null);
      try {
        sound.click();
        await service.assignCodenamesPlayer(
          activeRoomCode,
          profile.id,
          targetPlayerId,
          team,
          role,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تغيير الدور حالياً.');
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const updateCodenamesSettings = useCallback(
    async (settings: Partial<CodenamesSettings>) => {
      if (!activeRoomCode || !service.updateCodenamesSettings) return;
      setError(null);
      sound.click();
      await service.updateCodenamesSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const shuffleCodenamesTeams = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.shuffleCodenamesTeams(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const resetCodenamesTeams = useCallback(async () => {
    if (!activeRoomCode || !service.resetCodenamesTeams) return;
    sound.click();
    await service.resetCodenamesTeams(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const resetCodenamesTable = useCallback(async () => {
    if (!activeRoomCode || !service.resetCodenamesTable) return;
    sound.click();
    await service.resetCodenamesTable(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const launchCodenamesBoard = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.launchCodenamesBoard(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء لوحة كود نيمز.');
    }
  }, [activeRoomCode, profile.id, service]);

  const submitCodenamesClue = useCallback(
    async (word: string, count: number) => {
      if (!activeRoomCode) return;
      setError(null);
      try {
        await service.submitCodenamesClue(activeRoomCode, profile.id, word, count);
        sound.reveal();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إرسال التلميح.');
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const guessCodenamesCard = useCallback(
    async (cardIndex: number) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.guessCodenamesCard(activeRoomCode, profile.id, cardIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const endCodenamesTurn = useCallback(
    async (timedOut = false) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.endCodenamesTurn(activeRoomCode, profile.id, timedOut);
    },
    [activeRoomCode, profile.id, service],
  );

  const openCodenamesTeamSetup = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.openCodenamesTeamSetup(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  // ---------- Draw & Guess ----------

  const chooseDrawWord = useCallback(
    async (word: string) => {
      if (!activeRoomCode) return;
      sound.startGame();
      await service.chooseDrawWord(activeRoomCode, profile.id, word);
    },
    [activeRoomCode, profile.id, service],
  );

  const syncDrawStrokes = useCallback(
    async (strokes: DrawStroke[]) => {
      if (!activeRoomCode) return;
      await service.syncDrawStrokes(activeRoomCode, profile.id, strokes);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitDrawGuess = useCallback(
    async (text: string) => {
      if (!activeRoomCode) return 'ignored' as const;
      const outcome = await service.submitDrawGuess(activeRoomCode, profile.id, text);
      if (outcome === 'correct') {
        sound.victory();
      } else if (outcome === 'close') {
        sound.reveal();
      } else if (outcome === 'guess') {
        sound.click();
      }
      return outcome;
    },
    [activeRoomCode, profile.id, service],
  );

  const endDrawTurn = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.endDrawTurn(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextDrawTurn = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextDrawTurn(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartDrawGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartDrawGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إعادة بدء اللعبة.');
    }
  }, [activeRoomCode, profile.id, service]);

  const simulateDemoDrawAction = useCallback(async () => {
    if (!activeRoomCode || !service.simulateDemoDrawAction) return;
    sound.vote();
    await service.simulateDemoDrawAction(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  // ---------- Telephone (تليفون قديم) ----------

  const submitTelephoneText = useCallback(
    async (text: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitTelephoneText(activeRoomCode, profile.id, text);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitTelephoneDrawing = useCallback(
    async (strokes: DrawStroke[]) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitTelephoneDrawing(activeRoomCode, profile.id, strokes);
    },
    [activeRoomCode, profile.id, service],
  );

  const advanceTelephoneStep = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.advanceTelephoneStep(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const setTelephoneGalleryChain = useCallback(
    async (chainIndex: number) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.setTelephoneGalleryChain(activeRoomCode, profile.id, chainIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const voteTelephoneAward = useCallback(
    async (awardType: 'funny' | 'drawing', targetKey: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.voteTelephoneAward(activeRoomCode, profile.id, awardType, targetKey);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealTelephoneAwards = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.victory();
    await service.revealTelephoneAwards(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const startNextTelephoneRound = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.startNextTelephoneRound(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء الجولة الجديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  const simulateDemoTelephoneStep = useCallback(async () => {
    if (!activeRoomCode || !service.simulateDemoTelephoneStep) return;
    sound.vote();
    await service.simulateDemoTelephoneStep(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  // ---------- Would You Rather (لو خُيّرت) Actions ----------

  const updateWyrSettings = useCallback(
    async (settings: WyrSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateWyrSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const addCustomWyrQuestion = useCallback(
    async (optionA: string, optionB: string): Promise<boolean> => {
      if (!activeRoomCode) return false;
      setError(null);
      try {
        sound.click();
        await service.addCustomWyrQuestion(activeRoomCode, profile.id, optionA, optionB);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إضافة السؤال المخصص.');
        return false;
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const castWyrVote = useCallback(
    async (choice: WyrChoice) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.castWyrVote(activeRoomCode, profile.id, choice);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealWyrRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealWyrRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextWyrRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.nextWyrRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartWyrGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartWyrGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Letter Challenge (تحدي الحروف) Actions ----------

  const updateLetterSettings = useCallback(
    async (settings: LetterSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateLetterSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitLetterAnswers = useCallback(
    async (answers: Record<string, string>, lockFinal: boolean) => {
      if (!activeRoomCode) return;
      if (lockFinal) {
        sound.vote();
      }
      await service.submitLetterAnswers(activeRoomCode, profile.id, answers, lockFinal);
    },
    [activeRoomCode, profile.id, service],
  );

  const endLetterWriting = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.endLetterWriting(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const stopLetterBus = useCallback(
    async (answers: Record<string, string>) => {
      if (!activeRoomCode) return;
      sound.roundEnd();
      await service.stopLetterBus(activeRoomCode, profile.id, answers);
    },
    [activeRoomCode, profile.id, service],
  );

  const setLetterReviewCategory = useCallback(
    async (categoryIndex: number) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.setLetterReviewCategory(activeRoomCode, profile.id, categoryIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const toggleLetterAnswerRejection = useCallback(
    async (categoryId: string, targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.toggleLetterAnswerRejection(
        activeRoomCode,
        profile.id,
        categoryId,
        targetPlayerId,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const toggleLetterAnswerDuplicate = useCallback(
    async (categoryId: string, targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.toggleLetterAnswerDuplicate(
        activeRoomCode,
        profile.id,
        categoryId,
        targetPlayerId,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const toggleLetterAnswerObjection = useCallback(
    async (categoryId: string, targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.toggleLetterAnswerObjection(
        activeRoomCode,
        profile.id,
        categoryId,
        targetPlayerId,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const finishLetterReview = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.victory();
    await service.finishLetterReview(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextLetterRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextLetterRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartLetterGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartLetterGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Snakes & Ladders (السلم والثعبان) Actions ----------

  const updateSnakesSettings = useCallback(
    async (settings: SnakesLaddersSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateSnakesSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const rollSnakesDice = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.vote();
    await service.rollSnakesDice(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartSnakesGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartSnakesGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Bank Al-Haz (بنك الحظ) Actions ----------

  const updateBankSettings = useCallback(
    async (settings: BankSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateBankSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const rollBankDice = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.vote();
    await service.rollBankDice(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const payBankJailBail = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.payBankJailBail(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const buyBankProperty = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.buyBankProperty(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const buildBankProperty = useCallback(
    async (tileIndex: number) => {
      if (!activeRoomCode) return;
      sound.victory();
      await service.buildBankProperty(activeRoomCode, profile.id, tileIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const sellBankBuilding = useCallback(
    async (tileIndex: number) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.sellBankBuilding(activeRoomCode, profile.id, tileIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const toggleBankMortgage = useCallback(
    async (tileIndex: number) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.toggleBankMortgage(activeRoomCode, profile.id, tileIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const proposeBankTrade = useCallback(
    async (offer: {
      toPlayerId: string;
      offerCash: number;
      requestCash: number;
      offerPropertyIndices: number[];
      requestPropertyIndices: number[];
    }) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.proposeBankTrade(activeRoomCode, profile.id, offer);
    },
    [activeRoomCode, profile.id, service],
  );

  const respondBankTrade = useCallback(
    async (accept: boolean) => {
      if (!activeRoomCode) return;
      if (accept) sound.reveal();
      else sound.click();
      await service.respondBankTrade(activeRoomCode, profile.id, accept);
    },
    [activeRoomCode, profile.id, service],
  );

  const cancelBankTrade = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.cancelBankTrade(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const endBankTurn = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.endBankTurn(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const declareBankBankruptcy = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.declareBankBankruptcy(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartBankGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartBankGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Ludo (لودو) Actions ----------

  const rollLudoDice = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.vote();
    await service.rollLudoDice(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const moveLudoPiece = useCallback(
    async (pieceIndex: number) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.moveLudoPiece(activeRoomCode, profile.id, pieceIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const restartLudoGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartLudoGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Domino (دومينو) Actions ----------

  const updateDominoSettings = useCallback(
    async (settings: DominoSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateDominoSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const playDominoTile = useCallback(
    async (tileId: string, side: DominoSide) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.playDominoTile(activeRoomCode, profile.id, tileId, side);
    },
    [activeRoomCode, profile.id, service],
  );

  const drawDominoTile = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.vote();
    await service.drawDominoTile(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const passDominoTurn = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.passDominoTurn(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const startNextDominoRound = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.startNextDominoRound(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء الجولة الجديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  const restartDominoGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartDominoGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء مباراة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Shayeb (الشايب) Actions ----------

  const drawShayebCard = useCallback(
    async (cardIndex: number) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.drawShayebCard(activeRoomCode, profile.id, cardIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const dropShayebPair = useCallback(
    async (cardIds: [string, string]) => {
      if (!activeRoomCode) return;
      sound.correct();
      await service.dropShayebPair(activeRoomCode, profile.id, cardIds);
    },
    [activeRoomCode, profile.id, service],
  );

  const restartShayebGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartShayebGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Spades (سبيدس) Actions ----------

  const updateSpadesSettings = useCallback(
    async (settings: SpadesSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateSpadesSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitSpadesBid = useCallback(
    async (bid: number) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitSpadesBid(activeRoomCode, profile.id, bid);
    },
    [activeRoomCode, profile.id, service],
  );

  const playSpadesCard = useCallback(
    async (cardId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.playSpadesCard(activeRoomCode, profile.id, cardId);
    },
    [activeRoomCode, profile.id, service],
  );

  const startNextSpadesRound = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.startNextSpadesRound(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء الجولة الجديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  const restartSpadesGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartSpadesGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء مباراة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Ikhdaahom (اخدعهم) Actions ----------

  const updateIkhdaahomSettings = useCallback(
    async (settings: IkhdaahomSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateIkhdaahomSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitIkhdaahomBluff = useCallback(
    async (bluffText: string) => {
      if (!activeRoomCode) return;
      await service.submitIkhdaahomBluff(activeRoomCode, profile.id, bluffText);
      sound.vote();
    },
    [activeRoomCode, profile.id, service],
  );

  const advanceIkhdaahomToVoting = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.advanceIkhdaahomToVoting(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const castIkhdaahomVote = useCallback(
    async (optionId: string) => {
      if (!activeRoomCode) return;
      await service.castIkhdaahomVote(activeRoomCode, profile.id, optionId);
      sound.vote();
    },
    [activeRoomCode, profile.id, service],
  );

  const revealIkhdaahomRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealIkhdaahomRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextIkhdaahomRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextIkhdaahomRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartIkhdaahomGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartIkhdaahomGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Mafia (مافيا) Actions ----------

  const updateMafiaSettings = useCallback(
    async (settings: MafiaSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateMafiaSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitMafiaNightAction = useCallback(
    async (targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitMafiaNightAction(activeRoomCode, profile.id, targetPlayerId);
    },
    [activeRoomCode, profile.id, service],
  );

  const resolveMafiaNight = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.resolveMafiaNight(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const castMafiaDayVote = useCallback(
    async (targetOrSkip: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.castMafiaDayVote(activeRoomCode, profile.id, targetOrSkip);
    },
    [activeRoomCode, profile.id, service],
  );

  const resolveMafiaDay = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.resolveMafiaDay(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const advanceMafiaToNextNight = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.advanceMafiaToNextNight(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartMafiaGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartMafiaGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Meen El-Aqrab (مين الأقرب) Actions ----------

  const updateMeenElaqrabSettings = useCallback(
    async (settings: MeenElaqrabSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateMeenElaqrabSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitMeenElaqrabGuess = useCallback(
    async (guess: number) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitMeenElaqrabGuess(activeRoomCode, profile.id, guess);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealMeenElaqrabRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealMeenElaqrabRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextMeenElaqrabRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextMeenElaqrabRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartMeenElaqrabGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartMeenElaqrabGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Who Am I (من أنا؟) Actions ----------

  const updateWhoAmISettings = useCallback(
    async (settings: WhoAmISettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateWhoAmISettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealWhoAmIHint = useCallback(
    async (forceManual = false) => {
      if (!activeRoomCode) return;
      if (forceManual) sound.click();
      await service.revealWhoAmIHint(activeRoomCode, profile.id, forceManual);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitWhoAmIGuess = useCallback(
    async (guessText: string): Promise<'correct' | 'close' | 'wrong' | 'ignored'> => {
      if (!activeRoomCode) return 'ignored';
      const outcome = await service.submitWhoAmIGuess(
        activeRoomCode,
        profile.id,
        guessText,
      );
      if (outcome === 'correct') {
        sound.reveal();
      } else if (outcome === 'close' || outcome === 'wrong') {
        sound.click();
      }
      return outcome;
    },
    [activeRoomCode, profile.id, service],
  );

  const sendWhoAmIChatMessage = useCallback(
    async (text: string): Promise<'sent' | 'blocked-spoiler' | 'ignored'> => {
      if (!activeRoomCode) return 'ignored';
      const outcome = await service.sendWhoAmIChatMessage(
        activeRoomCode,
        profile.id,
        text,
      );
      if (outcome === 'sent') {
        sound.click();
      }
      return outcome;
    },
    [activeRoomCode, profile.id, service],
  );

  const askWhoAmIQuestion = useCallback(
    async (questionText: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.askWhoAmIQuestion(activeRoomCode, profile.id, questionText);
    },
    [activeRoomCode, profile.id, service],
  );

  const answerWhoAmIQuestion = useCallback(
    async (questionId: string, answer: WhoAmIAnswerValue) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.answerWhoAmIQuestion(
        activeRoomCode,
        profile.id,
        questionId,
        answer,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const endWhoAmITurn = useCallback(async () => {
    if (!activeRoomCode) return;
    await service.endWhoAmITurn(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextWhoAmITurn = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextWhoAmITurn(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartWhoAmIGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartWhoAmIGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Mazad (مزاد) Actions ----------

  const updateMazadSettings = useCallback(
    async (settings: MazadSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateMazadSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const placeMazadBid = useCallback(
    async (amount: number) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.placeMazadBid(activeRoomCode, profile.id, amount);
    },
    [activeRoomCode, profile.id, service],
  );

  const passMazadBid = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.click();
    await service.passMazadBid(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const lockMazadBidding = useCallback(async () => {
    if (!activeRoomCode) return;
    await service.lockMazadBidding(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const submitMazadAnswer = useCallback(
    async (
      answerText: string,
    ): Promise<'accepted' | 'duplicate' | 'invalid' | 'ignored'> => {
      if (!activeRoomCode) return 'ignored';
      const outcome = await service.submitMazadAnswer(
        activeRoomCode,
        profile.id,
        answerText,
      );
      if (outcome === 'accepted') {
        sound.vote();
      } else if (outcome === 'duplicate' || outcome === 'invalid') {
        sound.click();
      }
      return outcome;
    },
    [activeRoomCode, profile.id, service],
  );

  const finishMazadProving = useCallback(async () => {
    if (!activeRoomCode) return;
    await service.finishMazadProving(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const toggleMazadAnswerRejection = useCallback(
    async (answerId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.toggleMazadAnswerRejection(activeRoomCode, profile.id, answerId);
    },
    [activeRoomCode, profile.id, service],
  );

  const finalizeMazadReview = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.finalizeMazadReview(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextMazadRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextMazadRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartMazadGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartMazadGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Trivia (معلومات عامة) Actions ----------

  const updateTriviaSettings = useCallback(
    async (settings: TriviaSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateTriviaSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitTriviaAnswer = useCallback(
    async (optionIndex: number) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitTriviaAnswer(activeRoomCode, profile.id, optionIndex);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealTriviaRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealTriviaRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextTriviaRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextTriviaRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartTriviaGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartTriviaGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Buzzer (الجرس) Actions ----------

  const updateBuzzerSettings = useCallback(
    async (settings: BuzzerSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateBuzzerSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const pressBuzzer = useCallback(async (): Promise<boolean> => {
    if (!activeRoomCode) return false;
    const claimed = await service.pressBuzzer(activeRoomCode, profile.id);
    if (claimed) {
      sound.reveal();
    }
    return claimed;
  }, [activeRoomCode, profile.id, service]);

  const submitBuzzerAnswer = useCallback(
    async (payload: number | { optionIndex?: number | null; text?: string }) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitBuzzerAnswer(activeRoomCode, profile.id, payload);
    },
    [activeRoomCode, profile.id, service],
  );

  const resolveBuzzerTimeout = useCallback(async () => {
    if (!activeRoomCode) return;
    await service.resolveBuzzerTimeout(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const reviewBuzzerAttempt = useCallback(
    async (attemptId: string, decision: 'accept' | 'reject') => {
      if (!activeRoomCode) return;
      sound.click();
      await service.reviewBuzzerAttempt(activeRoomCode, profile.id, attemptId, decision);
    },
    [activeRoomCode, profile.id, service],
  );

  const nextBuzzerRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextBuzzerRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartBuzzerGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartBuzzerGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Flags (أعلام) Actions ----------

  const updateFlagsSettings = useCallback(
    async (settings: FlagsSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateFlagsSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitFlagsAnswer = useCallback(
    async (payload: { optionIndex?: number | null; text?: string }) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitFlagsAnswer(activeRoomCode, profile.id, payload);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealFlagsRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealFlagsRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const adjustFlagsPlayerScore = useCallback(
    async (
      targetPlayerId: string,
      action: 'toggle-correct' | 'add-10' | 'sub-10',
    ) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.adjustFlagsPlayerScore(
        activeRoomCode,
        profile.id,
        targetPlayerId,
        action,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const nextFlagsRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextFlagsRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartFlagsGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartFlagsGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Proverbs (أكمل المثل) Actions ----------

  const updateProverbsSettings = useCallback(
    async (settings: ProverbsSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateProverbsSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitProverbsAnswer = useCallback(
    async (payload: { optionIndex?: number | null; text?: string }) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitProverbsAnswer(activeRoomCode, profile.id, payload);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealProverbsRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealProverbsRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const adjustProverbsPlayerScore = useCallback(
    async (
      targetPlayerId: string,
      action: 'toggle-correct' | 'add-10' | 'sub-10',
    ) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.adjustProverbsPlayerScore(
        activeRoomCode,
        profile.id,
        targetPlayerId,
        action,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const nextProverbsRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextProverbsRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartProverbsGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartProverbsGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Royal Rumble (الرويال رامبل) ----------

  const updateRoyalRumbleSettings = useCallback(
    async (settings: RoyalRumbleSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateRoyalRumbleSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const submitRoyalRumbleAnswer = useCallback(
    async (text: string) => {
      if (!activeRoomCode) return;
      sound.vote();
      await service.submitRoyalRumbleAnswer(activeRoomCode, profile.id, text);
    },
    [activeRoomCode, profile.id, service],
  );

  const revealRoyalRumbleRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.revealRoyalRumbleRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const judgeRoyalRumbleRound = useCallback(
    async (action: RoyalRumbleJudgeAction) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.judgeRoyalRumbleRound(activeRoomCode, profile.id, action);
    },
    [activeRoomCode, profile.id, service],
  );

  const nextRoyalRumbleRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextRoyalRumbleRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartRoyalRumbleGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartRoyalRumbleGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Word Rush (لعبة الكلمات) ----------

  const updateWordRushSettings = useCallback(
    async (settings: WordRushSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateWordRushSettings(activeRoomCode, profile.id, settings);
    },
    [activeRoomCode, profile.id, service],
  );

  const startWordRushLetterRound = useCallback(
    async (letter: string, durationSec?: number) => {
      if (!activeRoomCode) return;
      sound.startGame();
      await service.startWordRushLetterRound(
        activeRoomCode,
        profile.id,
        letter,
        durationSec,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const addWordRushWord = useCallback(
    async (text: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.addWordRushWord(activeRoomCode, profile.id, text);
    },
    [activeRoomCode, profile.id, service],
  );

  const removeWordRushWord = useCallback(
    async (wordId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.removeWordRushWord(activeRoomCode, profile.id, wordId);
    },
    [activeRoomCode, profile.id, service],
  );

  const endWordRushWriting = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.reveal();
    await service.endWordRushWriting(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const toggleWordRushWordApproval = useCallback(
    async (targetPlayerId: string, wordId: string, approved?: boolean) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.toggleWordRushWordApproval(
        activeRoomCode,
        profile.id,
        targetPlayerId,
        wordId,
        approved,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const bulkSetWordRushPlayerWords = useCallback(
    async (targetPlayerId: string, mode: 'approve-all' | 'reject-flagged') => {
      if (!activeRoomCode) return;
      sound.click();
      await service.bulkSetWordRushPlayerWords(
        activeRoomCode,
        profile.id,
        targetPlayerId,
        mode,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const finalizeWordRushRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.correct();
    await service.finalizeWordRushRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const nextWordRushRound = useCallback(
    async (options?: { nextDurationSec?: number; nextLetter?: string }) => {
      if (!activeRoomCode) return;
      sound.startGame();
      await service.nextWordRushRound(activeRoomCode, profile.id, options);
    },
    [activeRoomCode, profile.id, service],
  );

  const restartWordRushGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartWordRushGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Reversed Words (الكلمات المعكوسة) ----------

  const updateReversedWordsSettings = useCallback(
    async (settings: ReversedWordsSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateReversedWordsSettings(
        activeRoomCode,
        profile.id,
        settings,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const submitReversedWordsGuess = useCallback(
    async (text: string): Promise<'won' | 'wrong' | 'locked' | 'ignored'> => {
      if (!activeRoomCode) return 'ignored';
      const outcome = await service.submitReversedWordsGuess(
        activeRoomCode,
        profile.id,
        text,
      );
      if (outcome === 'won') {
        sound.correct();
      } else if (outcome === 'wrong') {
        sound.wrong();
      }
      return outcome;
    },
    [activeRoomCode, profile.id, service],
  );

  const revealReversedWordsRound = useCallback(
    async (timedOut = true) => {
      if (!activeRoomCode) return;
      sound.reveal();
      await service.revealReversedWordsRound(
        activeRoomCode,
        profile.id,
        timedOut,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const nextReversedWordsRound = useCallback(async () => {
    if (!activeRoomCode) return;
    sound.startGame();
    await service.nextReversedWordsRound(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartReversedWordsGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartReversedWordsGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء جولة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Billiards (بلياردو) ----------

  const updateBilliardsSettings = useCallback(
    async (settings: BilliardsSettings) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.updateBilliardsSettings(
        activeRoomCode,
        profile.id,
        settings,
      );
    },
    [activeRoomCode, profile.id, service],
  );

  const setBilliardsPlayerTeam = useCallback(
    async (targetPlayerId: string, team: BilliardsTeamId | null) => {
      if (!activeRoomCode) return;
      setError(null);
      try {
        sound.click();
        await service.setBilliardsPlayerTeam(
          activeRoomCode,
          profile.id,
          targetPlayerId,
          team,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تغيير الفريق.');
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const placeBilliardsCueBall = useCallback(
    async (x: number, y: number) => {
      if (!activeRoomCode) return;
      await service.placeBilliardsCueBall(activeRoomCode, profile.id, x, y);
    },
    [activeRoomCode, profile.id, service],
  );

  const syncBilliardsAim = useCallback(
    async (
      aim: {
        angle: number;
        pullPower: number;
        cueX?: number;
        cueY?: number;
      } | null,
    ) => {
      if (!activeRoomCode) return;
      await service.syncBilliardsAim(activeRoomCode, profile.id, aim);
    },
    [activeRoomCode, profile.id, service],
  );

  const takeBilliardsShot = useCallback(
    async (payload: {
      angle: number;
      power: number;
      cueStartX: number;
      cueStartY: number;
      spinX?: number;
      spinY?: number;
    }) => {
      if (!activeRoomCode) return;
      await service.takeBilliardsShot(activeRoomCode, profile.id, payload);
    },
    [activeRoomCode, profile.id, service],
  );

  const commitBilliardsShot = useCallback(
    async (shotId: string) => {
      if (!activeRoomCode) return;
      await service.commitBilliardsShot(activeRoomCode, profile.id, shotId);
    },
    [activeRoomCode, profile.id, service],
  );

  const passBilliardsTurnTimeout = useCallback(async () => {
    if (!activeRoomCode) return;
    await service.passBilliardsTurnTimeout(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const finishBilliardsSpeedTimer = useCallback(async () => {
    if (!activeRoomCode) return;
    await service.finishBilliardsSpeedTimer(activeRoomCode, profile.id);
  }, [activeRoomCode, profile.id, service]);

  const restartBilliardsGame = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    try {
      await service.restartBilliardsGame(activeRoomCode, profile.id);
      sound.startGame();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء مباراة جديدة.');
    }
  }, [activeRoomCode, profile.id, service]);

  // ---------- Lobby & Moderation ----------

  const returnToLobby = useCallback(async () => {
    if (!activeRoomCode) return;
    setError(null);
    sound.click();
    try {
      await service.returnToLobby(activeRoomCode, profile.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر العودة إلى اللوبي.');
    }
  }, [activeRoomCode, profile.id, service]);

  const kickPlayer = useCallback(
    async (targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.kickPlayer(activeRoomCode, profile.id, targetPlayerId);
    },
    [activeRoomCode, profile.id, service],
  );

  const banPlayer = useCallback(
    async (targetPlayerId: string) => {
      if (!activeRoomCode) return;
      sound.click();
      await service.banPlayer(activeRoomCode, profile.id, targetPlayerId);
    },
    [activeRoomCode, profile.id, service],
  );

  const transferHost = useCallback(
    async (targetPlayerId: string) => {
      if (!activeRoomCode || !service.transferHost) return;
      setError(null);
      try {
        sound.click();
        await service.transferHost(activeRoomCode, profile.id, targetPlayerId);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر نقل صلاحية الهوست.');
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const sendChatMessage = useCallback(
    async (text: string) => {
      if (!activeRoomCode || !service.sendChatMessage) return;
      const clean = text.trim();
      if (!clean) return;
      try {
        await service.sendChatMessage(activeRoomCode, profile.id, clean);
      } catch {
        // Ignore transient chat write errors
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const updatePlayerAvatar = useCallback(
    async (avatarId: string) => {
      if (!activeRoomCode || !service.updatePlayerAvatar) return;
      setError(null);
      try {
        await service.updatePlayerAvatar(activeRoomCode, profile.id, avatarId);
        sound.click();
        setProfile((prev) => ({ ...prev, avatarId }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تغيير الشخصية.');
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const updatePlayerName = useCallback(
    async (nextName: string): Promise<boolean> => {
      if (!activeRoomCode || !service.updatePlayerName) return false;
      setError(null);
      try {
        const clean = nextName.trim().slice(0, 24);
        await service.updatePlayerName(activeRoomCode, profile.id, clean);
        sound.click();
        setProfile((prev) => ({ ...prev, name: clean }));
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تحديث الاسم.');
        return false;
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const updateTimerEnabled = useCallback(
    async (enabled: boolean) => {
      if (!activeRoomCode || !service.updateTimerEnabled) return;
      setError(null);
      sound.click();
      await service.updateTimerEnabled(activeRoomCode, profile.id, enabled);
    },
    [activeRoomCode, profile.id, service],
  );

  const resetScores = useCallback(async () => {
    if (!activeRoomCode || !service.resetScores) return;
    setError(null);
    try {
      await service.resetScores(activeRoomCode, profile.id);
      sound.click();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تصفير النقاط.');
    }
  }, [activeRoomCode, profile.id, service]);

  const addBotPlayer = useCallback(
    async (difficulty: BotDifficulty) => {
      if (!activeRoomCode) return;
      setError(null);
      try {
        sound.click();
        await service.addBotPlayer(activeRoomCode, profile.id, difficulty);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إضافة البوت إلى الغرفة.');
      }
    },
    [activeRoomCode, profile.id, service],
  );

  const addDemoPlayer = useCallback(async () => {
    if (!activeRoomCode || !service.addDemoPlayer) return;
    setError(null);
    await service.addDemoPlayer(activeRoomCode);
  }, [activeRoomCode, service]);

  const playersList = useMemo(() => {
    if (!room?.players) return [];
    return Object.values(room.players).sort((a, b) => {
      if (a.id === room.hostId) return -1;
      if (b.id === room.hostId) return 1;
      return a.joinedAt - b.joinedAt;
    });
  }, [room]);

  const isHost = Boolean(room && room.hostId === profile.id);

  // Automatic Host-driven Bot Scheduler:
  // Whenever the room is playing and any bot has a pending action in the current phase/step,
  // the Host executes one natural bot turn after a realistic 2–3.5s delay and syncs via Firebase/Local.
  const botTickInFlightRef = useRef(false);
  const [botRetryNonce, setBotRetryNonce] = useState(0);
  useEffect(() => {
    if (!isHost || !room || room.status !== 'playing') return;
    if (!hasPendingBotAction(room)) return;

    let cancelled = false;
    let retryTimer: number | undefined;
    const isProgressiveDraw =
      room.selectedGameId === 'draw-guess' && room.drawGame?.phase === 'drawing';
    const isSnakes = room.selectedGameId === 'snakes-ladders';
    const isBank = room.selectedGameId === 'bank-alhaz';
    const isLudo = room.selectedGameId === 'ludo';
    const isDomino = room.selectedGameId === 'domino';
    const isShayeb = room.selectedGameId === 'shayeb';
    const isSpades = room.selectedGameId === 'spades';
    const isIkhdaahom = room.selectedGameId === 'ikhdaahom';
    const isMafia = room.selectedGameId === 'mafia';
    const isMeenElaqrab = room.selectedGameId === 'meen-elaqrab';
    const isWhoAmI = room.selectedGameId === 'who-am-i';
    const isMazad = room.selectedGameId === 'mazad';
    const isTrivia = room.selectedGameId === 'trivia';
    const isBuzzer = room.selectedGameId === 'buzzer';
    const isFlags = room.selectedGameId === 'flags';
    const isProverbs = room.selectedGameId === 'proverbs';
    const isRoyalRumble = room.selectedGameId === 'royal-rumble';
    const isWordRush = room.selectedGameId === 'word-rush';
    const isReversedWords = room.selectedGameId === 'reversed-words';
    const isBilliards = room.selectedGameId === 'billiards';
    let baseDelay = 2000;
    let jitterMax = 1400;
    if (isProgressiveDraw) {
      baseDelay = 1400;
      jitterMax = 900;
    } else if (isSnakes) {
      baseDelay = room.snakesGame?.speed === 'fast' ? 1250 : 1850;
      jitterMax = 450;
    } else if (isBank) {
      if (room.bankGame?.pendingTrade) {
        baseDelay = 1050;
        jitterMax = 350;
      } else {
        baseDelay = room.bankGame?.turnStage === 'action' ? 1500 : 1750;
        jitterMax = 450;
      }
    } else if (isLudo) {
      baseDelay = room.ludoGame?.turnStage === 'choose-piece' ? 950 : 1350;
      jitterMax = 400;
    } else if (isDomino) {
      baseDelay = 1150;
      jitterMax = 450;
    } else if (isShayeb) {
      baseDelay = 1100;
      jitterMax = 450;
    } else if (isSpades) {
      baseDelay = room.spadesGame?.phase === 'bidding' ? 950 : 1050;
      jitterMax = 350;
    } else if (isIkhdaahom) {
      baseDelay = 1150;
      jitterMax = 650;
    } else if (isMafia) {
      baseDelay = 700;
      jitterMax = 400;
    } else if (isMeenElaqrab) {
      baseDelay = 850;
      jitterMax = 450;
    } else if (isWhoAmI) {
      baseDelay = 1350;
      jitterMax = 650;
    } else if (isMazad) {
      baseDelay = room.mazadGame?.phase === 'proving' ? 1150 : 950;
      jitterMax = 550;
    } else if (isTrivia || isFlags || isProverbs || isRoyalRumble) {
      baseDelay = 850;
      jitterMax = 550;
    } else if (isWordRush) {
      baseDelay = 1600;
      jitterMax = 900;
    } else if (isReversedWords) {
      const rwGame = room.reversedWordsGame;
      const submitUnlockAt = rwGame
        ? (rwGame.submitUnlockAt ?? rwGame.inputUnlockAt + 5000)
        : 0;
      const waitForUnlockMs = Math.max(0, submitUnlockAt - getServerNow());
      baseDelay = waitForUnlockMs + 1200;
      jitterMax = 1200;
    } else if (isBilliards) {
      const shot = room.billiardsGame?.activeShot;
      if (shot) {
        baseDelay = Math.max(
          150,
          shot.firedAt + (shot.windupMs ?? 0) + shot.simDurationMs + 220 - getServerNow(),
        );
        jitterMax = 1;
      } else {
        baseDelay = 1200;
        jitterMax = 600;
      }
    } else if (isBuzzer) {
      if (room.buzzerGame?.phase === 'answering') {
        baseDelay = 1100;
        jitterMax = 550;
      } else {
        baseDelay = room.buzzerGame?.isStealOpportunity ? 900 : 1400;
        jitterMax = 750;
      }
    }
    const jitter = Math.floor(Math.random() * jitterMax);
    const delayMs = baseDelay + jitter;

    const timer = window.setTimeout(async () => {
      if (cancelled || botTickInFlightRef.current) return;
      botTickInFlightRef.current = true;
      try {
        const changed = await service.runBotTick(room.code, profile.id);
        if (
          !changed &&
          !cancelled &&
          (isBuzzer || isMazad || isReversedWords || isBilliards)
        ) {
          retryTimer = window.setTimeout(() => {
            if (!cancelled) {
              setBotRetryNonce((n) => n + 1);
            }
          }, 700);
        }
      } catch {
        // Ignore transient transaction conflicts; next room update retries naturally
      } finally {
        botTickInFlightRef.current = false;
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [isHost, profile.id, room, service, botRetryNonce]);

  const mySeat = room?.players?.[profile.id];
  const isReconnecting =
    Boolean(activeRoomCode) &&
    (isRestoringSession ||
      connectionStatus === 'disconnected' ||
      (connectionStatus === 'connecting' && Boolean(room)) ||
      mySeat?.isOnline === false ||
      mySeat?.isConnected === false ||
      mySeat?.status === 'disconnected' ||
      Boolean(mySeat?.disconnectedAt) ||
      Boolean(mySeat?.isTemporaryBot));

  return {
    mode: service.mode,
    connectionStatus,
    isRestoringSession,
    isReconnecting,
    profile,
    room,
    playersList,
    isHost,
    inviteCode,
    isBusy,
    error,
    clearError: () => setError(null),
    roomNotice,
    dismissRoomNotice,
    setPlayerName,
    setAvatarId,
    createRoom,
    joinRoom,
    leaveRoom,
    selectGame,
    updateBaraSettings,
    updateMeenSettings,
    updateDrawSettings,
    updateTelephoneSettings,
    updateWyrSettings,
    updateLetterSettings,
    updateSnakesSettings,
    updateBankSettings,
    updateDominoSettings,
    updateSpadesSettings,
    updateIkhdaahomSettings,
    updateMafiaSettings,
    updateMeenElaqrabSettings,
    updateWhoAmISettings,
    updateMazadSettings,
    updateTriviaSettings,
    updateBuzzerSettings,
    updateFlagsSettings,
    updateProverbsSettings,
    updateRoyalRumbleSettings,
    updateWordRushSettings,
    updateReversedWordsSettings,
    updateBilliardsSettings,
    setBilliardsPlayerTeam,
    startGame,
    startNextBaraRound,
    markBaraReady,
    beginBaraDiscussion,
    beginBaraVoting,
    castBaraVote,
    finalizeBaraVoting,
    submitBaraOutsiderGuess,
    simulateDemoBaraVotes: service.simulateDemoBaraVotes
      ? simulateDemoBaraVotes
      : undefined,
    castMeenVote,
    revealMeenRound,
    nextMeenRound,
    skipMeenRound,
    restartMeenGame,
    simulateDemoMeenVotes: service.simulateDemoMeenVotes
      ? simulateDemoMeenVotes
      : undefined,
    assignCodenamesPlayer,
    updateCodenamesSettings,
    shuffleCodenamesTeams,
    resetCodenamesTeams,
    resetCodenamesTable,
    launchCodenamesBoard,
    submitCodenamesClue,
    guessCodenamesCard,
    endCodenamesTurn,
    openCodenamesTeamSetup,
    chooseDrawWord,
    syncDrawStrokes,
    submitDrawGuess,
    endDrawTurn,
    nextDrawTurn,
    restartDrawGame,
    simulateDemoDrawAction: service.simulateDemoDrawAction
      ? simulateDemoDrawAction
      : undefined,
    submitTelephoneText,
    submitTelephoneDrawing,
    advanceTelephoneStep,
    setTelephoneGalleryChain,
    voteTelephoneAward,
    revealTelephoneAwards,
    startNextTelephoneRound,
    simulateDemoTelephoneStep: service.simulateDemoTelephoneStep
      ? simulateDemoTelephoneStep
      : undefined,
    addCustomWyrQuestion,
    castWyrVote,
    revealWyrRound,
    nextWyrRound,
    restartWyrGame,
    submitLetterAnswers,
    endLetterWriting,
    stopLetterBus,
    setLetterReviewCategory,
    toggleLetterAnswerRejection,
    toggleLetterAnswerDuplicate,
    toggleLetterAnswerObjection,
    finishLetterReview,
    nextLetterRound,
    restartLetterGame,
    rollSnakesDice,
    restartSnakesGame,
    rollBankDice,
    payBankJailBail,
    buyBankProperty,
    buildBankProperty,
    sellBankBuilding,
    toggleBankMortgage,
    proposeBankTrade,
    respondBankTrade,
    cancelBankTrade,
    endBankTurn,
    declareBankBankruptcy,
    restartBankGame,
    rollLudoDice,
    moveLudoPiece,
    restartLudoGame,
    playDominoTile,
    drawDominoTile,
    passDominoTurn,
    startNextDominoRound,
    restartDominoGame,
    drawShayebCard,
    dropShayebPair,
    restartShayebGame,
    submitSpadesBid,
    playSpadesCard,
    startNextSpadesRound,
    restartSpadesGame,
    submitIkhdaahomBluff,
    advanceIkhdaahomToVoting,
    castIkhdaahomVote,
    revealIkhdaahomRound,
    nextIkhdaahomRound,
    restartIkhdaahomGame,
    submitMafiaNightAction,
    resolveMafiaNight,
    castMafiaDayVote,
    resolveMafiaDay,
    advanceMafiaToNextNight,
    restartMafiaGame,
    submitMeenElaqrabGuess,
    revealMeenElaqrabRound,
    nextMeenElaqrabRound,
    restartMeenElaqrabGame,
    revealWhoAmIHint,
    submitWhoAmIGuess,
    sendWhoAmIChatMessage,
    askWhoAmIQuestion,
    answerWhoAmIQuestion,
    endWhoAmITurn,
    nextWhoAmITurn,
    restartWhoAmIGame,
    placeMazadBid,
    passMazadBid,
    lockMazadBidding,
    submitMazadAnswer,
    finishMazadProving,
    toggleMazadAnswerRejection,
    finalizeMazadReview,
    nextMazadRound,
    restartMazadGame,
    submitTriviaAnswer,
    revealTriviaRound,
    nextTriviaRound,
    restartTriviaGame,
    pressBuzzer,
    submitBuzzerAnswer,
    resolveBuzzerTimeout,
    reviewBuzzerAttempt,
    nextBuzzerRound,
    restartBuzzerGame,
    submitFlagsAnswer,
    revealFlagsRound,
    adjustFlagsPlayerScore,
    nextFlagsRound,
    restartFlagsGame,
    submitProverbsAnswer,
    revealProverbsRound,
    adjustProverbsPlayerScore,
    nextProverbsRound,
    restartProverbsGame,
    submitRoyalRumbleAnswer,
    revealRoyalRumbleRound,
    judgeRoyalRumbleRound,
    nextRoyalRumbleRound,
    restartRoyalRumbleGame,
    startWordRushLetterRound,
    addWordRushWord,
    removeWordRushWord,
    endWordRushWriting,
    toggleWordRushWordApproval,
    bulkSetWordRushPlayerWords,
    finalizeWordRushRound,
    nextWordRushRound,
    restartWordRushGame,
    submitReversedWordsGuess,
    revealReversedWordsRound,
    nextReversedWordsRound,
    restartReversedWordsGame,
    placeBilliardsCueBall,
    syncBilliardsAim,
    takeBilliardsShot,
    commitBilliardsShot,
    passBilliardsTurnTimeout,
    finishBilliardsSpeedTimer,
    restartBilliardsGame,
    returnToLobby,
    kickPlayer,
    banPlayer,
    transferHost,
    sendChatMessage,
    updatePlayerAvatar,
    updatePlayerName,
    updateTimerEnabled,
    resetScores,
    addBotPlayer,
    addDemoPlayer: service.addDemoPlayer ? addDemoPlayer : undefined,
  };
}
