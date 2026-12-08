// Players: team creation (5v5 formations), movement with stamina, tackling, and
// the drawing of readable kits — shirt, number, direction tick and stamina ring.
// A player is plain data; the AI in ai.js and the input in input.js decide where
// each one wants to go, and movePlayer below does the walking.

import { PITCH, PLAYER, TEAMS, clamp, dist } from './config.js';
import { createBall } from './ball.js';

/** Formation slots, as fractions of the pitch, for the team attacking right. */
const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, num: 1 },
  { role: 'DF', x: 0.24, y: 0.28, num: 2 },
  { role: 'DF', x: 0.24, y: 0.72, num: 3 },
  { role: 'FW', x: 0.5, y: 0.32, num: 9 },
  { role: 'FW', x: 0.5, y: 0.68, num: 10 },
];

/** Build both teams, mirrored, with kick-off positions. */
export function createTeams() {
  const teams = {};
  for (const side of ['home', 'away']) {
    const flip = side === 'home' ? 0 : 1;
    teams[side] = FORMATION.map((slot, i) => {
      const fx = flip ? 1 - slot.x : slot.x;
      return {
        id: `${side}-${i}`,
        team: side,
        role: slot.role,
        num: slot.num,
        homeX: PITCH.x + PITCH.w * fx,
        homeY: PITCH.y + PITCH.h * slot.y,
        x: PITCH.x + PITCH.w * fx,
        y: PITCH.y + PITCH.h * slot.y,
        vx: 0,
        vy: 0,
        faceX: flip ? -1 : 1,
        faceY: 0,
        stamina: PLAYER.staminaMax,
        sprinting: false,
        exhausted: false,
        targetX: null,
        targetY: null,
        tackleCooldown: 0,
      };
    });
  }
  return teams;
}

/** Send every player back to a kick-off spot; `kickingOff` is 'home' or 'away'. */
export function resetKickoff(teams, kickingOff) {
  for (const side of ['home', 'away']) {
    for (const p of teams[side]) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.targetX = null;
      p.targetY = null;
    }
  }
  // The kick-off taker stands on the ball at the centre spot.
  const taker = teams[kickingOff][3];
  taker.x = PITCH.x + PITCH.w / 2 - (kickingOff === 'home' ? 22 : -22);
  taker.y = PITCH.y + PITCH.h / 2;
  return taker;
}

/**
 * Walk one player toward (tx, ty) for one step. Sprinting drains stamina; an empty
 * tank forces the exhausted walk speed until it recovers past 25.
 */
export function movePlayer(p, tx, ty, sprint, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 2) {
    p.faceX = dx / d;
    p.faceY = dy / d;
  }
  const wantSprint = sprint && d > 8 && !p.exhausted;
  if (wantSprint) {
    p.stamina -= PLAYER.sprintDrain * dt;
    if (p.stamina <= 0) {
      p.stamina = 0;
      p.exhausted = true;
    }
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    if (p.exhausted && p.stamina > 25) p.exhausted = false;
  }
  p.sprinting = wantSprint;
  const speed = p.exhausted ? PLAYER.exhaustedSpeed : wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const step = Math.min(d, speed * dt);
  if (d > 0.001) {
    p.x += (dx / d) * step;
    p.y += (dy / d) * step;
  }
  p.x = clamp(p.x, PITCH.x - 30, PITCH.x + PITCH.w + 30);
  p.y = clamp(p.y, PITCH.y - 14, PITCH.y + PITCH.h + 14);
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
}

/** The nearest player of `team` to the ball. */
export function nearestToBall(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * A tackle: if the tackler is close to the ball carrier, the ball pops loose in
 * front of the tackler. Returns true when the ball was won.
 */
export function tryTackle(tackler, ball) {
  if (tackler.tackleCooldown > 0 || !ball.owner) return false;
  if (ball.owner.team === tackler.team) return false;
  if (dist(tackler.x, tackler.y, ball.x, ball.y) > PLAYER.tackleRadius + 12) return false;
  tackler.tackleCooldown = 0.9;
  const carrier = ball.owner;
  ball.owner = null;
  // A tackle counts as a touch: a ball that rolls out after it restarts to the
  // other team, not to the side the carrier played for.
  ball.lastTouch = tackler.team;
  ball.vx = tackler.faceX * 260 + (Math.random() - 0.5) * 120;
  ball.vy = tackler.faceY * 260 + (Math.random() - 0.5) * 120;
  carrier.x -= tackler.faceX * 6;
  return true;
}

/** Draw one player: shadow, kit circle, number, facing tick, control ring, stamina arc. */
export function drawPlayer(ctx, p, controlled) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius * 0.8, PLAYER.radius, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  const team = TEAMS[p.team];
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Direction tick: where the player is facing.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (PLAYER.radius + 5), p.y + p.faceY * (PLAYER.radius + 5));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  // Stamina arc under the controlled player only, so the pitch stays readable.
  if (controlled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = p.exhausted ? '#ff5a3c' : '#7ee081';
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
    ctx.stroke();
  }
}

export { createBall };
