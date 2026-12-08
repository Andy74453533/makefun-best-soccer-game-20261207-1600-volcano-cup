// Volcano Cup — movement and collisions.
// The ball is a point with velocity and a height above the pitch (z): a hard
// shot lifts it, so its shadow stays on the grass while the ball itself
// draws higher. Players are circles that push the ball when they touch it.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_STOP,
  DRIBBLE_PUSH,
  GOAL_DEPTH,
  GOAL_MOUTH,
  KICK_RANGE,
  PITCH_H,
  PITCH_W,
  PLAYER_ACCEL,
  PLAYER_MAX_SPEED,
  PLAYER_RADIUS,
  SPRINT_MULTIPLIER,
  STAMINA_DRAIN,
  STAMINA_REGEN,
} from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// A fresh ball at the centre spot, still.
export function newBall() {
  return { x: PITCH_W / 2, y: PITCH_H / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null };
}

// One physics step for the ball: friction, height arc, walls and goal mouths.
// Returns 'blaze' | 'tide' when a goal is scored, else null.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a shot's upward velocity falls back to the grass under gravity.
  ball.z += ball.vz * dt;
  ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const drag = Math.pow(BALL_FRICTION, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL_STOP) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const goalTop = PITCH_H / 2 - GOAL_MOUTH / 2;
  const goalBottom = PITCH_H / 2 + GOAL_MOUTH / 2;
  const inMouth = ball.y > goalTop + BALL_RADIUS && ball.y < goalBottom - BALL_RADIUS;

  // Left goal line: Tide defends it, Blaze scores in it.
  if (ball.x - BALL_RADIUS <= 0) {
    if (inMouth && ball.x < -GOAL_DEPTH) return 'blaze';
    if (!inMouth || ball.x <= BALL_RADIUS) {
      ball.x = BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  // Right goal line: Blaze defends it, Tide scores in it.
  if (ball.x + BALL_RADIUS >= PITCH_W) {
    if (inMouth && ball.x > PITCH_W + GOAL_DEPTH) return 'tide';
    if (!inMouth || ball.x >= PITCH_W - BALL_RADIUS) {
      ball.x = PITCH_W - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  // Top and bottom touchlines always bounce.
  if (ball.y - BALL_RADIUS <= 0) {
    ball.y = BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS >= PITCH_H) {
    ball.y = PITCH_H - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

// One physics step for a player: accelerate toward a desired direction,
// clamp to the pitch (goalkeepers may step a little into their own net).
export function stepPlayer(p, move, dt) {
  const sprint = p.sprinting && p.stamina > 1;
  const top = PLAYER_MAX_SPEED * (sprint ? SPRINT_MULTIPLIER : 1);
  p.vx += move.x * PLAYER_ACCEL * dt;
  p.vy += move.y * PLAYER_ACCEL * dt;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) {
    p.vx = (p.vx / speed) * top;
    p.vy = (p.vy / speed) * top;
  }
  // Friction when no input: players stop quickly, the ball does not.
  if (move.x === 0 && move.y === 0) {
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
  }
  p.x = clamp(p.x + p.vx * dt, PLAYER_RADIUS, PITCH_W - PLAYER_RADIUS);
  p.y = clamp(p.y + p.vy * dt, PLAYER_RADIUS, PITCH_H - PLAYER_RADIUS);
  if (move.x !== 0 || move.y !== 0) p.facing = Math.atan2(move.y, move.x);
  if (sprint && speed > 40) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  p.sprinting = sprint;
}

// Keep two players from overlapping: push each half the overlap apart.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// A player touching the ball dribbles it: the ball sticks just ahead of them
// and inherits a nudge in their facing direction. Returns true on contact.
export function dribbleTouch(player, ball, dt) {
  const d = dist(player.x, player.y, ball.x, ball.y);
  if (d > PLAYER_RADIUS + BALL_RADIUS + 4 || ball.z > 26) return false;
  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  const speed = Math.hypot(player.vx, player.vy);
  const targetX = player.x + fx * (PLAYER_RADIUS + BALL_RADIUS + 1);
  const targetY = player.y + fy * (PLAYER_RADIUS + BALL_RADIUS + 1);
  ball.x += (targetX - ball.x) * Math.min(1, 14 * dt);
  ball.y += (targetY - ball.y) * Math.min(1, 14 * dt);
  ball.vx = fx * Math.max(speed, DRIBBLE_PUSH * 0.55);
  ball.vy = fy * Math.max(speed, DRIBBLE_PUSH * 0.55);
  ball.owner = player;
  return true;
}

// Is this player close enough to strike the ball right now?
export function canKick(player, ball) {
  return ball.z < 30 && dist(player.x, player.y, ball.x, ball.y) <= KICK_RANGE + BALL_RADIUS;
}
