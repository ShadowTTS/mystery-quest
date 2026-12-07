type AmbienceScene = 'office' | 'city' | 'lab' | 'room' | 'none';

class NoirAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private currentScene: AmbienceScene = 'none';
  private ambienceGain: GainNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private lastTypeTickAt = 0;
  private lastFootstepAt = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          void this.ctx.suspend().catch(() => {});
        } else if (this.enabled) {
          void this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (
      typeof window.AudioContext === 'undefined' &&
      typeof (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext === 'undefined'
    ) {
      return null;
    }

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.currentScene !== 'none' && !this.ambienceSource) {
        this.startAmbienceNodes(this.currentScene);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private stopAmbienceNodes() {
    try {
      this.ambienceSource?.stop();
    } catch {
      // already stopped
    }
    try {
      this.humOsc?.stop();
    } catch {
      // already stopped
    }
    this.ambienceSource?.disconnect();
    this.ambienceFilter?.disconnect();
    this.ambienceGain?.disconnect();
    this.humOsc?.disconnect();
    this.humGain?.disconnect();

    this.ambienceSource = null;
    this.ambienceFilter = null;
    this.ambienceGain = null;
    this.humOsc = null;
    this.humGain = null;
  }

  private startAmbienceNodes(scene: AmbienceScene) {
    if (!this.ctx || !this.enabled || scene === 'none') return;
    this.stopAmbienceNodes();

    try {
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);

      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value =
        scene === 'room'
          ? 420
          : scene === 'lab'
            ? 320
            : scene === 'city'
              ? 680
              : 880;

      const gain = ctx.createGain();
      const targetVol = scene === 'room' ? 0.018 : scene === 'lab' ? 0.015 : 0.028;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.5);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.ambienceSource = source;
      this.ambienceFilter = filter;
      this.ambienceGain = gain;

      if (scene === 'room' || scene === 'lab') {
        const osc = ctx.createOscillator();
        const humGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = scene === 'lab' ? 88 : 60;
        humGain.gain.setValueAtTime(scene === 'lab' ? 0.006 : 0.004, ctx.currentTime);
        osc.connect(humGain);
        humGain.connect(ctx.destination);
        osc.start();
        this.humOsc = osc;
        this.humGain = humGain;
      }
    } catch {
      // ignore audio graph error
    }
  }

  public setAudioEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!this.ctx) return;

    if (!enabled) {
      this.stopAmbienceNodes();
      void this.ctx.suspend().catch(() => {});
    } else {
      void this.ctx.resume().catch(() => {});
      if (this.currentScene !== 'none') {
        this.startAmbienceNodes(this.currentScene);
      }
    }
  }

  public setAmbience(scene: AmbienceScene) {
    this.currentScene = scene;
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') {
      if (scene === 'none') this.stopAmbienceNodes();
      return;
    }
    if (scene === 'none') {
      this.stopAmbienceNodes();
      return;
    }
    this.startAmbienceNodes(scene);
  }

  public playUiTick() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
      gain.gain.setValueAtTime(0.022, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // ignore
    }
  }

  public playTypeTick() {
    const perfNow =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastTypeTickAt < 45) return;
    this.lastTypeTickAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1400 + Math.random() * 260, now);
      gain.gain.setValueAtTime(0.007, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.02);
    } catch {
      // ignore
    }
  }

  public playPaperFlip() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.09, ctx.sampleRate);
      const ch = buffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    } catch {
      // ignore
    }
  }

  public playContradictionSting() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const freqs = [110, 164.81, 233.08];
      for (const freq of freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.38);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, now);
        filter.frequency.exponentialRampToValueAtTime(260, now + 0.38);
        gain.gain.setValueAtTime(0.024, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.44);
      }
    } catch {
      // ignore
    }
  }

  public playClueUnlock() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const notes = [440, 587.33];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.03, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } catch {
      // ignore
    }
  }

  public playVerdictGavel(isVictory: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isVictory ? 180 : 120, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.35);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);
    } catch {
      // ignore
    }
  }

  // Per audio-design skill: randomize pitch/gain slightly to avoid repetitive SFX
  public playFootstep(surface: 'wet' | 'indoor') {
    const perfNow =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastFootstepAt < 230) return;
    this.lastFootstepAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const pitchJitter = 0.92 + Math.random() * 0.16;
      const gainJitter = 0.8 + Math.random() * 0.4;

      const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
      const ch = buffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.32));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = surface === 'wet' ? 'bandpass' : 'lowpass';
      filter.frequency.value =
        (surface === 'wet' ? 1250 : 380) * pitchJitter;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(
        (surface === 'wet' ? 0.018 : 0.022) * gainJitter,
        now
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    } catch {
      // ignore
    }
  }

  public playInspectChime() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {
      // ignore
    }
  }

  public playDoorLatch() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const latch = ctx.createOscillator();
      const latchGain = ctx.createGain();
      latch.type = 'square';
      latch.frequency.setValueAtTime(280, now);
      latch.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      latchGain.gain.setValueAtTime(0.032, now);
      latchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      latch.connect(latchGain);
      latchGain.connect(ctx.destination);
      latch.start(now);
      latch.stop(now + 0.1);

      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(110, now + 0.11);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.34);
      thudGain.gain.setValueAtTime(0.055, now + 0.11);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now + 0.11);
      thud.stop(now + 0.38);
    } catch {
      // ignore
    }
  }

  public playCutsceneSwell() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      for (const freq of [73.42, 110, 146.83]) {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, now);
        filter.frequency.linearRampToValueAtTime(620, now + 0.55);
        filter.frequency.exponentialRampToValueAtTime(160, now + 1.1);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.015, now + 0.32);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.2);
      }
    } catch {
      // ignore
    }
  }
}

export const audioEngine = new NoirAudioEngine();
