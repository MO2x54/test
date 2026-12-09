import { useEffect, useRef } from 'react';
import { sound } from '../lib/sound';

/**
 * Plays a subtle countdown chime once per integer second during the final 5 seconds
 * of an active round/turn timer.
 */
export function useCountdownSound(
  secondsRemaining: number | null | undefined,
  active: boolean,
  thresholdSeconds = 5,
) {
  const lastSecondRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active || typeof secondsRemaining !== 'number' || !Number.isFinite(secondsRemaining)) {
      lastSecondRef.current = null;
      return;
    }

    if (secondsRemaining >= 1 && secondsRemaining <= thresholdSeconds) {
      if (lastSecondRef.current !== secondsRemaining) {
        lastSecondRef.current = secondsRemaining;
        sound.countdown(secondsRemaining <= 2);
      }
    } else if (secondsRemaining > thresholdSeconds) {
      lastSecondRef.current = null;
    }
  }, [active, secondsRemaining, thresholdSeconds]);
}
