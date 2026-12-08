// The ball: position, velocity, lift (z) for shots that rise, a motion trail, and
// the rules for a goal — crossing a goal line inside the mouth, past the posts —
// plus the restarts when it leaves the field: throw-in, corner and goal kick.

import { BALL, GOAL, PITCH, clamp } from './config.js';

/** A fresh ball at the centre spot, still. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    trail: [],
    owner: null,
    lastTouch: null,
  };
}

/** Kick the ball from (x, y) toward (tx, ty) at `speed`, with optional lift. */
export function kickBall(ball, x, y, tx, ty, speed, lift) {
  ball.x = x;
  ball.y = y;
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
}

/** The team that did not touch the ball last (null counts as nobody: home takes it). */
function otherTeam(lastTouch) {
  return lastTouch === 'home' ? 'away' : 'home';
}

/**
 * Advance the ball one fixed step. Returns 'home' | 'away' when a goal is
 * scored, a restart object ({ restart: 'throwin' | 'corner' | 'goalkick',
 * team, x, y }) when the ball leaves the field, else null.
 */
export function updateBall(ball, dt) {
  if (ball.owner) return null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 900 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  ball.vx *= Math.pow(BALL.friction, dt * 60);
  ball.vy *= Math.pow(BALL.friction, dt * 60);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.pop();
  // A goal: the whole ball crosses the line inside the mouth (centre past the
  // line by one ball radius). Home attacks the right goal, Tide the left.
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2;
  if (inMouth && ball.x < PITCH.x - BALL.radius) return 'away';
  if (inMouth && ball.x > PITCH.x + PITCH.w + BALL.radius) return 'home';
  // Out over a touchline: a throw-in to the team that did not touch it last.
  // The restart spot is the crossing point, kept ten pixels inside the corners.
  if (ball.y < PITCH.y) return { restart: 'throwin', team: otherTeam(ball.lastTouch), x: clamp(ball.x, PITCH.x + 10, PITCH.x + PITCH.w - 10), y: PITCH.y };
  if (ball.y > PITCH.y + PITCH.h) return { restart: 'throwin', team: otherTeam(ball.lastTouch), x: clamp(ball.x, PITCH.x + 10, PITCH.x + PITCH.w - 10), y: PITCH.y + PITCH.h };
  // Out over a goal line outside the mouth: a corner when a defender touched it
  // last, a goal kick when the attacker did. Either way the restart goes to the
  // team that did not touch it last; the spot is fixed (corner arc / six-yard).
  // The line only counts once the whole ball is past it, so a goal (checked
  // above) is never pre-empted by the restart. A ball that stalls half over
  // the line is settled by where it stopped: in the mouth it is a goal.
  const speedNow = Math.hypot(ball.vx, ball.vy);
  if (ball.x < PITCH.x - BALL.radius) {
    const cornerY = ball.y < cy ? PITCH.y : PITCH.y + PITCH.h;
    if (ball.lastTouch === 'home') return { restart: 'corner', team: 'away', x: PITCH.x, y: cornerY };
    return { restart: 'goalkick', team: 'home', x: PITCH.x + 70, y: cy };
  }
  if (ball.x > PITCH.x + PITCH.w + BALL.radius) {
    const cornerY = ball.y < cy ? PITCH.y : PITCH.y + PITCH.h;
    if (ball.lastTouch === 'away') return { restart: 'corner', team: 'home', x: PITCH.x + PITCH.w, y: cornerY };
    return { restart: 'goalkick', team: 'away', x: PITCH.x + PITCH.w - 70, y: cy };
  }
  if (speedNow < 5 && (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.w)) {
    if (inMouth) return ball.x > PITCH.x + PITCH.w / 2 ? 'home' : 'away';
    const cornerY = ball.y < cy ? PITCH.y : PITCH.y + PITCH.h;
    if (ball.x < PITCH.x) {
      if (ball.lastTouch === 'home') return { restart: 'corner', team: 'away', x: PITCH.x, y: cornerY };
      return { restart: 'goalkick', team: 'home', x: PITCH.x + 70, y: cy };
    }
    if (ball.lastTouch === 'away') return { restart: 'corner', team: 'home', x: PITCH.x + PITCH.w, y: cornerY };
    return { restart: 'goalkick', team: 'away', x: PITCH.x + PITCH.w - 70, y: cy };
  }
  return null;
}

/** Keep a dribbled ball glued just ahead of its owner. */
export function dribbleBall(ball, owner) {
  const ox = owner.x + (owner.faceX || 1) * BALL.dribbleOffset;
  const oy = owner.y + (owner.faceY || 0) * BALL.dribbleOffset;
  ball.x = clamp(ox, PITCH.x + 6, PITCH.x + PITCH.w - 6);
  ball.y = clamp(oy, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 6) ball.trail.pop();
}

/** Draw the trail, the shadow (which stays on the grass) and the ball itself. */
export function drawBall(ctx, ball) {
  for (let i = ball.trail.length - 1; i >= 1; i -= 1) {
    const p = ball.trail[i];
    ctx.fillStyle = `rgba(255, 255, 255, ${0.22 * (1 - i / ball.trail.length)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, BALL.radius * (1 - i / 16), 0, Math.PI * 2);
    ctx.fill();
  }
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL.radius * 1.1, BALL.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = BALL.radius + lift * 0.06;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - lift - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8442e';
  ctx.beginPath();
  ctx.arc(ball.x + 3, ball.y - lift + 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
}
