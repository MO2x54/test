import { useEffect, useRef, useState } from 'react';
import { normalizeAutoAdvanceSec } from '../lib/autoAdvance';

interface UseAutoAdvanceParams {
  active: boolean;
  isHost: boolean;
  roundKey: number | string;
  autoAdvanceSec?: number;
  paused?: boolean;
  onAdvance: () => Promise<void> | void;
}

export function useAutoAdvance({
  active,
  isHost,
  roundKey,
  autoAdvanceSec,
  paused = false,
  onAdvance,
}: UseAutoAdvanceParams): {
  autoAdvanceSec: number;
  remainingSec: number;
  cancelAutoAdvance: () => void;
} {
  const normalizedSec = normalizeAutoAdvanceSec(autoAdvanceSec);
  const [deadline, setDeadline] = useState<{
    key: string | number;
    endsAt: number;
  } | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const pausedRemainingMsRef = useRef<number | null>(null);
  const triggeredKeyRef = useRef<string | number | null>(null);
  const onAdvanceRef = useRef(onAdvance);
  onAdvanceRef.current = onAdvance;

  const activeEndsAt =
    deadline && deadline.key === roundKey ? deadline.endsAt : null;

  // Initialize / reset countdown when roundKey or active state changes
  useEffect(() => {
    if (!active || normalizedSec <= 0) {
      setDeadline(null);
      pausedRemainingMsRef.current = null;
      return;
    }
    const currentNow = Date.now();
    setNow(currentNow);
    pausedRemainingMsRef.current = normalizedSec * 1000;
    setDeadline(
      paused
        ? null
        : { key: roundKey, endsAt: currentNow + normalizedSec * 1000 },
    );
  }, [active, roundKey, normalizedSec]);

  useEffect(() => {
    if (!active) {
      triggeredKeyRef.current = null;
    }
  }, [active]);

  // Handle pause/resume cleanly
  useEffect(() => {
    if (!active || normalizedSec <= 0) return;
    if (paused) {
      if (activeEndsAt !== null) {
        pausedRemainingMsRef.current = Math.max(0, activeEndsAt - Date.now());
        setDeadline(null);
      }
    } else if (activeEndsAt === null) {
      const rem = pausedRemainingMsRef.current ?? normalizedSec * 1000;
      const currentNow = Date.now();
      setNow(currentNow);
      setDeadline({ key: roundKey, endsAt: currentNow + rem });
    }
  }, [active, normalizedSec, paused, activeEndsAt, roundKey]);

  // Smooth 200ms ticker while active and unpaused
  useEffect(() => {
    if (!active || normalizedSec <= 0 || paused || !activeEndsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, normalizedSec, paused, activeEndsAt]);

  const remainingMs =
    !active || normalizedSec <= 0
      ? 0
      : paused
        ? (pausedRemainingMsRef.current ?? normalizedSec * 1000)
        : activeEndsAt
          ? Math.max(0, activeEndsAt - now)
          : 0;

  const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

  // Host triggers advance exactly once when countdown hits zero
  useEffect(() => {
    if (!isHost || !active || normalizedSec <= 0 || paused || !activeEndsAt) return;
    if (now < activeEndsAt) return;
    if (triggeredKeyRef.current === roundKey) return;
    triggeredKeyRef.current = roundKey;
    void onAdvanceRef.current();
  }, [isHost, active, normalizedSec, paused, activeEndsAt, now, roundKey]);

  const cancelAutoAdvance = () => {
    triggeredKeyRef.current = roundKey;
  };

  return {
    autoAdvanceSec: normalizedSec,
    remainingSec,
    cancelAutoAdvance,
  };
}
