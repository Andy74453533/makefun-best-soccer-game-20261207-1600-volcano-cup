// Volcano Cup — every sound is synthesised live with WebAudio.
// No audio files ship with the game: each effect is a small oscillator or
// filtered-noise recipe, so the game stays silent on disk and loud in play.

let ctx = null;
let muted = false;

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

// Call from the first user gesture so the browser allows sound.
export function unlockAudio() {
  audioContext();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, freqEnd, type = 'sine', dur = 0.15, gain = 0.25, when = 0 }) {
  const ac = audioContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst({ dur = 0.4, gain = 0.3, freq = 1200, q = 0.8, when = 0 }) {
  const ac = audioContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

// A boot hitting the ball: low thump, harder when the kick is harder.
export function playKick(power = 0.5) {
  tone({ freq: 160, freqEnd: 55, dur: 0.12, gain: 0.15 + 0.35 * power });
  noiseBurst({ dur: 0.06, gain: 0.12 * power, freq: 900 });
}

// A pass is a softer, shorter kick.
export function playPass() {
  tone({ freq: 220, freqEnd: 90, dur: 0.08, gain: 0.18 });
}

// The ball rattling the woodwork.
export function playPost() {
  tone({ freq: 620, freqEnd: 580, type: 'triangle', dur: 0.18, gain: 0.22 });
  tone({ freq: 930, freqEnd: 900, type: 'triangle', dur: 0.12, gain: 0.1, when: 0.02 });
}

// Referee's whistle: two blasts for a goal, one long blast for full time.
export function playWhistle(blasts = 1) {
  for (let i = 0; i < blasts; i++) {
    tone({ freq: 2350, type: 'square', dur: 0.22, gain: 0.08, when: i * 0.3 });
    tone({ freq: 2480, type: 'square', dur: 0.22, gain: 0.06, when: i * 0.3 });
  }
}

// The crowd roars when the ball crosses the line.
export function playCheer() {
  noiseBurst({ dur: 1.6, gain: 0.5, freq: 800, q: 0.4 });
  noiseBurst({ dur: 1.2, gain: 0.3, freq: 1600, q: 0.5, when: 0.1 });
}

// A low air-horn swell for a goal.
export function playGoalHorn() {
  tone({ freq: 196, type: 'sawtooth', dur: 0.7, gain: 0.12 });
  tone({ freq: 262, type: 'sawtooth', dur: 0.7, gain: 0.1 });
  tone({ freq: 330, type: 'sawtooth', dur: 0.7, gain: 0.08 });
}

// Short kickoff whistle to start play.
export function playKickoff() {
  playWhistle(1);
}
