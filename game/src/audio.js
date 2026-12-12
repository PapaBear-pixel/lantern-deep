// All sound is synthesised with WebAudio: soft stone footsteps, a brass
// key's chime, the grind of a door, brazier fire, and the exit's bell.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  const ac = audio();
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

function noise(seconds, { gain = 0.08, freq = 800, delay = 0 } = {}) {
  const ac = audio();
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  step() { noise(0.07, { gain: 0.035, freq: 420 }); },
  bump() { tone(82, 0.09, { type: 'triangle', gain: 0.07 }); },
  chalk() { noise(0.12, { gain: 0.05, freq: 2600 }); },
  key() { tone(1568, 0.35, { gain: 0.1 }); tone(2093, 0.5, { gain: 0.08, delay: 0.09 }); },
  doorLocked() { tone(196, 0.16, { type: 'square', gain: 0.045 }); tone(185, 0.2, { type: 'square', gain: 0.04, delay: 0.13 }); },
  doorOpen() {
    noise(0.7, { gain: 0.1, freq: 300 });
    tone(98, 0.7, { type: 'sawtooth', gain: 0.05, slideTo: 65 });
    tone(1319, 0.4, { gain: 0.07, delay: 0.55 });
  },
  brazier() { noise(0.8, { gain: 0.09, freq: 900 }); tone(523, 0.5, { gain: 0.05, delay: 0.1 }); },
  lowOil() { tone(880, 0.18, { gain: 0.06 }); tone(880, 0.18, { gain: 0.06, delay: 0.24 }); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.9, { gain: 0.1, delay: i * 0.14 }));
    tone(1319, 1.4, { gain: 0.07, delay: 0.6 });
  },
  lose() { tone(392, 1.1, { type: 'triangle', gain: 0.1, slideTo: 196 }); noise(1.0, { gain: 0.05, freq: 500 }); },
  click() { tone(1047, 0.08, { gain: 0.05 }); },
};
