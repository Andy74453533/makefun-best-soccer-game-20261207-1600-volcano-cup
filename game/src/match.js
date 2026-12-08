// Volcano Cup — the match itself: state machine, clock, goals, switching.
// States: title -> countdown -> play -> goal -> countdown -> play ...
// -> fulltime. The human always controls a Merapi Blaze outfield player;
// control passes to the Blaze player nearest the ball.

import {
  BALL_RADIUS,
  FORMATION,
  GOAL_MOUTH,
  MATCH_SECONDS,
  MAX_SHOT_POWER,
  PASS_SPEED,
  PITCH_H,
  PITCH_W,
  PLAYER_NUMBERS,
  PLAYER_RADIUS,
  TACKLE_COOLDOWN,
  TEAMS,
} from './config.js';
import { aiMove, pickPassTarget, shouldCpuShoot } from './ai.js';
import { canKick, clamp, dist, dribbleTouch, newBall, separatePlayers, stepBall, stepPlayer } from './physics.js';
import { playCheer, playGoalHorn, playKick, playKickoff, playPass, playPost, playWhistle } from './audio.js';

export const STATES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

function makePlayer(team, slot) {
  const spot = FORMATION[slot];
  const x = team.attackDir === 1 ? spot.x * PITCH_W : PITCH_W - spot.x * PITCH_W;
  return {
    team,
    slot,
    role: spot.role,
    number: PLAYER_NUMBERS[slot],
    x,
    y: spot.y * PITCH_H,
    vx: 0,
    vy: 0,
    facing: team.attackDir === 1 ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    tackleAt: -10,
  };
}

export class Match {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = STATES.TITLE;
    this.stateTime = 0;
    this.clock = MATCH_SECONDS;
    this.score = { blaze: 0, tide: 0 };
    this.lastScorer = null;
    this.scorers = [];
    this.ball = newBall();
    this.players = [];
    for (const team of [TEAMS.blaze, TEAMS.tide]) {
      for (let slot = 0; slot < 5; slot++) this.players.push(makePlayer(team, slot));
    }
    this.controlled = this.players.find((p) => p.team === TEAMS.blaze && p.role === 'FW');
    this.message = '';
    this.messageTime = 0;
    this.shotCharge = 0;
    this.goalFlash = 0;
  }

  get blazePlayers() {
    return this.players.filter((p) => p.team === TEAMS.blaze);
  }

  get tidePlayers() {
    return this.players.filter((p) => p.team === TEAMS.tide);
  }

  startMatch() {
    this.reset();
    this.state = STATES.COUNTDOWN;
    this.stateTime = 0;
    playKickoff();
  }

  // Put everyone back on their formation spots for a kickoff. The team that
  // just conceded gets the ball at the centre spot.
  setupKickoff(concededTeam) {
    for (const p of this.players) {
      const spot = FORMATION[p.slot];
      p.x = p.team.attackDir === 1 ? spot.x * PITCH_W : PITCH_W - spot.x * PITCH_W;
      p.y = spot.y * PITCH_H;
      p.vx = 0;
      p.vy = 0;
      p.facing = p.team.attackDir === 1 ? 0 : Math.PI;
    }
    this.ball = newBall();
    const kickoffTaker = this.players.find(
      (p) => p.team === concededTeam && p.role === 'FW',
    );
    this.ball.x = PITCH_W / 2 - concededTeam.attackDir * 24;
    this.ball.owner = kickoffTaker;
    this.controlled = this.blazePlayers
      .filter((p) => p.role !== 'GK')
      .reduce((best, p) => (dist(p.x, p.y, this.ball.x, this.ball.y) < dist(best.x, best.y, this.ball.x, this.ball.y) ? p : best));
    this.state = STATES.COUNTDOWN;
    this.stateTime = 0;
  }

  // The human's controlled player is always the Blaze outfielder nearest
  // the ball (goalkeeper excluded, so the keeper stays AI).
  switchControl() {
    if (this.state !== STATES.PLAY) return;
    const candidates = this.blazePlayers.filter((p) => p.role !== 'GK');
    const nearest = candidates.reduce((best, p) =>
      dist(p.x, p.y, this.ball.x, this.ball.y) < dist(best.x, best.y, this.ball.x, this.ball.y) ? p : best);
    if (nearest !== this.controlled) this.controlled = nearest;
  }

  shoot(player, charge) {
    const goalX = player.team.attackDir === 1 ? PITCH_W : 0;
    const aimY = PITCH_H / 2 + (Math.random() - 0.5) * (GOAL_MOUTH * 0.55);
    const dx = goalX - this.ball.x;
    const dy = aimY - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = 380 + charge * MAX_SHOT_POWER * 0.75;
    this.ball.vx = (dx / d) * power;
    this.ball.vy = (dy / d) * power;
    this.ball.vz = 140 + charge * 260; // a charged shot rises off the grass
    this.ball.owner = null;
    playKick(charge);
  }

  passBall(player, targetX, targetY) {
    const dx = targetX - this.ball.x;
    const dy = targetY - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    this.ball.vx = (dx / d) * PASS_SPEED;
    this.ball.vy = (dy / d) * PASS_SPEED;
    this.ball.vz = 0;
    this.ball.owner = null;
    playPass();
  }

  passToTeammate(player) {
    const mates = this.players.filter((p) => p.team === player.team);
    const target = pickPassTarget(player, mates);
    if (!target) return;
    this.passBall(player, target.x, target.y);
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam.id] += 1;
    this.lastScorer = scoringTeam;
    this.scorers.push({ team: scoringTeam.id, at: MATCH_SECONDS - this.clock });
    this.state = STATES.GOAL;
    this.stateTime = 0;
    this.goalFlash = 1;
    playCheer();
    playGoalHorn();
    playWhistle(2);
  }

  update(dt, input) {
    this.time = (this.time ?? 0) + dt;
    this.stateTime += dt;
    if (this.messageTime > 0) this.messageTime -= dt;
    if (this.goalFlash > 0) this.goalFlash = Math.max(0, this.goalFlash - dt * 0.6);

    if (this.state === STATES.TITLE) {
      if (input.startPressed) this.startMatch();
      return;
    }
    if (this.state === STATES.FULLTIME) {
      if (input.restartPressed) this.startMatch();
      return;
    }
    if (this.state === STATES.COUNTDOWN) {
      if (this.stateTime >= 1.1) {
        this.state = STATES.PLAY;
        this.stateTime = 0;
      }
      return;
    }
    if (this.state === STATES.GOAL) {
      // Let the celebration breathe, then kick off again (or end the match).
      if (this.stateTime >= 2.6) {
        if (this.clock <= 0) this.endMatch();
        else this.setupKickoff(this.lastScorer === TEAMS.blaze ? TEAMS.tide : TEAMS.blaze);
      }
      return;
    }

    // ---- PLAY ----
    // `input` arrives already consumed by the main loop: one-shot flags are
    // plain fields on it, movement is a function, charge is a function.
    this.clock = Math.max(0, this.clock - dt);
    const events = input;

    // Human control: move, sprint, charge a shot, pass.
    const me = this.controlled;
    const move = input.moveVector();
    me.sprinting = input.sprinting;
    stepPlayer(me, move, dt);
    this.shotCharge = input.shootCharge();
    if (events.shootReleased && canKick(me, this.ball)) {
      this.shoot(me, this.shotCharge);
    } else if (events.passPressed && canKick(me, this.ball)) {
      this.passToTeammate(me);
    } else if (events.clickPass && canKick(me, this.ball)) {
      this.passBall(me, events.clickPass.x, events.clickPass.y);
    }

    // CPU players: AI movement, plus shots and passes for the Tide carrier.
    for (const p of this.players) {
      if (p === me) continue;
      const mv = aiMove(p, this.ball, this.players, me);
      p.sprinting = false;
      stepPlayer(p, mv, dt);
      if (p.team === TEAMS.tide && this.ball.owner === p) {
        const opponents = this.blazePlayers;
        if (shouldCpuShoot(p, this.ball, opponents)) {
          this.shoot(p, 0.35 + Math.random() * 0.5);
        } else if (Math.random() < dt * 0.25) {
          this.passToTeammate(p);
        }
      }
    }

    separatePlayers(this.players);

    // The ball follows whoever dribbles it; otherwise it flies free.
    if (this.ball.owner) {
      const owner = this.ball.owner;
      if (!dribbleTouch(owner, this.ball, dt)) this.ball.owner = null;
      // A defender stepping into the carrier steals it.
      for (const p of this.players) {
        if (p.team === owner.team || p === owner) continue;
        if (dist(p.x, p.y, this.ball.x, this.ball.y) < PLAYER_RADIUS + BALL_RADIUS &&
            this.time - p.tackleAt > TACKLE_COOLDOWN) {
          p.tackleAt = this.time;
          this.ball.owner = p;
          playKick(0.25);
          break;
        }
      }
    }
    // Loose ball: anyone running into it takes possession.
    if (!this.ball.owner) {
      for (const p of this.players) {
        if (dribbleTouch(p, this.ball, dt)) break;
      }
    }

    const scorer = stepBall(this.ball, dt);
    if (scorer) {
      this.onGoal(TEAMS[scorer]);
      return;
    }
    // Rattling the woodwork is worth a sound, not a goal.
    if ((this.ball.x <= BALL_RADIUS + 2 || this.ball.x >= PITCH_W - BALL_RADIUS - 2) &&
        Math.abs(this.ball.vx) > 200) {
      playPost();
    }

    if (this.clock <= 0) {
      this.endMatch();
      return;
    }
    this.switchControl();
  }

  endMatch() {
    this.state = STATES.FULLTIME;
    this.stateTime = 0;
    playWhistle(3);
  }

  // "01:23" style clock for the scoreboard.
  clockText() {
    const total = Math.ceil(this.clock);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  resultText() {
    const b = this.score.blaze;
    const t = this.score.tide;
    if (b > t) return 'MERAPI BLAZE WIN THE VOLCANO CUP!';
    if (t > b) return 'RINJANI TIDE WIN THE VOLCANO CUP!';
    return 'A DERBY DRAW — HONOURS EVEN!';
  }
}
