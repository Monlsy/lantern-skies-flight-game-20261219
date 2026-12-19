// All sound is synthesised with WebAudio — no audio files, no network. The
// engine is a pair of detuned saws through a low-pass filter whose pitch and
// growl follow the throttle; wind is filtered noise that rises with airspeed.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Browsers only allow audio after a user gesture, so the context is built
  // lazily on the first key press or click.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);

    // Engine: two saws a few cents apart beat like a real prop.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.oscA = ctx.createOscillator();
    this.oscB = ctx.createOscillator();
    this.oscA.type = 'sawtooth';
    this.oscB.type = 'square';
    this.oscA.frequency.value = 55;
    this.oscB.frequency.value = 110.7;
    this.oscA.connect(this.engineFilter);
    this.oscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.oscA.start();
    this.oscB.start();

    // Wind: looping white noise through a band-pass.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = buffer;
    this.windSource.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windSource.start();
  }

  update(throttle, speed, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = running ? 0.25 + throttle * 0.75 : 0;
    this.oscA.frequency.setTargetAtTime(48 + rpm * 92, t, 0.08);
    this.oscB.frequency.setTargetAtTime(97 + rpm * 186, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + rpm * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(Math.min(0.11, speed * 0.0016), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(480 + speed * 11, t, 0.15);
  }

  tone(freq, when, dur, type = 'sine', gain = 0.12) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  // A bright two-note lantern chime; a centred ring adds a third sparkle note.
  ring(centred) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(880, t, 0.5, 'sine', 0.14);
    this.tone(1318.5, t + 0.09, 0.6, 'sine', 0.12);
    if (centred) this.tone(1760, t + 0.18, 0.7, 'triangle', 0.1);
  }

  warning() {
    if (!this.ctx) return;
    this.tone(1560, this.ctx.currentTime, 0.14, 'square', 0.045);
  }

  thud(hard) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(hard ? 58 : 84, t, hard ? 0.7 : 0.3, 'sine', hard ? 0.3 : 0.16);
    if (hard) this.tone(41, t + 0.05, 0.9, 'triangle', 0.24);
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.14, 0.65, 'triangle', 0.13));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
}
