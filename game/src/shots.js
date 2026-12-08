// Screenshot scenes behind ?shot=cover|goal|play|fulltime (with &seed=N).
// Each scene sets the live match state to a fixed, deterministic moment — the
// same seed always gives the same frame — then the normal renderer paints it.
// Nothing here invents pixels: every scene is a real state the game can reach.

import { PITCH, createRandom } from './config.js';
import { resetKickoff } from './players.js';
import { kickBall } from './ball.js';

/** Spread the outfielders around their kick-off spots so the frame reads as a match. */
function spreadTeams(state, rnd) {
  for (const side of ['home', 'away']) {
    for (const p of state.teams[side]) {
      if (p.role === 'GK') continue;
      p.x = PITCH.x + PITCH.w * (0.18 + rnd() * 0.64);
      p.y = PITCH.y + PITCH.h * (0.12 + rnd() * 0.76);
      p.faceX = side === 'home' ? 1 : -1;
      p.faceY = (rnd() - 0.5) * 0.6;
    }
  }
}

function stageCover(state, rnd) {
  state.screen = 'play';
  state.half = 1;
  state.clock = 74;
  state.score = { home: 1, away: 0 };
  state.shots = { home: 4, away: 2 };
  resetKickoff(state.teams, 'home');
  spreadTeams(state, rnd);
  const carrier = state.teams.home[3];
  carrier.x = PITCH.x + PITCH.w * 0.58;
  carrier.y = PITCH.y + PITCH.h * 0.42;
  carrier.faceX = 1;
  carrier.faceY = -0.2;
  state.controlled = carrier;
  state.controlled.stamina = 72;
  state.ball.owner = carrier;
  // Ahead of the carrier, clear of the gold control ring and stamina arc, so
  // the ball reads on its own even at contact-sheet size.
  state.ball.x = carrier.x + 42;
  state.ball.y = carrier.y - 8;
  state.passTrail = null;
  state.crowdExcite = false;
  state.netBulge = 0;
  state.banner = null;
}

function stageGoal(state, rnd) {
  state.screen = 'goal';
  state.half = 2;
  state.clock = 96;
  state.score = { home: 2, away: 0 };
  state.shots = { home: 8, away: 3 };
  resetKickoff(state.teams, 'home');
  spreadTeams(state, rnd);
  const scorer = state.teams.home[4];
  scorer.x = PITCH.x + PITCH.w - 150;
  scorer.y = PITCH.y + PITCH.h / 2 + 30;
  state.controlled = scorer;
  // The ball has just crossed the right goal line, inside the mouth, into the
  // net — mid-net, clear of the outer mesh and the frame edge.
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w + 14;
  state.ball.y = PITCH.y + PITCH.h / 2 - 12;
  state.ball.vx = 120;
  state.ball.vy = 0;
  state.ball.z = 6;
  state.ball.trail = [
    { x: PITCH.x + PITCH.w - 60, y: PITCH.y + PITCH.h / 2 - 8 },
    { x: PITCH.x + PITCH.w - 120, y: PITCH.y + PITCH.h / 2 - 4 },
    { x: PITCH.x + PITCH.w - 180, y: PITCH.y + PITCH.h / 2 },
  ];
  state.passTrail = null;
  state.crowdExcite = true;
  state.netBulge = 1;
  state.banner = { text: 'GOAL!', sub: 'EMBER score — the volcano erupts', colour: '#ffd23f' };
}

function stagePlay(state, rnd) {
  state.screen = 'play';
  state.half = 1;
  state.clock = 52;
  state.score = { home: 0, away: 0 };
  state.shots = { home: 2, away: 1 };
  resetKickoff(state.teams, 'home');
  spreadTeams(state, rnd);
  const passer = state.teams.home[1];
  const receiver = state.teams.home[3];
  passer.x = PITCH.x + PITCH.w * 0.3;
  passer.y = PITCH.y + PITCH.h * 0.62;
  receiver.x = PITCH.x + PITCH.w * 0.62;
  receiver.y = PITCH.y + PITCH.h * 0.3;
  receiver.faceX = 1;
  state.controlled = receiver;
  state.controlled.stamina = 58;
  // A pass is travelling from passer to receiver: draw its flight line.
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w * 0.44;
  state.ball.y = PITCH.y + PITCH.h * 0.48;
  kickBall(state.ball, passer.x, passer.y, receiver.x, receiver.y, 620, 0);
  state.ball.x = PITCH.x + PITCH.w * 0.44;
  state.ball.y = PITCH.y + PITCH.h * 0.48;
  state.passTrail = { x1: passer.x, y1: passer.y, x2: receiver.x, y2: receiver.y, t: 0.6 };
  // An opponent is pressing the receiver, and a teammate offers support.
  const presser = state.teams.away[2];
  presser.x = receiver.x - 70;
  presser.y = receiver.y + 46;
  const support = state.teams.home[4];
  support.x = PITCH.x + PITCH.w * 0.7;
  support.y = PITCH.y + PITCH.h * 0.66;
  state.crowdExcite = false;
  state.netBulge = 0;
  state.banner = null;
}

function stageFulltime(state) {
  state.screen = 'fulltime';
  state.half = 2;
  state.clock = 240;
  state.score = { home: 2, away: 1 };
  state.shots = { home: 9, away: 7 };
  resetKickoff(state.teams, 'home');
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = PITCH.y + PITCH.h / 2;
  state.controlled = state.teams.home[3];
  state.passTrail = null;
  state.crowdExcite = true;
  state.netBulge = 0;
  state.banner = null;
}

/**
 * Set `state` to the named scene (cover, goal, play or fulltime; anything else
 * is the cover) and return the screen to draw.
 */
export function stageShot(name, state, seed) {
  const rnd = createRandom(seed || 7);
  if (name === 'goal') stageGoal(state, rnd);
  else if (name === 'play') stagePlay(state, rnd);
  else if (name === 'fulltime') stageFulltime(state);
  else stageCover(state, rnd);
  return state.screen;
}
