/**
 * Synthesized Web Audio API tactical feedback effects.
 * Zero external audio files; gracefully no-ops when muted or AudioContext unavailable.
 */

class SoundController {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.06,
    delaySec = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore audio scheduling errors in restricted browser environments
    }
  }

  public playClick(): void {
    this.playTone(540, 0.055, 'triangle', 0.045, 0, 620);
  }

  public playScanSelect(): void {
    this.playTone(440, 0.07, 'sine', 0.045, 0, 660);
  }

  public playSuccess(): void {
    this.playTone(523.25, 0.09, 'triangle', 0.055, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.06, 0.07);
  }

  public playPartial(): void {
    this.playTone(440, 0.09, 'triangle', 0.05, 0);
    this.playTone(493.88, 0.12, 'triangle', 0.05, 0.08);
  }

  public playError(): void {
    this.playTone(230, 0.12, 'sawtooth', 0.045, 0, 175);
    this.playTone(170, 0.14, 'sawtooth', 0.04, 0.09, 140);
  }

  public playDeployControl(): void {
    this.playTone(392, 0.08, 'triangle', 0.05, 0);
    this.playTone(523.25, 0.09, 'triangle', 0.055, 0.06);
    this.playTone(783.99, 0.16, 'sine', 0.06, 0.13);
  }

  public playPhaseAdvance(): void {
    this.playTone(440, 0.08, 'sine', 0.05, 0);
    this.playTone(554.37, 0.08, 'sine', 0.05, 0.07);
    this.playTone(659.25, 0.14, 'sine', 0.06, 0.14);
  }

  public playScanSweep(): void {
    this.playTone(320, 0.08, 'sine', 0.04, 0, 560);
    this.playTone(580, 0.09, 'sine', 0.045, 0.07, 820);
  }

  public playShieldBlock(): void {
    this.playTone(523.25, 0.07, 'triangle', 0.055, 0, 659.25);
    this.playTone(783.99, 0.14, 'sine', 0.06, 0.06, 880);
  }

  public playBreachAlert(): void {
    this.playTone(210, 0.14, 'sawtooth', 0.05, 0, 145);
    this.playTone(155, 0.18, 'sawtooth', 0.045, 0.11, 110);
  }

  public playGradeFanfare(highGrade: boolean): void {
    if (highGrade) {
      this.playTone(523.25, 0.11, 'triangle', 0.06, 0);
      this.playTone(659.25, 0.11, 'triangle', 0.06, 0.09);
      this.playTone(783.99, 0.12, 'triangle', 0.06, 0.18);
      this.playTone(1046.5, 0.28, 'sine', 0.065, 0.27);
    } else {
      this.playTone(440, 0.14, 'triangle', 0.05, 0);
      this.playTone(392, 0.16, 'triangle', 0.05, 0.12);
      this.playTone(349.23, 0.22, 'sine', 0.05, 0.24);
    }
  }
}

export const soundFx = new SoundController();
