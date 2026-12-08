// The ball: position, velocity, lift (z) for shots that rise, a motion trail, and
// the rules for a goal — crossing a goal line inside the mouth, past the posts.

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

/** Advance the ball one fixed step; returns 'home' | 'away' | null when a goal is scored. */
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
  // Bounce off the touchlines and the goal-line outside the mouth.
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2;
  if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy); }
  if (ball.y > PITCH.y + PITCH.h - BALL.radius) { ball.y = PITCH.y + PITCH.h - BALL.radius; ball.vy = -Math.abs(ball.vy); }
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL.radius) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx); }
    if (ball.x > PITCH.x + PITCH.w - BALL.radius) { ball.x = PITCH.x + PITCH.w - BALL.radius; ball.vx = -Math.abs(ball.vx); }
  }
  // A goal: the whole ball crosses the line inside the mouth.
  if (inMouth && ball.x < PITCH.x - 4) return 'away';
  if (inMouth && ball.x > PITCH.x + PITCH.w + 4) return 'home';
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
  ctx.lineWidth = 1.5;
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
