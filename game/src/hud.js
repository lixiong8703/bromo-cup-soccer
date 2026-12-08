// HUD: the top scoreboard (teams, score, clock, half, stamina), the shot-power
// bar, goal/whistle banners, and the full-screen title, half-time, paused and
// full-time panels. Everything here is drawn text and shapes — no images.

import { VIEW, HUD_H, PITCH, TEAMS, PALETTE, FONT, HALF_SECONDS, clamp } from './config.js';

/** Format match seconds as MM:SS. */
export function clockText(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Draw the top scoreboard bar. */
export function drawScoreboard(ctx, state) {
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, VIEW.width, HUD_H);
  ctx.fillStyle = PALETTE.hudEdge;
  ctx.fillRect(0, HUD_H - 3, VIEW.width, 3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home team block.
  ctx.fillStyle = TEAMS.home.colour;
  ctx.fillRect(24, 10, 190, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('EMBER', 119, 30);
  // Away team block.
  ctx.fillStyle = TEAMS.away.colour;
  ctx.fillRect(1066, 10, 190, 38);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TIDE', 1161, 30);
  // Score in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px ' + FONT;
  ctx.fillText(`${state.score.home}  —  ${state.score.away}`, 640, 24);
  // Clock + half below the score.
  ctx.font = 'bold 16px ' + FONT;
  ctx.fillStyle = PALETTE.banner;
  const halfLabel = state.screen === 'fulltime' ? 'FULL TIME' : state.half === 1 ? '1st HALF' : '2nd HALF';
  ctx.fillText(`${clockText(state.clock)}   •   ${halfLabel}`, 640, 48);
  // Stamina bar for the controlled player, left of the score; shots tally right.
  const p = state.controlled;
  if (p) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('STAMINA', 240, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(240, 24, 130, 10);
    ctx.fillStyle = p.exhausted ? '#ff5a3c' : '#7ee081';
    ctx.fillRect(240, 24, 130 * clamp(p.stamina / 100, 0, 1), 10);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(p.exhausted ? 'EXHAUSTED' : `No.${p.num}  •  X pass  •  C shoot`, 240, 48);
    // Shots tally, right of the score.
    ctx.textAlign = 'right';
    ctx.fillText(`SHOTS  EMB ${state.shots.home} : ${state.shots.away} TIDE`, 1040, 16);
    ctx.fillText('Shift sprint  •  Space tackle', 1040, 48);
    ctx.textAlign = 'left';
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Draw the shot-power bar above the controlled player while C is held. */
export function drawPowerBar(ctx, player, power) {
  if (power <= 0) return;
  const w = 64;
  const x = player.x - w / 2;
  const y = player.y - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, 12);
  ctx.fillStyle = power < 0.5 ? '#7ee081' : power < 0.85 ? '#ffd23f' : '#ff5a3c';
  ctx.fillRect(x, y, w * power, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('SHOOT', player.x, y - 6);
  ctx.textAlign = 'left';
}

/** Big centre banner (GOAL!, HALF TIME, FULL TIME...). */
export function drawBanner(ctx, text, sub, colour) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
  ctx.fillRect(0, 300, VIEW.width, 130);
  ctx.fillStyle = colour || PALETTE.banner;
  ctx.font = 'bold 64px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 352);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText(sub, 640, 402);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Countdown digits 3-2-1-GO over the centre spot. */
export function drawCountdown(ctx, label) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.55)';
  ctx.beginPath();
  ctx.arc(640, 420, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.banner;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 640, 424);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function panel(ctx, title, lines, foot) {
  ctx.fillStyle = 'rgba(8, 12, 22, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 3;
  const w = 640;
  const h = 150 + lines.length * 36;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 40px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(title, 640, y + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px ' + FONT;
  lines.forEach((line, i) => {
    ctx.fillText(line, 640, y + 118 + i * 36);
  });
  if (foot) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px ' + FONT;
    ctx.fillText(foot, 640, y + h - 24);
  }
  ctx.textAlign = 'left';
}

/** Title screen: name, the one-line promise, controls, and how to start. */
export function drawTitle(ctx) {
  ctx.fillStyle = '#1a1226';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 58px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('BROMO CUP', 640, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px ' + FONT;
  ctx.fillText('Volcano Derby Soccer', 640, 240);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '20px ' + FONT;
  ctx.fillText('5v5 under the floodlights — shape the move, then pick your shot.', 640, 290);
  ctx.fillText('EMBER (red) vs TIDE (blue)  •  2 halves of 2 minutes', 640, 322);
  ctx.fillStyle = '#ffffff';
  ctx.font = '19px ' + FONT;
  ctx.fillText('WASD / arrows — move     X — pass     C — shoot (hold for power)', 640, 400);
  ctx.fillText('Shift — sprint (drains stamina)     Space — tackle / switch player', 640, 432);
  ctx.fillText('Click a teammate to pass to them  •  click grass to run there', 640, 464);
  ctx.fillText('P — pause     M — mute     R — restart', 640, 496);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 24px ' + FONT;
  ctx.fillText('Press SPACE or click to kick off', 640, 580);
  ctx.textAlign = 'left';
}

/** Full-time panel with the final score and the shot count. */
export function drawFullTime(ctx, state) {
  panel(ctx, 'FULL TIME', [
    `EMBER ${state.score.home}  —  ${state.score.away} TIDE`,
    `Shots: EMB ${state.shots.home}  •  TIDE ${state.shots.away}`,
    state.score.home > state.score.away
      ? 'EMBER lift the Bromo Cup!'
      : state.score.away > state.score.home
        ? 'TIDE lift the Bromo Cup!'
        : 'Honours even under the volcano lights.',
  ], 'Press R or SPACE for another match');
}

/** Half-time panel. */
export function drawHalfTime(ctx, state) {
  panel(ctx, 'HALF TIME', [
    `EMBER ${state.score.home}  —  ${state.score.away} TIDE`,
    'Second half kicks off shortly — press SPACE to continue.',
  ], 'P pause  •  M mute  •  R restart');
}

/** Paused panel. */
export function drawPaused(ctx) {
  panel(ctx, 'PAUSED', ['Take a breath. The volcano waits.'], 'P or SPACE to resume  •  R to restart');
}

export { HALF_SECONDS, PITCH };
