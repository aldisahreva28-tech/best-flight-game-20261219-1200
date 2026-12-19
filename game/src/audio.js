// Generated WebAudio: engine hum tied to throttle, wind rush, ring chime, stall
// warble, touchdown thud. No audio files, nothing loaded. Starts on first gesture.
export class FlightAudio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.master = ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(ctx.destination);
      // Engine: two detuned saws through a low-pass, pitch follows throttle.
      this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
      this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
      this.oscA.connect(filter); this.oscB.connect(filter);
      filter.connect(this.engineGain); this.engineGain.connect(this.master);
      this.oscA.start(); this.oscB.start();
      // Wind: looped filtered noise, level follows airspeed.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; data[i] = last * 3.2; }
      this.wind = ctx.createBufferSource(); this.wind.buffer = buffer; this.wind.loop = true;
      const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      this.wind.connect(windFilter); windFilter.connect(this.windGain); this.windGain.connect(this.master);
      this.wind.start();
    } catch { this.ctx = null; }
  }
  update(throttle, speed, stalled, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 52 + throttle * 88;
    this.oscA.frequency.setTargetAtTime(base, t, 0.08);
    this.oscB.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying && !this.muted ? 0.05 + throttle * 0.10 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying && !this.muted ? Math.min(0.16, speed / 700) : 0, t, 0.15);
    if (stalled && flying && !this.muted && (!this.lastWarn || t - this.lastWarn > 0.55)) {
      this.lastWarn = t; this.tone(880, 0.12, 'square', 0.05);
    }
  }
  tone(freq, seconds, type = 'sine', gain = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }
  ring() { this.tone(1046, 0.35, 'sine', 0.14); this.tone(1568, 0.45, 'sine', 0.11, 0.09); }
  touchdown(grade) {
    this.tone(grade === 'greased' ? 196 : 110, 0.28, 'triangle', 0.18);
    if (grade === 'greased') { this.tone(784, 0.3, 'sine', 0.1, 0.12); this.tone(1175, 0.4, 'sine', 0.1, 0.22); }
  }
  crash() { this.tone(64, 0.8, 'sawtooth', 0.22); this.tone(48, 1.0, 'triangle', 0.2, 0.08); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.13, i * 0.14)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
