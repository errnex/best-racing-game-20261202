// audio.js — every sound is synthesized with WebAudio. No audio files.
// One job: engine hum, skid, countdown beeps and the finish fanfare.

export function createAudio() {
  const a = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    noiseGain: null,
    muted: false,
    started: false,
  };

  a.init = function init() {
    if (a.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      a.ctx = new Ctx();
      a.master = a.ctx.createGain();
      a.master.gain.value = 0.5;
      a.master.connect(a.ctx.destination);

      // Engine: two detuned saws through a low-pass, pitch follows speed.
      a.engineGain = a.ctx.createGain();
      a.engineGain.gain.value = 0;
      const filter = a.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      a.engineOsc = a.ctx.createOscillator();
      a.engineOsc.type = 'sawtooth';
      a.engineOsc.frequency.value = 70;
      a.engineOsc2 = a.ctx.createOscillator();
      a.engineOsc2.type = 'sawtooth';
      a.engineOsc2.frequency.value = 72;
      a.engineOsc.connect(filter);
      a.engineOsc2.connect(filter);
      filter.connect(a.engineGain);
      a.engineGain.connect(a.master);
      a.engineOsc.start();
      a.engineOsc2.start();

      // Skid: looped white noise, gain driven by drifting.
      const len = a.ctx.sampleRate * 1;
      const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = a.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = a.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1200;
      a.noiseGain = a.ctx.createGain();
      a.noiseGain.gain.value = 0;
      noise.connect(bp);
      bp.connect(a.noiseGain);
      a.noiseGain.connect(a.master);
      noise.start();
      a.started = true;
    } catch (e) {
      a.started = false;
    }
  };

  a.setEngine = function setEngine(speedPercent, racing) {
    if (!a.started || !a.ctx) return;
    const f = 55 + speedPercent * 190 + (racing ? 0 : 0);
    a.engineOsc.frequency.setTargetAtTime(f, a.ctx.currentTime, 0.05);
    a.engineOsc2.frequency.setTargetAtTime(f * 1.01 + 3, a.ctx.currentTime, 0.05);
    a.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedPercent * 0.09 : 0.0, a.ctx.currentTime, 0.1);
  };

  a.setSkid = function setSkid(on) {
    if (!a.started || !a.ctx) return;
    a.noiseGain.gain.setTargetAtTime(on ? 0.08 : 0, a.ctx.currentTime, 0.05);
  };

  a.beep = function beep(freq, dur, when = 0) {
    if (!a.started || !a.ctx) return;
    const t0 = a.ctx.currentTime + when;
    const o = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(a.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  };

  a.countdown = function countdown() {
    a.beep(440, 0.16, 0);
    a.beep(440, 0.16, 0.6);
    a.beep(440, 0.16, 1.2);
    a.beep(880, 0.4, 1.8);
  };

  a.fanfare = function fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => a.beep(f, 0.22, i * 0.16));
  };

  a.toggleMute = function toggleMute() {
    a.muted = !a.muted;
    if (a.master) a.master.gain.value = a.muted ? 0 : 0.5;
    return a.muted;
  };

  return a;
}
