export type SfxKind =
  | "shield"
  | "attack"
  | "special"
  | "portal"
  | "jump"
  | "land"
  | "parry"
  | "crystal"
  | "switch"
  | "hit"
  | "boss_telegraph"
  | "victory"
  | "gameover"
  | "ui";

export type BgmTheme = "sanctuary" | "forest" | "arena" | "portal";

interface AudioPrefs {
  muted: boolean;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
}

const STORAGE_KEY = "signverse_audio_prefs_v1";

interface ThemePattern {
  stepMs: number;
  bass: number[];
  arp: number[];
  pad: number[];
  wave: OscillatorType;
}

const BGM_THEMES: Record<BgmTheme, ThemePattern> = {
  // Level 1: Serene floating sanctuary (C Lydian ambient harp)
  sanctuary: {
    stepMs: 310,
    bass: [130.81, 0, 130.81, 0, 146.83, 0, 164.81, 0],
    arp: [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63],
    pad: [261.63, 329.63, 392.0],
    wave: "sine",
  },
  // Level 2: Mystical Enchanted Forest (D Dorian lush emerald chime)
  forest: {
    stepMs: 280,
    bass: [146.83, 0, 146.83, 0, 174.61, 0, 130.81, 0],
    arp: [293.66, 349.23, 440.0, 523.25, 587.33, 440.0, 349.23, 329.63],
    pad: [293.66, 349.23, 440.0],
    wave: "triangle",
  },
  // Level 3: Shadow Arena Boss (A Phrygian driving pulse)
  arena: {
    stepMs: 205,
    bass: [110.0, 110.0, 116.54, 110.0, 130.81, 110.0, 116.54, 98.0],
    arp: [220.0, 261.63, 329.63, 440.0, 349.23, 329.63, 233.08, 220.0],
    pad: [220.0, 261.63, 329.63],
    wave: "sawtooth",
  },
  // Level 4: Ancient Portal Convergence (G Major / Aether celesta)
  portal: {
    stepMs: 255,
    bass: [98.0, 0, 123.47, 0, 146.83, 0, 130.81, 0],
    arp: [392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 440.0],
    pad: [196.0, 293.66, 392.0],
    wave: "triangle",
  },
};

/**
 * Zero-dependency Web Audio API synthesizer providing interactive game SFX
 * and adaptive level-themed procedural background music (BGM).
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private prefs: AudioPrefs = this.loadPrefs();
  private listeners = new Set<(prefs: AudioPrefs) => void>();

  private currentTheme: BgmTheme | null = null;
  private bgmTimer: number | null = null;
  private bgmPaused = false;
  private stepIdx = 0;

  constructor() {
    if (typeof window !== "undefined") {
      const unlockOnce = () => {
        this.unlock();
        window.removeEventListener("pointerdown", unlockOnce);
        window.removeEventListener("keydown", unlockOnce);
      };
      window.addEventListener("pointerdown", unlockOnce, { passive: true });
      window.addEventListener("keydown", unlockOnce, { passive: true });
    }
  }

  private loadPrefs(): AudioPrefs {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
        return {
          muted: Boolean(parsed.muted ?? false),
          bgmEnabled: parsed.bgmEnabled ?? true,
          sfxEnabled: parsed.sfxEnabled ?? true,
        };
      }
    } catch {
      // ignore storage failures
    }
    return { muted: false, bgmEnabled: true, sfxEnabled: true };
  }

  private savePrefs() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      // ignore storage failures
    }
    this.listeners.forEach((cb) => cb({ ...this.prefs }));
  }

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public subscribe(cb: (prefs: AudioPrefs) => void): () => void {
    this.listeners.add(cb);
    cb({ ...this.prefs });
    return () => {
      this.listeners.delete(cb);
    };
  }

  public setMuted(muted: boolean) {
    this.prefs.muted = muted;
    this.syncGains();
    this.savePrefs();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.prefs.muted);
    return this.prefs.muted;
  }

  public setBgmEnabled(enabled: boolean) {
    this.prefs.bgmEnabled = enabled;
    this.syncGains();
    this.savePrefs();
  }

  public setSfxEnabled(enabled: boolean) {
    this.prefs.sfxEnabled = enabled;
    this.syncGains();
    this.savePrefs();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();

      this.sfxGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.bgmGain.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private syncGains() {
    if (!this.ctx || !this.sfxGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const sfxTarget = !this.prefs.muted && this.prefs.sfxEnabled ? 0.34 : 0;
    const bgmTarget = !this.prefs.muted && this.prefs.bgmEnabled ? 0.16 : 0;
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
    this.bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.08);
  }

  public unlock() {
    this.ensureContext();
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    dest?: AudioNode,
    filterCutoff?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t0 + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    if (filterCutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterCutoff, t0);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(dest ?? this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  private noiseBurst(duration: number, cutoff: number, volume: number, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.Q.setValueAtTime(1.4, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  public playSfx(kind: SfxKind) {
    if (this.prefs.muted || !this.prefs.sfxEnabled) return;
    if (!this.ensureContext()) return;

    switch (kind) {
      case "shield":
        this.tone(330, 523.25, 0.24, "sine", 0.38);
        this.tone(659.25, 783.99, 0.28, "triangle", 0.22, 0.04);
        break;
      case "attack":
        this.noiseBurst(0.16, 1200, 0.35);
        this.tone(520, 150, 0.2, "sawtooth", 0.3, 0, undefined, 1800);
        this.tone(780, 320, 0.14, "triangle", 0.22);
        break;
      case "special":
        this.tone(180, 65, 0.35, "sine", 0.42);
        this.tone(392, 784, 0.22, "triangle", 0.25, 0.03);
        this.tone(587.33, 1174.66, 0.26, "sine", 0.22, 0.09);
        break;
      case "portal":
        this.tone(261.63, 523.25, 0.45, "sine", 0.35);
        this.tone(392.0, 783.99, 0.45, "triangle", 0.24, 0.06);
        this.tone(523.25, 1046.5, 0.5, "sine", 0.2, 0.14);
        break;
      case "jump":
        this.tone(260, 580, 0.18, "sine", 0.28);
        this.noiseBurst(0.11, 1800, 0.15);
        break;
      case "land":
        this.tone(130, 55, 0.1, "sine", 0.22);
        break;
      case "parry":
        this.tone(880, 1318.5, 0.22, "triangle", 0.34);
        this.tone(1318.5, 1760, 0.25, "sine", 0.24, 0.04);
        break;
      case "crystal":
        this.tone(587.33, 587.33, 0.12, "sine", 0.28);
        this.tone(880, 880, 0.16, "sine", 0.26, 0.06);
        this.tone(1174.66, 1174.66, 0.22, "triangle", 0.22, 0.12);
        break;
      case "switch":
        this.tone(196, 293.66, 0.25, "triangle", 0.32);
        this.tone(392, 587.33, 0.32, "sine", 0.28, 0.08);
        break;
      case "hit":
        this.tone(150, 48, 0.22, "sawtooth", 0.4, 0, undefined, 420);
        this.noiseBurst(0.14, 420, 0.28);
        break;
      case "boss_telegraph":
        this.tone(146.83, 138.59, 0.32, "sawtooth", 0.24, 0, undefined, 680);
        this.tone(220, 207.65, 0.28, "triangle", 0.18, 0.08);
        break;
      case "victory":
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          this.tone(freq, freq, 0.36, "triangle", 0.3, idx * 0.11);
        });
        break;
      case "gameover":
        [329.63, 293.66, 261.63, 196.0].forEach((freq, idx) => {
          this.tone(freq, freq * 0.96, 0.35, "sine", 0.3, idx * 0.15);
        });
        break;
      case "ui":
        this.tone(660, 880, 0.07, "sine", 0.16);
        break;
    }
  }

  public startBgm(theme: BgmTheme) {
    if (this.currentTheme === theme && this.bgmTimer !== null) {
      this.bgmPaused = false;
      return;
    }
    this.stopBgm();
    this.currentTheme = theme;
    this.bgmPaused = false;
    this.stepIdx = 0;

    const pattern = BGM_THEMES[theme];
    this.bgmTimer = window.setInterval(() => {
      if (this.bgmPaused || this.prefs.muted || !this.prefs.bgmEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.bgmGain || ctx.state !== "running") return;

      const idx = this.stepIdx % pattern.arp.length;
      const bassFreq = pattern.bass[idx];
      const arpFreq = pattern.arp[idx];

      if (bassFreq > 0) {
        this.tone(
          bassFreq,
          bassFreq,
          (pattern.stepMs / 1000) * 1.4,
          "triangle",
          0.32,
          0,
          this.bgmGain,
          620
        );
      }

      if (arpFreq > 0) {
        this.tone(
          arpFreq,
          arpFreq,
          (pattern.stepMs / 1000) * 1.15,
          pattern.wave,
          pattern.wave === "sawtooth" ? 0.14 : 0.24,
          0,
          this.bgmGain,
          1400
        );
      }

      // Warm sustained pad chord at bar start
      if (idx === 0) {
        const padDur = (pattern.stepMs * pattern.arp.length) / 1000;
        pattern.pad.forEach((f) => {
          this.tone(f, f, padDur * 0.95, "sine", 0.12, 0, this.bgmGain!, 850);
        });
      }

      this.stepIdx += 1;
    }, pattern.stepMs);
  }

  public pauseBgm() {
    this.bgmPaused = true;
  }

  public resumeBgm() {
    this.bgmPaused = false;
    this.ensureContext();
  }

  public stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.currentTheme = null;
    this.bgmPaused = false;
  }
}

export const soundEngine = new SoundEngine();
