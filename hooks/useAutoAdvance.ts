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
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const pausedRemainingMsRef = useRef<number | null>(null);
  const triggeredKeyRef = useRef<string | number | null>(null);

  // Initialize / reset countdown when roundKey or active state changes
  useEffect(() => {
    if (!active || normalizedSec <= 0) {
      setEndsAt(null);
      pausedRemainingMsRef.current = null;
      return;
    }
    const currentNow = Date.now();
    setNow(currentNow);
    pausedRemainingMsRef.current = normalizedSec * 1000;
    setEndsAt(paused ? null : currentNow + normalizedSec * 1000);
    // Reset trigger lock only when roundKey or active turns off/on
    if (triggeredKeyRef.current !== roundKey) {
      // keep previous value cleared below when inactive
    }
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
      if (endsAt !== null) {
        pausedRemainingMsRef.current = Math.max(0, endsAt - Date.now());
        setEndsAt(null);
      }
    } else if (endsAt === null) {
      const rem = pausedRemainingMsRef.current ?? normalizedSec * 1000;
      const currentNow = Date.now();
      setNow(currentNow);
      setEndsAt(currentNow + rem);
    }
  }, [active, normalizedSec, paused, endsAt]);

  // Smooth 200ms ticker while active and unpaused
  useEffect(() => {
    if (!active || normalizedSec <= 0 || paused || !endsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, normalizedSec, paused, endsAt]);

  const remainingMs =
    !active || normalizedSec <= 0
      ? 0
      : paused
        ? (pausedRemainingMsRef.current ?? normalizedSec * 1000)
        : endsAt
          ? Math.max(0, endsAt - now)
          : 0;

  const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

  // Host triggers advance exactly once when countdown hits zero
  useEffect(() => {
    if (!isHost || !active || normalizedSec <= 0 || paused || !endsAt) return;
    if (now < endsAt) return;
    if (triggeredKeyRef.current === roundKey) return;
    triggeredKeyRef.current = roundKey;
    void onAdvance();
  }, [isHost, active, normalizedSec, paused, endsAt, now, roundKey, onAdvance]);

  const cancelAutoAdvance = () => {
    triggeredKeyRef.current = roundKey;
  };

  return {
    autoAdvanceSec: normalizedSec,
    remainingSec,
    cancelAutoAdvance,
  };
}
