// Synthesized procedural Web Audio engine (no external audio files downloaded).
// Distinct looping music modes: menu, garage, stage (shifts key per level), and boss.
// Continuous speed-scaled engine hum + filtered drift screech + combat/UI SFX.

export type MusicMode = 'menu' | 'garage' | 'stage' | 'boss';

const LEVEL_SEMITONE_SHIFT = [0, 2, -2, -3, 3];

function transpose(freq: number, semitones: number): number {
  return freq * Math.pow(2, semitones / 12);
}

export class RoadFuryAudio {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private musicVolume = 0.6;
  private sfxVolume = 0.8;
  private muted = false;
  private playing = false;
  private mode: MusicMode = 'menu';
  private levelIndex = 0;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const musicGain = ctx.createGain();
    musicGain.gain.value = this.musicVolume * 0.22;
    musicGain.connect(ctx.destination);
    this.musicGain = musicGain;

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = this.sfxVolume * 0.34;
    sfxGain.connect(ctx.destination);
    this.sfxGain = sfxGain;

    // Shared white noise buffer for tire screech, gunfire, missiles, and explosions
    const bufferSize = ctx.sampleRate * 1.5;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = noiseBuffer;

    // Continuous speed-reactive engine synthesizer (dual oscillator + resonant lowpass)
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineFilter.Q.value = 1.6;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 54;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 108;

    osc1.connect(engineFilter);
    osc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(sfxGain);

    osc1.start();
    osc2.start();

    this.engineOsc = osc1;
    this.engineSubOsc = osc2;
    this.engineFilter = engineFilter;
    this.engineGain = engineGain;

    // Filtered noise tire screech loop
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1520;
    screechFilter.Q.value = 4.6;

    const screechGain = ctx.createGain();
    screechGain.gain.value = 0;

    noiseSource.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(sfxGain);
    noiseSource.start();

    this.screechFilter = screechFilter;
    this.screechGain = screechGain;

    this.applyGainVolumes();
    this.startMusicSequencer();
  }

  private startMusicSequencer() {
    if (this.musicTimer !== null) return;

    const menuBass = [110, 0, 110, 0, 130.81, 0, 98, 123.47, 110, 0, 110, 0, 146.83, 0, 130.81, 98];
    const menuLead = [329.63, 0, 440, 0, 392, 0, 329.63, 293.66, 329.63, 0, 523.25, 0, 493.88, 0, 392, 0];

    const garageBass = [98, 0, 123.47, 0, 130.81, 0, 146.83, 0, 98, 0, 110, 0, 130.81, 0, 110, 0];
    const garageLead = [293.66, 0, 0, 392, 0, 0, 329.63, 0, 293.66, 0, 349.23, 0, 392, 0, 329.63, 0];

    const stageBass = [110, 110, 130.81, 110, 146.83, 146.83, 130.81, 98, 110, 110, 164.81, 146.83, 130.81, 130.81, 123.47, 98];
    const stageLead = [440, 0, 523.25, 0, 587.33, 523.25, 440, 392, 440, 523.25, 659.25, 0, 587.33, 523.25, 493.88, 392];

    const bossBass = [82.41, 82.41, 98, 82.41, 110, 98, 87.31, 82.41, 82.41, 123.47, 110, 82.41, 130.81, 110, 98, 82.41];
    const bossLead = [329.63, 392, 329.63, 0, 440, 392, 349.23, 329.63, 493.88, 440, 392, 0, 523.25, 493.88, 440, 329.63];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.musicVolume <= 0.01) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      this.musicStep += 1;
      const shift = this.mode === 'stage' || this.mode === 'boss' ? LEVEL_SEMITONE_SHIFT[this.levelIndex] ?? 0 : 0;

      const bassArr =
        this.mode === 'boss'
          ? bossBass
          : this.mode === 'stage'
            ? stageBass
            : this.mode === 'garage'
              ? garageBass
              : menuBass;
      const leadArr =
        this.mode === 'boss'
          ? bossLead
          : this.mode === 'stage'
            ? stageLead
            : this.mode === 'garage'
              ? garageLead
              : menuLead;

      const bassFreq = bassArr[step];
      if (bassFreq > 0) {
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        const isHot = this.mode === 'boss' || this.mode === 'stage';
        bOsc.type = this.mode === 'boss' ? 'sawtooth' : isHot ? 'triangle' : 'sine';
        bOsc.frequency.setValueAtTime(transpose(bassFreq, shift), now);
        const vol = this.mode === 'boss' ? 0.19 : this.mode === 'stage' ? 0.16 : this.mode === 'garage' ? 0.13 : 0.12;
        bGain.gain.setValueAtTime(vol, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        bOsc.connect(bGain);
        bGain.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 0.17);
      }

      const leadFreq = leadArr[step];
      if (leadFreq > 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = this.mode === 'boss' ? 'sawtooth' : this.mode === 'garage' ? 'triangle' : 'square';
        lOsc.frequency.setValueAtTime(transpose(leadFreq, shift), now);
        const lVol = this.mode === 'boss' ? 0.068 : this.mode === 'stage' ? 0.052 : 0.036;
        lGain.gain.setValueAtTime(lVol, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + (this.mode === 'garage' ? 0.24 : 0.13));
        lOsc.connect(lGain);
        lGain.connect(this.musicGain);
        lOsc.start(now);
        lOsc.stop(now + (this.mode === 'garage' ? 0.26 : 0.14));
      }

      // Soft procedural hi-hat pulse in stage & boss modes
      if ((this.mode === 'stage' || this.mode === 'boss') && this.noiseBuffer && (step % 2 === 1 || this.mode === 'boss')) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = this.mode === 'boss' ? 6800 : 8200;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(this.mode === 'boss' ? 0.045 : 0.028, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
        hat.connect(hp);
        hp.connect(hg);
        hg.connect(this.musicGain);
        hat.start(now, Math.random() * 0.4, 0.04);
      }

      // Subtle kick drum on beats 0, 4, 8, 12 in stage & boss
      if ((this.mode === 'stage' || this.mode === 'boss') && step % 4 === 0) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(this.mode === 'boss' ? 140 : 120, now);
        kOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        kGain.gain.setValueAtTime(this.mode === 'boss' ? 0.22 : 0.16, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        kOsc.connect(kGain);
        kGain.connect(this.musicGain);
        kOsc.start(now);
        kOsc.stop(now + 0.12);
      }
    }, 168);
  }

  public setVolumes(musicPct: number, sfxPct: number) {
    this.musicVolume = Math.max(0, Math.min(1, musicPct / 100));
    this.sfxVolume = Math.max(0, Math.min(1, sfxPct / 100));
    this.applyGainVolumes();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyGainVolumes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private applyGainVolumes() {
    if (this.ctx) {
      const now = this.ctx.currentTime;
      const m = this.muted ? 0 : this.musicVolume;
      const s = this.muted ? 0 : this.sfxVolume;
      this.musicGain?.gain.setTargetAtTime(m * 0.22, now, 0.04);
      this.sfxGain?.gain.setTargetAtTime(s * 0.34, now, 0.04);
    }
  }

  public setMusicMode(mode: MusicMode, levelIndex?: number) {
    this.mode = mode;
    if (typeof levelIndex === 'number') this.levelIndex = levelIndex;
  }

  public setPlaying(playing: boolean, boss = false, levelIndex?: number) {
    this.playing = playing;
    if (typeof levelIndex === 'number') this.levelIndex = levelIndex;
    if (playing) {
      this.mode = boss ? 'boss' : 'stage';
    } else {
      this.silenceLoops();
    }
  }

  public setBossMode(boss: boolean) {
    if (this.playing) this.mode = boss ? 'boss' : 'stage';
  }

  public updateContinuous(speedRatio: number, driftIntensity: number, turboActive: boolean, driftTier = 0) {
    if (
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.screechGain ||
      !this.screechFilter
    ) {
      return;
    }
    if (!this.playing) {
      this.silenceLoops();
      return;
    }
    const now = this.ctx.currentTime;
    const clampedSpeed = Math.max(0.15, Math.min(1.8, speedRatio));
    const baseFreq = 48 + clampedSpeed * 98 + (turboActive ? 34 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(240 + clampedSpeed * 520 + (turboActive ? 280 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.07 + clampedSpeed * 0.065 + (turboActive ? 0.04 : 0), now, 0.05);

    const screechVol = Math.max(0, Math.min(1, driftIntensity)) * (0.11 + driftTier * 0.02);
    this.screechGain.gain.setTargetAtTime(screechVol, now, 0.04);
    this.screechFilter.frequency.setTargetAtTime(1260 + driftIntensity * 480 + driftTier * 140, now, 0.04);
  }

  public playUiSelect() {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(540, now);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.052);
  }

  public playUiConfirm() {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.085);
    });
  }

  public playUpgrade() {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playDenied() {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.linearRampToValueAtTime(118, now + 0.15);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playGunshot() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650 + Math.random() * 520, now);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, 0.055);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.04);
    og.gain.setValueAtTime(0.058, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playRocketLaunch() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.28);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0, 0.38);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(270, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.3);
    og.gain.setValueAtTime(0.11, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.33);
  }

  public playExplosion(big = false) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const dur = big ? 0.65 : 0.34;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(big ? 1150 : 900, now);
    filter.frequency.exponentialRampToValueAtTime(88, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(big ? 0.34 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.2, dur + 0.02);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 125 : 148, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur * 0.85);
    og.gain.setValueAtTime(big ? 0.3 : 0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.9);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playAbility() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [330, 493.88, 659.25, 987.77].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.032;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playBossSiren() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.42;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.linearRampToValueAtTime(540, t + 0.19);
      osc.frequency.linearRampToValueAtTime(320, t + 0.38);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.41);
    }
  }

  public playBossPhase() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [220, 277.18, 329.63, 440].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playTurbo(tier = 1) {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const peak = 560 + tier * 140;
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(peak, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.44);
    gain.gain.setValueAtTime(0.15 + tier * 0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playBump() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playDriftBank() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playFinish() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playDefeat() {
    if (!this.ctx || !this.sfxGain || this.muted || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [330, 293.66, 246.94, 196].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.14;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  private silenceLoops() {
    if (!this.ctx || !this.engineGain || !this.screechGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, now, 0.05);
    this.screechGain.gain.setTargetAtTime(0, now, 0.04);
  }

  public dispose() {
    this.playing = false;
    this.silenceLoops();
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
