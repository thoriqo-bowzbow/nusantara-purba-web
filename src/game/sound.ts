// Procedural Web Audio API synthesizer: retro prehistoric SFX + adaptive weather ambient
// & gentle Slendro pentatonic generative Nusantara music (zero external audio files).

import type { EraId, WeatherType } from './types';

// Slendro-inspired frequencies (Hz) around C4/D4/F4/G4/A4/C5/D5
const SLENDRO_NOTES = [261.63, 298.0, 344.0, 396.0, 456.0, 523.25, 596.0];
const ERA_ORDER: Record<EraId, number> = {
  PLEISTOSEN: 1,
  MESOLITIKUM: 2,
  NEOLITIKUM: 3,
  MEGALITIKUM: 4,
  KEDATUAN: 5,
};

class NusantaraSound {
  private ctx: AudioContext | null = null;
  private muted = false;
  private ambientMuted = false;

  // Ambient engine nodes
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private stepIndex = 0;
  private currentEra: EraId = 'PLEISTOSEN';
  private currentWeather: WeatherType = 'CERAH_DINGIN';
  private atmosphereActive = false;
  private lastThunderMs = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    if (this.atmosphereActive && !this.ambientMuted && !this.noiseSource) {
      this.startAmbientGraph();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    this.updateAmbientLevels();
  }

  public isAmbientMuted(): boolean {
    return this.ambientMuted;
  }

  public setAmbientMuted(val: boolean): void {
    this.ambientMuted = val;
    if (!val && !this.muted && this.atmosphereActive) {
      this.ensureContext();
      if (!this.noiseSource) this.startAmbientGraph();
    }
    this.updateAmbientLevels();
  }

  public syncAtmosphere(era: EraId, weather: WeatherType, active: boolean): void {
    this.currentEra = era;
    this.currentWeather = weather;
    this.atmosphereActive = active;
    if (!active) {
      this.updateAmbientLevels();
      return;
    }
    if (this.ctx && this.ctx.state === 'running' && !this.muted && !this.ambientMuted) {
      if (!this.noiseSource) this.startAmbientGraph();
    }
    this.updateAmbientLevels();
  }

  private startAmbientGraph(): void {
    const ctx = this.ctx;
    if (!ctx || this.noiseSource) return;
    try {
      const sampleRate = ctx.sampleRate;
      const bufferLen = sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferLen, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferLen; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish filtered noise for natural rain & glacial wind
        lastOut = (lastOut + 0.045 * white) / 1.045;
        data[i] = lastOut * 2.8;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.7;

      const nGain = ctx.createGain();
      nGain.gain.value = 0.0001;

      const mGain = ctx.createGain();
      mGain.gain.value = 0.0001;

      source.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      mGain.connect(ctx.destination);
      source.start();

      this.noiseSource = source;
      this.noiseFilter = filter;
      this.noiseGain = nGain;
      this.musicGain = mGain;

      if (!this.musicTimer) {
        this.musicTimer = setInterval(() => this.playSlendroPulse(), 880);
      }
      this.updateAmbientLevels();
    } catch {
      // Gracefully skip ambient nodes in restricted browsers
    }
  }

  private updateAmbientLevels(): void {
    if (!this.ctx || !this.noiseGain || !this.noiseFilter || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const shouldPlay = this.atmosphereActive && !this.muted && !this.ambientMuted;

    let filterType: BiquadFilterType = 'bandpass';
    let freq = 420;
    let q = 0.9;
    let level = 0.018;

    if (this.currentWeather === 'HUJAN_MONSUN' || this.currentWeather === 'BADAI_PETIR') {
      filterType = 'highpass';
      freq = this.currentWeather === 'BADAI_PETIR' ? 760 : 980;
      q = 0.5;
      level = this.currentWeather === 'BADAI_PETIR' ? 0.055 : 0.036;
    } else if (this.currentWeather === 'BADAI_ES' || this.currentWeather === 'KABUT_BEKU') {
      filterType = 'bandpass';
      freq = this.currentWeather === 'BADAI_ES' ? 310 : 250;
      q = 1.6;
      level = this.currentWeather === 'BADAI_ES' ? 0.048 : 0.026;
    } else if (this.currentWeather === 'ABU_VULKANIK') {
      filterType = 'lowpass';
      freq = 220;
      q = 0.8;
      level = 0.042;
    } else if (this.currentWeather === 'KEMARAU_PANJANG') {
      filterType = 'bandpass';
      freq = 640;
      q = 1.4;
      level = 0.014;
    }

    try {
      this.noiseFilter.type = filterType;
      this.noiseFilter.frequency.setTargetAtTime(freq, now, 0.35);
      this.noiseFilter.Q.setTargetAtTime(q, now, 0.35);
      this.noiseGain.gain.setTargetAtTime(shouldPlay ? level : 0.0001, now, 0.35);
      this.musicGain.gain.setTargetAtTime(shouldPlay ? 0.24 : 0.0001, now, 0.4);
    } catch {
      // ignore audio scheduling race
    }
  }

  private playSlendroPulse(): void {
    if (!this.atmosphereActive || this.muted || this.ambientMuted) return;
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus || ctx.state !== 'running') return;

    const order = ERA_ORDER[this.currentEra] ?? 1;
    const step = this.stepIndex % 16;
    this.stepIndex += 1;
    const now = ctx.currentTime;

    // Gentle kendang low skin pulse (available from Pleistosen onward, richer later)
    const drumSteps = order >= 3 ? [0, 4, 8, 11, 14] : [0, 8];
    if (drumSteps.includes(step)) {
      try {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const isAccent = step === 0;
        osc.frequency.setValueAtTime(isAccent ? 128 : 96, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
        g.gain.setValueAtTime(isAccent ? 0.09 : 0.05, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + 0.2);
      } catch {
        // ignore
      }
    }

    // Soft saron / bamboo calung pentatonic motif expanding with era
    const melodyDensity = order === 1 ? 0.22 : order === 2 ? 0.34 : order === 3 ? 0.48 : order === 4 ? 0.62 : 0.74;
    const motif = [0, 2, 3, 2, 4, 3, 1, 0, 2, 4, 5, 4, 3, 2, 1, 0];
    if (step % 2 === 0 || Math.random() < melodyDensity * 0.55) {
      if (Math.random() < melodyDensity) {
        const idx = (motif[step] + (order >= 5 && step % 8 === 2 ? 1 : 0)) % SLENDRO_NOTES.length;
        const freq = SLENDRO_NOTES[idx] * (order <= 2 ? 0.5 : 1);
        try {
          const osc = ctx.createOscillator();
          const overtone = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = order >= 4 ? 'triangle' : 'sine';
          overtone.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          overtone.frequency.setValueAtTime(freq * 2.01, now);
          const og = ctx.createGain();
          og.gain.value = order >= 4 ? 0.22 : 0.08;
          g.gain.setValueAtTime(0.0008, now);
          g.gain.linearRampToValueAtTime(0.065, now + 0.025);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
          osc.connect(g);
          overtone.connect(og);
          og.connect(g);
          g.connect(bus);
          osc.start(now);
          overtone.start(now);
          osc.stop(now + 1.0);
          overtone.stop(now + 1.0);
        } catch {
          // ignore
        }
      }
    }

    // Deep gong / nekara cycle resonance from Megalitikum onward
    if (order >= 4 && step === 0) {
      try {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(65.41, now);
        osc.frequency.linearRampToValueAtTime(64.2, now + 3.2);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + 3.5);
      } catch {
        // ignore
      }
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;
    try {
      const safeDur = Math.max(0.025, duration);
      const safeFreq = Math.max(20, freq);
      const safeVol = Math.max(0.001, volume);
      const start = ctx.currentTime + Math.max(0, delay);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(safeFreq, start);
      if (slideTo && slideTo > 20) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, start + safeDur);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(safeVol, start + Math.min(0.012, safeDur * 0.4));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + safeDur + 0.02);
    } catch {
      // Ignore Web Audio scheduling errors in restricted environments
    }
  }

  public click() {
    this.playTone(520, 0.055, 'triangle', 0.045, 0, 640);
  }

  public build() {
    this.playTone(170, 0.08, 'square', 0.05, 0, 120);
    this.playTone(260, 0.09, 'triangle', 0.06, 0.07, 340);
    this.playTone(390, 0.12, 'triangle', 0.055, 0.14);
  }

  public gather() {
    this.playTone(420, 0.06, 'sine', 0.05, 0, 560);
    this.playTone(580, 0.08, 'sine', 0.045, 0.06, 720);
  }

  public error() {
    this.playTone(210, 0.12, 'sawtooth', 0.04, 0, 145);
  }

  public endTurn() {
    this.turnAdvance();
  }

  public hunt(success: boolean) {
    if (success) this.huntSuccess();
    else this.huntFail();
  }

  public barter() {
    this.trade();
  }

  public turnAdvance() {
    this.playTone(220, 0.18, 'triangle', 0.06, 0, 196);
    this.playTone(330, 0.24, 'sine', 0.05, 0.09, 392);
  }

  public huntSuccess() {
    this.playTone(330, 0.09, 'triangle', 0.06, 0);
    this.playTone(440, 0.09, 'triangle', 0.06, 0.09);
    this.playTone(587, 0.18, 'triangle', 0.07, 0.18);
  }

  public huntFail() {
    this.playTone(280, 0.12, 'sawtooth', 0.045, 0, 210);
    this.playTone(190, 0.2, 'sawtooth', 0.04, 0.12, 130);
  }

  public trade() {
    this.playTone(523, 0.08, 'sine', 0.05, 0);
    this.playTone(659, 0.09, 'sine', 0.055, 0.07);
    this.playTone(784, 0.14, 'sine', 0.05, 0.14);
  }

  public techUnlock() {
    const notes = [294, 349, 440, 523, 659];
    notes.forEach((n, i) => {
      this.playTone(n, 0.18, 'triangle', 0.055, i * 0.075);
    });
  }

  public eraAdvance() {
    const notes = [261.6, 298, 396, 456, 523.3, 596];
    notes.forEach((n, i) => {
      this.playTone(n, 0.34, 'triangle', 0.07, i * 0.1);
    });
    this.playTone(130.8, 0.9, 'sine', 0.08, 0);
  }

  public siteDiscover() {
    const notes = [344, 456, 523.25, 688];
    notes.forEach((n, i) => {
      this.playTone(n, 0.26, 'sine', 0.06, i * 0.09);
    });
  }

  public doctrineAdopt() {
    this.playTone(130.8, 0.6, 'sine', 0.075, 0);
    this.playTone(261.63, 0.28, 'triangle', 0.055, 0.08);
    this.playTone(396, 0.35, 'triangle', 0.06, 0.18);
  }

  public voyageLaunch() {
    this.playTone(246.9, 0.22, 'triangle', 0.06, 0, 329.6);
    this.playTone(392, 0.32, 'sine', 0.055, 0.16, 440);
  }

  public floodWarning() {
    this.playTone(164.8, 0.28, 'sawtooth', 0.04, 0, 130.8);
    this.playTone(146.8, 0.38, 'triangle', 0.06, 0.24, 110);
  }

  public storyChime() {
    const notes = [261.6, 311.1, 392.0, 523.25];
    notes.forEach((n, i) => {
      this.playTone(n, 0.42, 'triangle', 0.055, i * 0.11);
    });
    this.playTone(130.8, 0.78, 'sine', 0.065, 0);
  }

  public repairHammer() {
    this.playTone(195, 0.05, 'triangle', 0.07, 0, 110);
    this.playTone(340, 0.04, 'square', 0.025, 0.02, 220);
    this.playTone(210, 0.05, 'triangle', 0.065, 0.16, 120);
    this.playTone(380, 0.04, 'square', 0.02, 0.18, 250);
  }

  public thunder() {
    if (this.muted) return;
    const nowMs = Date.now();
    if (nowMs - this.lastThunderMs < 3500) return;
    // Only trigger ambient thunder if AudioContext was already unlocked by a user gesture
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.lastThunderMs = nowMs;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.exponentialRampToValueAtTime(48, now + 1.1);
      osc.frequency.setValueAtTime(72, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 1.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.25);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.3);
    } catch {
      // ignore
    }
  }
}

export const soundFX = new NusantaraSound();
