// AI: what every non-controlled player wants to do. Teammates run into space to
// receive a pass; opponents press the carrier and mark up; goalkeepers hold the
// line and dive at shots. All decisions read the same state the player does.

import { PITCH, GOAL, clamp, dist } from './config.js';
import { nearestToBall } from './players.js';

const ATTACK_X = { home: PITCH.x + PITCH.w, away: PITCH.x };

/** Where a support player should stand: ahead of the ball, spread across the pitch. */
export function supportSpot(p, ball, index) {
  const dir = p.team === 'home' ? 1 : -1;
  const lane = (index % 2 === 0 ? -1 : 1) * 150;
  return {
    x: clamp(ball.x + dir * (90 + index * 55), PITCH.x + 40, PITCH.x + PITCH.w - 40),
    y: clamp(ball.y + lane, PITCH.y + 50, PITCH.y + PITCH.h - 50),
  };
}

/** Goalkeeper home: on the line, tracking the ball's height, inside the mouth. */
export function keeperSpot(p, ball) {
  const gx = p.team === 'home' ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
  const cy = PITCH.y + PITCH.h / 2;
  return { x: gx, y: clamp(ball.y, cy - 60, cy + 60) };
}

/**
 * Decide one AI player's target for this frame. Returns {x, y, sprint}.
 * `controlled` is the human's player and is never steered here.
 */
export function decidePlayer(p, teams, ball, index) {
  const myTeam = teams[p.team];
  const otherTeam = teams[p.team === 'home' ? 'away' : 'home'];
  const goalX = ATTACK_X[p.team];
  const ownGoalX = ATTACK_X[p.team === 'home' ? 'away' : 'home'];
  const hasBall = ball.owner && ball.owner.team === p.team;
  const carrier = ball.owner;

  if (p.role === 'GK') {
    // Dive: when a shot is flying at our goal, sprint across to cut it off.
    const shotComing = !ball.owner && Math.abs(ball.vx) > 420 && ((p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0));
    if (shotComing) {
      const t = clamp((ownGoalX - ball.x) / (ball.vx || 1), 0, 1.2);
      return { x: ownGoalX, y: clamp(ball.y + ball.vy * t, PITCH.y + 30, PITCH.y + PITCH.h - 30), sprint: true };
    }
    const spot = keeperSpot(p, ball);
    return { x: spot.x, y: spot.y, sprint: false };
  }

  if (hasBall && carrier === p) {
    // The AI carrier dribbles toward goal, veering away from the nearest opponent.
    const foe = nearestToBall(otherTeam, ball);
    const away = foe ? Math.atan2(p.y - foe.y, p.x - foe.x) : 0;
    const dir = p.team === 'home' ? 1 : -1;
    const tx = clamp(p.x + dir * 160 + Math.cos(away) * 40, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    const ty = clamp(p.y + Math.sin(away) * 90, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    return { x: tx, y: ty, sprint: dist(p.x, p.y, goalX, PITCH.y + PITCH.h / 2) > 320 };
  }

  if (hasBall) {
    // Off the ball: run into space ahead of the carrier to offer a pass.
    const spot = supportSpot(p, ball, index);
    return { x: spot.x, y: spot.y, sprint: false };
  }

  // Defending: the closest outfielder presses the ball; the rest mark goal-side.
  const closest = nearestToBall(myTeam.filter((q) => q.role !== 'GK'), ball);
  if (closest === p) {
    const target = carrier ? { x: carrier.x, y: carrier.y } : { x: ball.x, y: ball.y };
    return { x: target.x, y: target.y, sprint: dist(p.x, p.y, target.x, target.y) > 130 };
  }
  const dir = p.team === 'home' ? 1 : -1;
  return {
    x: clamp(ball.x - dir * 110, PITCH.x + 40, PITCH.x + PITCH.w - 40),
    y: clamp(p.homeY * 0.4 + ball.y * 0.6, PITCH.y + 40, PITCH.y + PITCH.h - 40),
    sprint: false,
  };
}

/** Pick the best pass target: the teammate furthest upfield who is not marked. */
export function bestPassTarget(passer, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  const dir = passer.team === 'home' ? 1 : -1;
  for (const mate of teammates) {
    if (mate === passer) continue;
    let nearestFoe = Infinity;
    for (const foe of opponents) nearestFoe = Math.min(nearestFoe, dist(mate.x, mate.y, foe.x, foe.y));
    const progress = (mate.x - passer.x) * dir;
    const score = progress * 1.2 + nearestFoe * 0.8 - dist(passer.x, passer.y, mate.x, mate.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Should this AI carrier shoot? Close to goal with a lane to the mouth. */
export function shouldShoot(p, opponents) {
  const goalX = ATTACK_X[p.team];
  const cy = PITCH.y + PITCH.h / 2;
  const dGoal = dist(p.x, p.y, goalX, cy);
  if (dGoal > 300) return false;
  for (const foe of opponents) {
    if (foe.role === 'GK') continue;
    if (dist(foe.x, foe.y, (p.x + goalX) / 2, (p.y + cy) / 2) < 34) return false;
  }
  return true;
}

/** Should this AI carrier pass instead of dribbling into a crowd? */
export function shouldPass(p, opponents) {
  let close = 0;
  for (const foe of opponents) {
    if (dist(foe.x, foe.y, p.x, p.y) < 70) close += 1;
  }
  return close >= 2;
}

export { GOAL };
