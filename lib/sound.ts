/**
 * Subtle tactile Web Audio synthesizer for UI interactions, buzzer presses,
 * countdown warnings, answer feedback, round completion, and podium victory.
 * Silently no-ops if muted or AudioContext is unavailable.
 */

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem('lametna_muted') === '1';
      } catch {
        this.muted = false;
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('lametna_muted', this.muted ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.06,
    delaySec = 0,
    endFreq?: number,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (typeof endFreq === 'number' && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + durationSec + 0.025);
    } catch {
      // Ignore Web Audio autoplay blocks
    }
  }

  click() {
    this.playTone(520, 0.06, 'triangle', 0.045);
  }

  copy() {
    this.playTone(660, 0.07, 'sine', 0.05, 0);
    this.playTone(880, 0.09, 'sine', 0.045, 0.06);
  }

  join() {
    this.playTone(440, 0.09, 'triangle', 0.05, 0);
    this.playTone(587.33, 0.12, 'triangle', 0.05, 0.07);
  }

  myTurn() {
    this.playTone(587.33, 0.08, 'triangle', 0.048, 0);
    this.playTone(783.99, 0.14, 'triangle', 0.052, 0.07);
  }

  startGame() {
    this.playTone(523.25, 0.12, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.13, 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.145, 0.18);
  }

  reveal() {
    this.playTone(493.88, 0.08, 'sine', 0.045, 0);
    this.playTone(659.25, 0.11, 'sine', 0.05, 0.06);
  }

  vote() {
    this.playTone(587.33, 0.08, 'triangle', 0.05, 0);
    this.playTone(739.99, 0.1, 'triangle', 0.045, 0.05);
  }

  buzz() {
    this.playTone(740, 0.11, 'sawtooth', 0.04, 0, 987.77);
    this.playTone(987.77, 0.14, 'triangle', 0.06, 0.04);
  }

  countdown(urgent = false) {
    if (urgent) {
      this.playTone(987.77, 0.07, 'triangle', 0.05, 0);
      this.playTone(1174.66, 0.06, 'sine', 0.035, 0.05);
    } else {
      this.playTone(783.99, 0.055, 'sine', 0.038, 0);
    }
  }

  correct() {
    this.playTone(523.25, 0.08, 'triangle', 0.055, 0);
    this.playTone(659.25, 0.09, 'triangle', 0.055, 0.07);
    this.playTone(783.99, 0.16, 'triangle', 0.06, 0.14);
  }

  wrong() {
    this.playTone(261.63, 0.12, 'triangle', 0.055, 0, 220);
    this.playTone(196, 0.18, 'sine', 0.055, 0.11, 164.81);
  }

  roundEnd() {
    this.playTone(440, 0.08, 'sine', 0.045, 0);
    this.playTone(554.37, 0.09, 'sine', 0.045, 0.07);
    this.playTone(659.25, 0.15, 'triangle', 0.05, 0.14);
  }

  victory() {
    this.playTone(523.25, 0.09, 'triangle', 0.055, 0);
    this.playTone(659.25, 0.09, 'triangle', 0.055, 0.08);
    this.playTone(783.99, 0.1, 'triangle', 0.06, 0.16);
    this.playTone(1046.5, 0.25, 'triangle', 0.065, 0.25);
    this.playTone(1318.5, 0.22, 'sine', 0.04, 0.34);
  }

  billiardCueHit(power = 0.6) {
    const vol = Math.min(0.08, 0.025 + Math.max(0.1, Math.min(1, power)) * 0.05);
    this.playTone(320, 0.045, 'triangle', vol, 0, 140);
  }

  billiardBallHit(intensity = 0.5) {
    const clamped = Math.max(0.08, Math.min(1, intensity));
    this.playTone(1180 + clamped * 420, 0.032, 'sine', 0.018 + clamped * 0.04, 0, 620);
  }

  billiardCushion(intensity = 0.4) {
    const clamped = Math.max(0.1, Math.min(1, intensity));
    this.playTone(165, 0.045, 'sine', 0.015 + clamped * 0.03, 0, 88);
  }

  billiardPocket() {
    this.playTone(210, 0.09, 'sine', 0.055, 0, 95);
    this.playTone(587.33, 0.09, 'triangle', 0.04, 0.04);
  }

  billiardTimerTick(secondsLeft: number) {
    const urgent = secondsLeft <= 2;
    this.playTone(urgent ? 1046.5 : 830.61, 0.038, 'triangle', urgent ? 0.052 : 0.036, 0);
    if (urgent) {
      this.playTone(1318.51, 0.03, 'sine', 0.024, 0.035);
    }
  }
}

export const sound = new SoundManager();
