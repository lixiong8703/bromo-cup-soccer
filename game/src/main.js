// Bromo Cup — boot and the one loop. Input is read every frame, the match
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, countdown, play, goal, halftime, fulltime, paused.
// ?shot=cover|goal|play|fulltime (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.

import { VIEW, STEP, HALF_SECONDS, PITCH, GOAL, BALL, PLAYER, clamp, dist } from './config.js';
import { buildCrowd, drawPitch } from './pitch.js';
import { createBall, updateBall, kickBall, dribbleBall, drawBall } from './ball.js';
import { createTeams, resetKickoff, movePlayer, nearestToBall, tryTackle, drawPlayer } from './players.js';
import { decidePlayer, bestPassTarget, shouldShoot, shouldPass } from './ai.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE, ACTION_RESTART, ACTION_PASS } from './input.js';
import { createAudio } from './audio.js';
import { drawScoreboard, drawPowerBar, drawBanner, drawCountdown, drawTitle, drawFullTime, drawHalfTime, drawPaused } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const GOAL_CELEBRATION = 3.0;
const COUNTDOWN_SECONDS = 3.2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();

/** A fresh match: teams, ball, score, clock and crowd for one seed. */
export function createMatchState(matchSeed) {
  const teams = createTeams();
  const ball = createBall();
  const taker = resetKickoff(teams, 'home');
  ball.owner = taker;
  dribbleBall(ball, taker);
  return {
    screen: 'title',
    prevScreen: 'play',
    half: 1,
    clock: 0,
    score: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    teams,
    ball,
    controlled: teams.home[3],
    countdownT: 0,
    goalT: 0,
    goalScorer: null,
    banner: null,
    netBulge: 0,
    crowdExcite: false,
    passTrail: null,
    chargePower: 0,
    charging: false,
    aiTimer: 0,
    crowd: buildCrowd(matchSeed),
    seed: matchSeed,
  };
}

const state = createMatchState(seed);

function announce(message) {
  status.textContent = message;
}

/** Start a match from kick-off: reset everything, run the countdown. */
function startMatch() {
  const fresh = createMatchState(seed);
  Object.assign(state, fresh);
  state.screen = 'countdown';
  state.countdownT = COUNTDOWN_SECONDS;
  announce('Kick-off. Ember versus Tide.');
}

function kickOff(kickingOff) {
  const taker = resetKickoff(state.teams, kickingOff);
  state.ball = createBall();
  state.ball.owner = taker;
  dribbleBall(state.ball, taker);
  state.controlled = kickingOff === 'home' ? taker : state.teams.home[3];
  state.screen = 'countdown';
  state.countdownT = COUNTDOWN_SECONDS;
  state.netBulge = 0;
  state.crowdExcite = false;
  state.banner = null;
  state.passTrail = null;
}

/** Pass from the carrier to `target`, with a visible flight line. */
function doPass(carrier, target) {
  if (!carrier || !target || target === carrier) return;
  kickBall(state.ball, carrier.x, carrier.y, target.x, target.y, BALL.passSpeed, 0);
  state.ball.lastTouch = carrier.team;
  state.passTrail = { x1: carrier.x, y1: carrier.y, x2: target.x, y2: target.y, t: 0.7 };
  audio.pass();
}

/** Shoot at the opposing goal; power 0..1 sets speed and lift. */
function doShoot(shooter, power) {
  const goalX = shooter.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const aimY = cy + (Math.random() - 0.5) * 90;
  const speed = 520 + power * 420;
  kickBall(state.ball, shooter.x, shooter.y, goalX, aimY, speed, 120 + power * 260);
  state.ball.lastTouch = shooter.team;
  state.shots[shooter.team] += 1;
  audio.kick();
}

/** The human's controlled player: movement, pass, charged shot, tackle/switch. */
function stepHuman(input, dt) {
  const p = state.controlled;
  const dir = input.direction();
  if (input.hasMoveInput()) {
    movePlayer(p, p.x + dir.x * 60, p.y + dir.y * 60, input.sprintHeld(), dt);
    p.targetX = null;
    p.targetY = null;
  } else if (p.targetX !== null) {
    movePlayer(p, p.targetX, p.targetY, false, dt);
    if (dist(p.x, p.y, p.targetX, p.targetY) < 12) {
      p.targetX = null;
      p.targetY = null;
    }
  }
  // Charged shot: hold C to fill the power bar, release to shoot.
  if (state.ball.owner === p) {
    if (input.shootKeyHeld()) {
      state.charging = true;
      state.chargePower = Math.min(1, state.chargePower + dt / 0.9);
    } else if (state.charging) {
      doShoot(p, Math.max(0.25, state.chargePower));
      state.charging = false;
      state.chargePower = 0;
    }
  } else {
    state.charging = false;
    state.chargePower = 0;
  }
}

/** One AI decision tick for every player the human is not controlling. */
function stepAI(dt) {
  state.aiTimer -= dt;
  const decideNow = state.aiTimer <= 0;
  if (decideNow) state.aiTimer = 0.12;
  for (const side of ['home', 'away']) {
    const mates = state.teams[side];
    const foes = state.teams[side === 'home' ? 'away' : 'home'];
    mates.forEach((p, i) => {
      if (p === state.controlled) return;
      const d = decidePlayer(p, state.teams, state.ball, i);
      movePlayer(p, d.x, d.y, d.sprint, dt);
      if (!decideNow) return;
      // A goalkeeper who has caught the ball distributes it upfield instead
      // of dribbling out of the box like an outfielder would.
      if (state.ball.owner === p && p.role === 'GK') {
        const target = bestPassTarget(p, mates, foes);
        if (target) doPass(p, target);
        return;
      }
      // AI with the ball: shoot, pass, or keep dribbling.
      if (state.ball.owner === p) {
        if (shouldShoot(p, foes)) doShoot(p, 0.55 + Math.random() * 0.35);
        else if (shouldPass(p, foes)) {
          const target = bestPassTarget(p, mates, foes);
          if (target) doPass(p, target);
        }
      }
    });
  }
}

/** A loose ball is won by the first player close enough to trap it. */
function contestLooseBall() {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 520) return;
  let best = null;
  let bestD = Infinity;
  for (const side of ['home', 'away']) {
    for (const p of state.teams[side]) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  if (best && bestD < PLAYER.controlRadius) {
    ball.owner = best;
    ball.vx = 0;
    ball.vy = 0;
    if (best.team === 'home') state.controlled = best;
  }
}

function onGoal(scoringTeam) {
  state.score[scoringTeam] += 1;
  state.goalScorer = scoringTeam;
  state.screen = 'goal';
  state.goalT = GOAL_CELEBRATION;
  state.netBulge = 1;
  state.crowdExcite = true;
  state.banner = {
    text: 'GOAL!',
    sub: scoringTeam === 'home' ? 'EMBER score — the volcano erupts' : 'TIDE score — the wave breaks through',
    colour: '#ffd23f',
  };
  audio.cheer();
  audio.whistle(true);
  announce(`Goal! Ember ${state.score.home}, Tide ${state.score.away}.`);
}

/** Restart after a throw-in, corner or goal kick: fixed spot, nearest taker. */
function doRestart(event) {
  const team = state.teams[event.team];
  let taker = null;
  if (event.restart === 'goalkick') {
    taker = team.find((p) => p.role === 'GK');
  } else {
    let bestD = Infinity;
    for (const p of team) {
      if (p.role === 'GK') continue;
      const d = dist(p.x, p.y, event.x, event.y);
      if (d < bestD) {
        bestD = d;
        taker = p;
      }
    }
  }
  if (!taker) taker = team[3];
  taker.x = event.x;
  taker.y = event.y;
  taker.vx = 0;
  taker.vy = 0;
  taker.targetX = null;
  taker.targetY = null;
  const ball = state.ball;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.trail = [];
  ball.owner = taker;
  ball.lastTouch = event.team;
  dribbleBall(ball, taker);
  if (event.team === 'home') state.controlled = taker;
  state.passTrail = null;
  const label = event.restart === 'throwin' ? 'Throw-in' : event.restart === 'corner' ? 'Corner' : 'Goal kick';
  announce(`${label} to ${event.team === 'home' ? 'Ember' : 'Tide'}.`);
}

/** Advance the match one fixed step while the ball is in play. */
function stepPlay(dt) {
  state.clock += dt;
  if (state.clock >= HALF_SECONDS) {
    if (state.half === 1) {
      state.screen = 'halftime';
      audio.whistle(true);
      announce('Half time.');
    } else {
      state.screen = 'fulltime';
      audio.whistle(true);
      announce(`Full time. Ember ${state.score.home}, Tide ${state.score.away}.`);
    }
    return;
  }
  const result = updateBall(state.ball, dt);
  if (result === 'home' || result === 'away') {
    onGoal(result);
    return;
  }
  if (result) {
    doRestart(result);
    return;
  }
  if (state.ball.owner) dribbleBall(state.ball, state.ball.owner);
  contestLooseBall();
  if (state.passTrail) {
    state.passTrail.t -= dt;
    if (state.passTrail.t <= 0) state.passTrail = null;
  }
}

/** Handle clicks: a teammate is a pass target, open grass is a run-to spot. */
function handleClicks(input) {
  for (const click of input.takeClicks()) {
    audio.unlock();
    if (state.screen !== 'play') continue;
    let mate = null;
    let mateD = Infinity;
    for (const p of state.teams.home) {
      const d = dist(click.x, click.y, p.x, p.y);
      if (d < mateD) {
        mateD = d;
        mate = p;
      }
    }
    if (mate && mateD < 44 && state.ball.owner === state.controlled && mate !== state.controlled) {
      doPass(state.controlled, mate);
    } else if (state.controlled) {
      state.controlled.targetX = clamp(click.x, PITCH.x, PITCH.x + PITCH.w);
      state.controlled.targetY = clamp(click.y, PITCH.y, PITCH.y + PITCH.h);
    }
  }
}

/** Handle one-shot actions (pause, mute, restart, pass, tackle/switch). */
function handleActions(input) {
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) {
    const muted = audio.toggleMute();
    announce(muted ? 'Muted.' : 'Sound on.');
  }
  if (actions & ACTION_RESTART) {
    startMatch();
    return;
  }
  if (actions & ACTION_PAUSE) {
    if (state.screen === 'play' || state.screen === 'countdown') {
      state.prevScreen = state.screen;
      state.screen = 'paused';
      announce('Paused.');
    } else if (state.screen === 'paused') {
      state.screen = state.prevScreen;
      announce('Playing.');
    }
    return;
  }
  if (actions & ACTION_CONFIRM) {
    audio.unlock();
    if (state.screen === 'title' || state.screen === 'fulltime') {
      audio.click();
      startMatch();
      return;
    }
    if (state.screen === 'halftime') {
      state.half = 2;
      state.clock = 0;
      kickOff('away');
      return;
    }
    if (state.screen === 'paused') {
      state.screen = state.prevScreen;
      return;
    }
    // In play, Space tackles when the opponent has the ball, else switches player.
    if (state.screen === 'play') {
      const p = state.controlled;
      if (state.ball.owner && state.ball.owner.team !== 'home') {
        if (tryTackle(p, state.ball)) audio.kick();
      } else {
        const next = nearestToBall(state.teams.home.filter((q) => q.role !== 'GK'), state.ball);
        if (next) state.controlled = next;
      }
    }
  }
  if (actions & ACTION_PASS) {
    if (state.screen === 'play' && state.ball.owner === state.controlled) {
      const target = bestPassTarget(state.controlled, state.teams.home, state.teams.away);
      if (target) doPass(state.controlled, target);
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (state.screen === 'title') {
    drawTitle(ctx);
    drawScoreboard(ctx, state);
    return;
  }
  drawPitch(ctx, state.crowd, state.crowdExcite, state.netBulge);
  // Pass flight line: dashed, fading with the trail timer.
  if (state.passTrail) {
    ctx.save();
    ctx.globalAlpha = clamp(state.passTrail.t / 0.7, 0, 1);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(state.passTrail.x1, state.passTrail.y1);
    ctx.lineTo(state.passTrail.x2, state.passTrail.y2);
    ctx.stroke();
    ctx.restore();
  }
  for (const side of ['away', 'home']) {
    for (const p of state.teams[side]) drawPlayer(ctx, p, p === state.controlled && state.screen === 'play');
  }
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  if (state.screen === 'play') drawPowerBar(ctx, state.controlled, state.chargePower);
  if (state.screen === 'countdown') {
    const n = Math.ceil(state.countdownT);
    drawCountdown(ctx, state.countdownT <= 0.4 ? 'GO!' : String(Math.max(1, n - 1)));
  }
  if (state.screen === 'goal' && state.banner) {
    drawBanner(ctx, state.banner.text, state.banner.sub, state.banner.colour);
  }
  if (state.screen === 'halftime') drawHalfTime(ctx, state);
  if (state.screen === 'fulltime') drawFullTime(ctx, state);
  if (state.screen === 'paused') drawPaused(ctx);
}

function runShot(name) {
  stageShot(name, state, seed);
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(input);
    handleClicks(input);
    if (state.screen === 'countdown') {
      while (accumulator >= STEP) {
        state.countdownT -= STEP;
        accumulator -= STEP;
        if (state.countdownT <= 0) {
          state.screen = 'play';
          audio.whistle(false);
          break;
        }
      }
    } else if (state.screen === 'play') {
      while (accumulator >= STEP) {
        stepHuman(input, STEP);
        stepAI(STEP);
        stepPlay(STEP);
        accumulator -= STEP;
        if (state.screen !== 'play') break;
      }
    } else if (state.screen === 'goal') {
      while (accumulator >= STEP) {
        state.goalT -= STEP;
        state.netBulge = Math.max(0, state.netBulge - STEP * 0.5);
        accumulator -= STEP;
        if (state.goalT <= 0) {
          kickOff(state.goalScorer === 'home' ? 'away' : 'home');
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    draw();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === 'play') {
      state.prevScreen = 'play';
      state.screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Bromo Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
