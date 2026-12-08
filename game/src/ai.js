// Volcano Cup — the brains of the nine players you do not control.
// Every AI player has a role and a home spot in its formation. The closest
// outfield player to the ball presses it; the rest hold shape, make runs, or
// drop back. Goalkeepers guard their line and rush a ball that gets close.

import { FORMATION, GOAL_MOUTH, PITCH_H, PITCH_W, PLAYER_RADIUS } from './config.js';
import { clamp, dist } from './physics.js';

function homeSpot(player, attackDir) {
  const spot = FORMATION[player.slot];
  const x = attackDir === 1 ? spot.x * PITCH_W : PITCH_W - spot.x * PITCH_W;
  return { x, y: spot.y * PITCH_H };
}

function seek(player, tx, ty, strength = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0 };
  return { x: (dx / d) * strength, y: (dy / d) * strength };
}

// Where a player should stand when their team has the ball: push up the
// pitch, spread wide, offer a passing lane.
function attackingSpot(player, ball, attackDir) {
  const spot = homeSpot(player, attackDir);
  const push = 90;
  return {
    x: clamp(spot.x + attackDir * push, PLAYER_RADIUS, PITCH_W - PLAYER_RADIUS),
    y: clamp(spot.y + (ball.y - PITCH_H / 2) * 0.25, PLAYER_RADIUS, PITCH_H - PLAYER_RADIUS),
  };
}

// Decide one AI player's movement for this frame. `controlled` is the
// human's player (skipped), `ball` the ball, `all` every player on the pitch.
export function aiMove(player, ball, all, controlled) {
  if (player === controlled) return { x: 0, y: 0 };
  const team = player.team;
  const attackDir = team.attackDir;
  const goalX = attackDir === 1 ? PITCH_W : 0;
  const ownGoalX = attackDir === 1 ? 0 : PITCH_W;

  // Goalkeeper: stay on the line between the posts, shuffle with the ball,
  // and charge out when it comes within reach.
  if (player.role === 'GK') {
    const ballNear = dist(ball.x, ball.y, ownGoalX, PITCH_H / 2) < 190;
    if (ballNear && ball.owner?.team !== team) {
      return seek(player, ball.x, ball.y, 1);
    }
    const gx = ownGoalX + (attackDir === 1 ? 26 : -26);
    const gy = clamp(PITCH_H / 2 + (ball.y - PITCH_H / 2) * 0.35, PITCH_H / 2 - GOAL_MOUTH / 2 + 10, PITCH_H / 2 + GOAL_MOUTH / 2 - 10);
    return seek(player, gx, gy, 0.9);
  }

  const myTeam = all.filter((p) => p.team === team && p.role !== 'GK');
  const ballOwner = ball.owner;
  const weHaveIt = ballOwner && ballOwner.team === team;
  const loose = !ballOwner;

  // The nearest outfield teammate presses a loose ball or an opponent's ball.
  const closest = myTeam.reduce((best, p) =>
    dist(p.x, p.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? p : best, myTeam[0]);
  if (player === closest && (!weHaveIt || loose)) {
    // Press, but cut off the lane to our goal rather than running straight in.
    const laneX = ball.x + (ownGoalX - ball.x) * 0.08;
    const laneY = ball.y + (PITCH_H / 2 - ball.y) * 0.08;
    const toBall = seek(player, ball.x, ball.y, 1);
    const toLane = seek(player, laneX, laneY, 0.5);
    return { x: toBall.x * 0.7 + toLane.x * 0.3, y: toBall.y * 0.7 + toLane.y * 0.3 };
  }

  // The ball carrier's AI teammate (only the CPU side) dribbles at goal.
  if (ballOwner === player) {
    const targetY = PITCH_H / 2 + (player.y > PITCH_H / 2 ? -40 : 40) * 0.3;
    return seek(player, goalX, targetY, 1);
  }

  // Everyone else: hold shape, pushing up when we attack.
  if (weHaveIt) {
    const spot = attackingSpot(player, ball, attackDir);
    return seek(player, spot.x, spot.y, 0.75);
  }
  const spot = homeSpot(player, attackDir);
  // Drop a little deeper when defending, tracking the ball's height.
  const defendY = clamp(spot.y + (ball.y - PITCH_H / 2) * 0.3, PLAYER_RADIUS, PITCH_H - PLAYER_RADIUS);
  return seek(player, spot.x, defendY, 0.8);
}

// Pick the best teammate to receive a pass: the one most open toward the
// attacking goal, preferring the direction the passer is facing.
export function pickPassTarget(passer, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const forward = (dx * Math.cos(passer.facing) + dy * Math.sin(passer.facing)) / d;
    const towardGoal = ((mate.x - passer.x) * passer.team.attackDir) / d;
    const score = forward * 1.2 + towardGoal * 0.8 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// The CPU side decides when to shoot: close enough, roughly facing the goal,
// and with a lane that is not fully blocked.
export function shouldCpuShoot(player, ball, opponents) {
  const goalX = player.team.attackDir === 1 ? PITCH_W : 0;
  const dGoal = dist(player.x, player.y, goalX, PITCH_H / 2);
  if (dGoal > 320) return false;
  const facingGoal = Math.abs(Math.atan2(PITCH_H / 2 - player.y, goalX - player.x) - player.facing) < 0.9;
  if (!facingGoal) return false;
  // A defender standing on the shooting lane blocks the shot.
  for (const opp of opponents) {
    const between = (opp.x - player.x) * (goalX - player.x) > 0 &&
      Math.abs(opp.x - player.x) < Math.abs(goalX - player.x);
    if (between && Math.abs(opp.y - (player.y + (PITCH_H / 2 - player.y) * 0.5)) < 60) return false;
  }
  return true;
}
