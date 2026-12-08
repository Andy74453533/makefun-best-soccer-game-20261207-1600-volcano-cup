// Volcano Cup — everything the eye sees, drawn on one canvas.
// The pitch is mowed in stripes, ringed by a crowd that bounces when a goal
// goes in; players are shirt-coloured discs with numbers, the ball casts a
// shadow on the grass and lifts off it when a shot rises.

import { BALL_RADIUS, GOAL_DEPTH, GOAL_MOUTH, PITCH_H, PITCH_W, PLAYER_RADIUS, TEAMS } from './config.js';
import { STATES } from './match.js';

// One confetti piece or grass kick-up: position, velocity, life, colour.
function makeParticle(x, y, color, spread = 260) {
  const a = Math.random() * Math.PI * 2;
  const sp = 60 + Math.random() * spread;
  return {
    x, y,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp - 120,
    life: 0.9 + Math.random() * 0.7,
    age: 0,
    color,
    size: 3 + Math.random() * 4,
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.crowd = this.seedCrowd();
    this.time = 0;
  }

  // The stands: rows of tiny supporters around the pitch, each with a home
  // colour and a random bounce phase for the goal celebration.
  seedCrowd() {
    const dots = [];
    let seed = 20261207;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const colors = ['#ffd23f', '#e8491d', '#0e7c86', '#ffffff', '#ff8fa3', '#7ec8e3'];
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 260; i++) {
        dots.push({
          x: 20 + rand() * (PITCH_W - 40),
          y: side === 0 ? 12 + rand() * 26 : PITCH_H - 38 + rand() * 26,
          color: colors[Math.floor(rand() * colors.length)],
          phase: rand() * Math.PI * 2,
          speed: 6 + rand() * 5,
        });
      }
    }
    return dots;
  }

  burstGoal(team) {
    const cx = team.attackDir === 1 ? PITCH_W - 40 : 40;
    const colors = [team.shirt, team.trim, '#ffffff', '#ffd23f'];
    for (let i = 0; i < 130; i++) {
      const p = makeParticle(cx, PITCH_H / 2 + (Math.random() - 0.5) * GOAL_MOUTH, colors[i % colors.length], 420);
      this.particles.push(p);
    }
  }

  burstKick(x, y) {
    for (let i = 0; i < 8; i++) {
      this.particles.push(makeParticle(x, y, '#7ec850', 90));
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
  }

  draw(match, dt) {
    this.time += dt;
    const c = this.ctx;
    this.updateParticles(dt);
    this.drawStands(c, match);
    this.drawPitch(c);
    this.drawGoals(c);
    this.drawPlayers(c, match);
    this.drawBall(c, match);
    this.drawParticles(c);
    this.drawBanners(c, match);
  }

  drawStands(c, match) {
    // Dark stands above and below the pitch.
    c.fillStyle = '#12261a';
    c.fillRect(0, 0, PITCH_W, PITCH_H);
    const jumping = match.state === STATES.GOAL ? 1 : 0;
    for (const dot of this.crowd) {
      const bounce = jumping ? Math.abs(Math.sin(this.time * dot.speed + dot.phase)) * 10 : Math.sin(this.time * 1.4 + dot.phase) * 1.2;
      c.fillStyle = dot.color;
      c.beginPath();
      c.arc(dot.x, dot.y - bounce, 3.4, 0, Math.PI * 2);
      c.fill();
    }
    // Advertising boards between the stands and the grass.
    c.fillStyle = '#0b1f14';
    c.fillRect(0, 42, PITCH_W, 8);
    c.fillRect(0, PITCH_H - 50, PITCH_W, 8);
  }

  drawPitch(c) {
    const top = 50;
    const h = PITCH_H - 100;
    // Mowing stripes, alternating light and dark green.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      c.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      c.fillRect((PITCH_W / stripes) * i, top, PITCH_W / stripes + 1, h);
    }
    const line = (x1, y1, x2, y2) => {
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
    };
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 2.5;
    // Boundary, halfway line and centre circle.
    c.strokeRect(0, top, PITCH_W, h);
    line(PITCH_W / 2, top, PITCH_W / 2, top + h);
    c.beginPath();
    c.arc(PITCH_W / 2, top + h / 2, 62, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(PITCH_W / 2, top + h / 2, 4, 0, Math.PI * 2);
    c.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const dir of [1, -1]) {
      const x0 = dir === 1 ? 0 : PITCH_W;
      const s = dir;
      c.strokeRect(Math.min(x0, x0 + s * 132), top + h / 2 - 110, 132, 220);
      c.strokeRect(Math.min(x0, x0 + s * 52), top + h / 2 - 62, 52, 124);
      c.beginPath();
      c.arc(x0 + s * 92, top + h / 2, 3.5, 0, Math.PI * 2);
      c.fill();
      // Corner arcs.
      c.beginPath();
      c.arc(x0, dir === 1 ? top : top + h, 14, dir === 1 ? 0 : -Math.PI / 2, dir === 1 ? Math.PI / 2 : Math.PI);
      c.stroke();
      c.beginPath();
      c.arc(x0, dir === 1 ? top + h : top, 14, dir === 1 ? -Math.PI / 2 : Math.PI, dir === 1 ? 0 : Math.PI / 2);
      c.stroke();
    }
  }

  drawGoals(c) {
    const top = 50;
    const midY = top + (PITCH_H - 100) / 2;
    const half = GOAL_MOUTH / 2;
    for (const [gx, dir] of [[0, 1], [PITCH_W, -1]]) {
      // Net: a pale mesh box sticking out past the goal line.
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(Math.min(gx, gx - dir * GOAL_DEPTH), midY - half, GOAL_DEPTH, GOAL_MOUTH);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 3;
      c.strokeRect(Math.min(gx, gx - dir * GOAL_DEPTH), midY - half, GOAL_DEPTH, GOAL_MOUTH);
      // Posts and crossbar.
      c.fillStyle = '#ffffff';
      c.fillRect(gx - 3, midY - half - 3, 6, 6);
      c.fillRect(gx - 3, midY + half - 3, 6, 6);
      // Net mesh.
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        const y = midY - half + (GOAL_MOUTH / 5) * i;
        c.beginPath();
        c.moveTo(gx - dir * GOAL_DEPTH, y);
        c.lineTo(gx, y);
        c.stroke();
      }
      for (let i = 1; i < 3; i++) {
        const x = gx - dir * (GOAL_DEPTH / 3) * i;
        c.beginPath();
        c.moveTo(x, midY - half);
        c.lineTo(x, midY + half);
        c.stroke();
      }
    }
  }

  drawPlayers(c, match) {
    for (const p of match.players) {
      const isControlled = p === match.controlled && match.state === STATES.PLAY;
      // Drop shadow under the player.
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath();
      c.ellipse(p.x, p.y + PLAYER_RADIUS * 0.8, PLAYER_RADIUS, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
      c.fill();
      // Controlled player gets a pulsing ring so the eye finds them instantly.
      if (isControlled) {
        c.strokeStyle = '#ffd23f';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(p.x, p.y, PLAYER_RADIUS + 6 + Math.sin(this.time * 5) * 1.5, 0, Math.PI * 2);
        c.stroke();
      }
      // Shirt.
      c.fillStyle = p.team.shirt;
      c.beginPath();
      c.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = p.team.trim;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      c.stroke();
      // Facing tick: a small nose showing where the player runs.
      c.strokeStyle = p.team.trim;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS - 2), p.y + Math.sin(p.facing) * (PLAYER_RADIUS - 2));
      c.lineTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS + 6), p.y + Math.sin(p.facing) * (PLAYER_RADIUS + 6));
      c.stroke();
      // Shirt number.
      c.fillStyle = '#ffffff';
      c.font = 'bold 11px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(p.number), p.x, p.y + 0.5);
    }
  }

  drawBall(c, match) {
    const b = match.ball;
    // Shadow stays on the grass; the ball lifts above it as z grows.
    const lift = b.z * 0.55;
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(b.x, b.y + BALL_RADIUS * 0.7, BALL_RADIUS * (1 - Math.min(b.z / 400, 0.4)), BALL_RADIUS * 0.4, 0, 0, Math.PI * 2);
    c.fill();
    const by = b.y - lift;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#222222';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    c.stroke();
    // Pentagon patch and seams, so the ball reads at speed.
    c.fillStyle = '#222222';
    c.beginPath();
    c.arc(b.x, by, 3, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#555555';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + this.time * 2;
      c.beginPath();
      c.moveTo(b.x + Math.cos(a) * 3, by + Math.sin(a) * 3);
      c.lineTo(b.x + Math.cos(a) * (BALL_RADIUS - 1), by + Math.sin(a) * (BALL_RADIUS - 1));
      c.stroke();
    }
  }

  drawParticles(c) {
    for (const p of this.particles) {
      c.globalAlpha = Math.max(0, 1 - p.age / p.life);
      c.fillStyle = p.color;
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    c.globalAlpha = 1;
  }

  drawBanners(c, match) {
    const cx = PITCH_W / 2;
    const cy = PITCH_H / 2;
    if (match.state === STATES.TITLE) {
      c.fillStyle = 'rgba(6,26,16,0.72)';
      c.fillRect(0, 0, PITCH_W, PITCH_H);
      c.textAlign = 'center';
      c.fillStyle = '#ffd23f';
      c.font = 'bold 54px system-ui, sans-serif';
      c.fillText('VOLCANO CUP', cx, cy - 60);
      c.fillStyle = '#ffffff';
      c.font = 'bold 26px system-ui, sans-serif';
      c.fillText('Merapi Blaze  vs  Rinjani Tide', cx, cy - 16);
      c.font = '18px system-ui, sans-serif';
      c.fillStyle = '#bfefff';
      c.fillText('A two-minute derby under the volcanoes — first to the final whistle wins.', cx, cy + 22);
      c.fillStyle = '#ffffff';
      c.font = 'bold 20px system-ui, sans-serif';
      c.fillText('Press ENTER or click START to kick off', cx, cy + 66);
      c.font = '15px system-ui, sans-serif';
      c.fillStyle = '#cfe8cf';
      c.fillText('Move: WASD / arrows   •   Sprint: Shift   •   Shoot: hold & release SPACE   •   Pass: X or click the pitch', cx, cy + 96);
      return;
    }
    if (match.state === STATES.COUNTDOWN) {
      c.textAlign = 'center';
      c.fillStyle = '#ffffff';
      c.font = 'bold 44px system-ui, sans-serif';
      c.fillText('KICK OFF!', cx, cy - 40);
      return;
    }
    if (match.state === STATES.GOAL) {
      const pop = 1 + Math.sin(Math.min(match.stateTime * 6, Math.PI)) * 0.12;
      c.save();
      c.translate(cx, cy - 30);
      c.scale(pop, pop);
      c.textAlign = 'center';
      c.fillStyle = match.lastScorer.shirt;
      c.font = 'bold 64px system-ui, sans-serif';
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 8;
      c.strokeText('GOAL!', 0, 0);
      c.fillText('GOAL!', 0, 0);
      c.restore();
      c.textAlign = 'center';
      c.fillStyle = '#ffffff';
      c.font = 'bold 24px system-ui, sans-serif';
      c.fillText(`${match.lastScorer.name} score — ${match.score.blaze} : ${match.score.tide}`, cx, cy + 34);
      return;
    }
    if (match.state === STATES.FULLTIME) {
      c.fillStyle = 'rgba(6,26,16,0.78)';
      c.fillRect(0, 0, PITCH_W, PITCH_H);
      c.textAlign = 'center';
      c.fillStyle = '#ffd23f';
      c.font = 'bold 40px system-ui, sans-serif';
      c.fillText('FULL TIME', cx, cy - 70);
      c.fillStyle = '#ffffff';
      c.font = 'bold 30px system-ui, sans-serif';
      c.fillText(`${TEAMS.blaze.short} ${match.score.blaze} — ${match.score.tide} ${TEAMS.tide.short}`, cx, cy - 18);
      c.font = '20px system-ui, sans-serif';
      c.fillText(match.resultText(), cx, cy + 22);
      c.font = 'bold 18px system-ui, sans-serif';
      c.fillText('Press R to play again', cx, cy + 62);
    }
  }
}
