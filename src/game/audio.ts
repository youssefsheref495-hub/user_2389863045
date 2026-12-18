import type { RadioStationId } from './types';

export class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;

  private introMusicActive = false;
  private introC64Mode = false;
  private introNoteTimer = 0;
  private introNoteStep = 0;

  private radioStation: RadioStationId = 'flash_fm';
  private radioNoteTimer = 0;
  private radioNoteStep = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.silenceContinuous();
    }
  }

  public setIntroMusic(active: boolean): void {
    this.introMusicActive = active;
  }

  public setIntroC64Mode(c64: boolean): void {
    this.introC64Mode = c64;
  }

  public setRadioStation(station: RadioStationId): void {
    this.radioStation = station;
    this.radioNoteTimer = 0;
  }

  public ensureStarted(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupContinuousNodes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private setupContinuousNodes(): void {
    if (!this.ctx) return;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 240;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();

    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 620;

    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;

    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.ctx.destination);
    this.sirenOsc.start();
  }

  public updateContinuous(
    delta: number,
    inCar: boolean,
    speedRatio: number,
    wanted: number,
    isPlaying: boolean
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.sirenGain || !this.sirenOsc) {
      return;
    }

    const now = this.ctx.currentTime;

    // Authentic Commodore 64 8-bit SID chiptune -> 80s Vice City Synthwave Theme
    if (this.enabled && this.introMusicActive && !isPlaying) {
      this.introNoteTimer += delta;
      const stepDur = this.introC64Mode ? 0.135 : 0.185;
      if (this.introNoteTimer >= stepDur) {
        this.introNoteTimer = 0;
        const step = this.introNoteStep++;

        if (this.introC64Mode) {
          // Lo-fi Commodore 64 SID square-wave arpeggio + sub bass pulse
          const sidNotes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];
          const freq = sidNotes[step % sidNotes.length];
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.022, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.12);

          if (step % 4 === 0) {
            const bass = this.ctx.createOscillator();
            const bGain = this.ctx.createGain();
            bass.type = 'square';
            bass.frequency.setValueAtTime(step % 8 === 0 ? 130.81 : 110.0, now);
            bGain.gain.setValueAtTime(0.018, now);
            bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            bass.connect(bGain);
            bGain.connect(this.ctx.destination);
            bass.start(now);
            bass.stop(now + 0.25);
          }
        } else {
          // Lush 1986 Vice City Synthwave lead & warm bass
          const leadNotes = [220, 261.63, 329.63, 392, 440, 392, 329.63, 293.66];
          const freq = leadNotes[step % leadNotes.length];
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1150, now);
          gain.gain.setValueAtTime(0.032, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.18);
        }
      }
    }

    if (!this.enabled || !isPlaying) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (inCar) {
      const freq = 48 + Math.min(1, Math.abs(speedRatio)) * 120;
      const gain = 0.022 + Math.min(1, Math.abs(speedRatio)) * 0.034;
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      this.engineGain.gain.setTargetAtTime(gain, now, 0.08);

      // In-Car Vice City Radio Station Synth Groove
      if (this.radioStation !== 'off') {
        const interval =
          this.radioStation === 'v_rock'
            ? 0.22
            : this.radioStation === 'fever_105'
              ? 0.26
              : 0.2;
        this.radioNoteTimer += delta;
        if (this.radioNoteTimer >= interval) {
          this.radioNoteTimer = 0;
          const step = this.radioNoteStep++;
          let freq = 220;
          let wave: OscillatorType = 'sawtooth';
          let cutoff = 850;
          if (this.radioStation === 'flash_fm') {
            const notes = [261.63, 329.63, 392, 523.25, 392, 329.63, 293.66, 349.23];
            freq = notes[step % notes.length];
            wave = 'triangle';
            cutoff = 1100;
          } else if (this.radioStation === 'v_rock') {
            const notes = [110, 110, 130.81, 146.83, 110, 98, 130.81, 146.83];
            freq = notes[step % notes.length];
            wave = 'square';
            cutoff = 620;
          } else {
            const notes = [146.83, 196, 220, 293.66, 261.63, 220, 196, 164.81];
            freq = notes[step % notes.length];
            wave = 'sine';
            cutoff = 920;
          }

          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const rGain = this.ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(cutoff, now);
          rGain.gain.setValueAtTime(0.025, now);
          rGain.gain.exponentialRampToValueAtTime(0.001, now + interval * 0.88);
          osc.connect(filter);
          filter.connect(rGain);
          rGain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + interval * 0.9);
        }
      }
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    if (wanted > 0) {
      this.sirenPhase += delta * (3.2 + wanted * 0.35);
      const wail = 560 + Math.sin(this.sirenPhase) * 210;
      this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.03);
      this.sirenGain.gain.setTargetAtTime(0.02 + wanted * 0.004, now, 0.06);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  public playPunch(heavy = false): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(heavy ? 0.11 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playGunshot(kind: 'pistol' | 'smg'): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Sharp punchy transient + short filtered noise burst
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(kind === 'pistol' ? 360 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    oGain.gain.setValueAtTime(kind === 'pistol' ? 0.11 : 0.075, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oGain);
    oGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playExplosion(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.45);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playPurchase(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.08, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.24);
    });
  }

  public playCoin(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playJump(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSprayRepair(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.065, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.25);
    });
  }

  public playMissionSuccess(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.08, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  }

  public playMedkit(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.07, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.2);
    });
  }

  public playDoor(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playImpact(strength = 1): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.14, 0.05 + strength * 0.06), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBusted(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [340, 260, 180].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.07, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.28);
    });
  }

  public playWasted(): void {
    this.silenceContinuous();
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. GTA V iconic initial heavy sub-bass boom + muted snap
    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(108, now);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.68);
    boomGain.gain.setValueAtTime(0.28, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    boom.connect(boomGain);
    boomGain.connect(this.ctx.destination);
    boom.start(now);
    boom.stop(now + 0.88);

    // 2. Second slow-motion resonant dark chord drop when "WASTED" text slams in (~0.62s)
    [98, 123.47, 146.83].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.62);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, now + 2.4);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now + 0.62);
      gain.gain.setValueAtTime(0.001, now + 0.62);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.55);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + 0.62);
      osc.stop(now + 2.6);
    });
  }

  private silenceContinuous(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, now, 0.03);
    if (this.sirenGain) this.sirenGain.gain.setTargetAtTime(0, now, 0.03);
  }

  public dispose(): void {
    this.silenceContinuous();
    try {
      this.engineOsc?.stop();
      this.sirenOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
  }
}
