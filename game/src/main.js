// Volcano Cup — the entry point: game loop, HUD wiring and screenshot scenes.
// The loop runs at the display's refresh rate with a fixed physics step; the
// scoreboard, clock and stamina bar live in the DOM above the canvas so they
// stay crisp at any window size.

import { PITCH_H, PITCH_W } from './config.js';
import { Input } from './input.js';
import { Match, STATES } from './match.js';
import { Renderer } from './render.js';
import { toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('pitch');
canvas.width = PITCH_W;
canvas.height = PITCH_H;

const match = new Match();
const renderer = new Renderer(canvas);
const input = new Input(canvas);

const scoreEl = document.getElementById('score');
const clockEl = document.getElementById('clock');
const staminaFill = document.getElementById('stamina-fill');
const chargeFill = document.getElementById('charge-fill');
const startBtn = document.getElementById('start-btn');
const muteBtn = document.getElementById('mute-btn');

startBtn.addEventListener('click', () => {
  unlockAudio();
  if (match.state === STATES.TITLE || match.state === STATES.FULLTIME) match.startMatch();
});
muteBtn.addEventListener('click', () => {
  const muted = toggleMute();
  muteBtn.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
});
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

// The HUD mirrors the match every frame: score, clock, stamina and charge.
function updateHud() {
  scoreEl.textContent = `${match.score.blaze} — ${match.score.tide}`;
  clockEl.textContent = match.clockText();
  staminaFill.style.width = `${match.controlled.stamina}%`;
  staminaFill.style.background = match.controlled.stamina < 25 ? '#e8491d' : '#ffd23f';
  chargeFill.style.width = `${Math.min(input.shootCharge(), 1) * 100}%`;
  startBtn.style.display = match.state === STATES.TITLE || match.state === STATES.FULLTIME ? '' : 'none';
}

// Confetti and crowd jump fire once, when the state first becomes GOAL.
let lastState = match.state;
function watchForGoals() {
  if (match.state === STATES.GOAL && lastState !== STATES.GOAL) {
    renderer.burstGoal(match.lastScorer);
  }
  lastState = match.state;
}

// ---- Screenshot scenes -------------------------------------------------
// ?shot=start|play|goal|end stages a deterministic moment of the game for
// the screenshots: real renders of this code, frozen at one frame.
function stageScene(name) {
  if (name === 'play') {
    match.startMatch();
    match.state = STATES.PLAY;
    match.clock = 73;
    match.score = { blaze: 1, tide: 0 };
    const b = match.ball;
    b.x = 610; b.y = 295; b.vx = 120; b.vy = -40;
    b.owner = match.controlled;
    match.controlled.x = 585; match.controlled.y = 300;
    match.controlled.facing = 0.1;
    const tide = match.tidePlayers;
    tide[1].x = 660; tide[1].y = 260;
    tide[2].x = 640; tide[2].y = 350;
    tide[3].x = 700; tide[3].y = 300;
    tide[4].x = 560; tide[4].y = 210;
    const blaze = match.blazePlayers;
    blaze[1].x = 480; blaze[1].y = 220;
    blaze[2].x = 470; blaze[2].y = 380;
    blaze[3].x = 520; blaze[3].y = 430;
  } else if (name === 'goal') {
    match.startMatch();
    match.state = STATES.GOAL;
    match.stateTime = 0.9;
    match.clock = 41;
    match.score = { blaze: 2, tide: 1 };
    match.lastScorer = match.blazePlayers[0].team;
    match.ball.x = PITCH_W - 10;
    match.ball.y = PITCH_H / 2;
    renderer.burstGoal(match.lastScorer);
  } else if (name === 'end') {
    match.startMatch();
    match.clock = 0;
    match.score = { blaze: 3, tide: 2 };
    match.endMatch();
  }
  // 'start' needs nothing: the title screen is the fresh match's state.
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageScene(shot);
  renderer.draw(match, 0);
  updateHud();
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1; // a tab that slept must not fast-forward the match
    acc += dt;
    while (acc >= STEP) {
      const events = input.consume();
      if (events.mutePressed) {
        const muted = toggleMute();
        muteBtn.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
      }
      // Feed one-shot events back through a single object the match reads.
      match.update(STEP, {
        ...events,
        moveVector: () => input.moveVector(),
        get sprinting() { return input.sprinting; },
        shootCharge: () => input.shootCharge(),
      });
      acc -= STEP;
    }
    watchForGoals();
    renderer.draw(match, dt);
    updateHud();
  }
  requestAnimationFrame(frame);
}
