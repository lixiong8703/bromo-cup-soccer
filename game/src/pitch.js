// Pitch painting: striped dusk grass, white markings, two goals with nets, corner
// flags, floodlight glow, and the dotted stands with their crowd and banners.
// Nothing here moves the game; it only paints the ground the match is played on.

import { PITCH, GOAL, PALETTE, STAND_TOP, STAND_BOTTOM, VIEW, createRandom } from './config.js';

const CROWD_COLOURS = ['#ffd23f', '#ff5a3c', '#3f9dff', '#f4f6f8', '#ff8fb2', '#7ee081', '#c9a0ff'];

/** Build the crowd dots once per seed so the stands never shimmer between frames. */
export function buildCrowd(seed) {
  const rnd = createRandom(seed);
  const dots = [];
  const rows = [ { y: 64, n: 210 }, { y: 80, n: 210 }, { y: 750, n: 210 }, { y: 766, n: 210 } ];
  for (const row of rows) {
    for (let i = 0; i < row.n; i += 1) {
      dots.push({
        x: 40 + rnd() * (VIEW.width - 80),
        y: row.y + rnd() * 10,
        r: 2.2 + rnd() * 2.2,
        colour: CROWD_COLOURS[Math.floor(rnd() * CROWD_COLOURS.length)],
        jump: rnd(),
      });
    }
  }
  return dots;
}

function drawStripes(ctx) {
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    const x = PITCH.x + (PITCH.w / 12) * i;
    ctx.fillRect(x, PITCH.y, PITCH.w / 12 + 1, PITCH.h);
  }
  // Dusk vignette: darker at the edges, warm light pooling in the middle.
  const glow = ctx.createRadialGradient(640, 420, 80, 640, 420, 720);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.18)');
  glow.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
  glow.addColorStop(1, 'rgba(10, 20, 40, 0.35)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
}

function drawMarkings(ctx) {
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 168, cy - 132, 168, 264);
    ctx.strokeRect(side === 0 ? x : x + w - 68, cy - 78, 68, 156);
    ctx.beginPath();
    ctx.arc(bx + dir * 118, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs and flags.
  for (const [fx, fy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 22);
    ctx.stroke();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 22);
    ctx.lineTo(fx + 14, fy - 17);
    ctx.lineTo(fx, fy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
  }
}

function drawGoal(ctx, side, netBulge) {
  const { y, h } = PITCH;
  const cy = y + h / 2;
  const goalX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  // Net box: from the goal line outward, away from the pitch.
  const netOuter = side === 0 ? goalX - GOAL.depth : goalX + GOAL.depth;
  const netLeft = Math.min(goalX, netOuter);
  const bulge = netBulge * 22;
  ctx.fillStyle = 'rgba(245, 247, 240, 0.22)';
  ctx.fillRect(netLeft, cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(245,247,240,0.85)';
  ctx.lineWidth = 2;
  // Horizontal mesh lines, sagging outward when the ball has just hit the net.
  for (let i = 0; i <= 5; i += 1) {
    const ny = cy - GOAL.mouth / 2 + (GOAL.mouth / 5) * i;
    const sag = i === 0 || i === 5 ? 0 : bulge * (side === 0 ? -1 : 1);
    ctx.beginPath();
    ctx.moveTo(netOuter + sag, ny);
    ctx.lineTo(goalX, ny);
    ctx.stroke();
  }
  // Vertical mesh lines inside the net box.
  for (let i = 0; i <= 4; i += 1) {
    const nx = netLeft + (GOAL.depth / 4) * i;
    ctx.beginPath();
    ctx.moveTo(nx, cy - GOAL.mouth / 2);
    ctx.lineTo(nx, cy + GOAL.mouth / 2);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(PITCH.x + (side === 0 ? 0 : PITCH.w), cy - GOAL.mouth / 2);
  ctx.lineTo(PITCH.x + (side === 0 ? 0 : PITCH.w), cy + GOAL.mouth / 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + (side === 0 ? 0 : PITCH.w), cy - GOAL.mouth / 2, 6, 0, Math.PI * 2);
  ctx.arc(PITCH.x + (side === 0 ? 0 : PITCH.w), cy + GOAL.mouth / 2, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawStands(ctx, crowd, excited) {
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 58, VIEW.width, STAND_TOP - 58);
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 58, VIEW.width, 46);
  ctx.fillRect(0, STAND_BOTTOM, VIEW.width, 56);
  // Roof floodlight glow.
  const glow = ctx.createRadialGradient(640, 60, 10, 640, 60, 260);
  glow.addColorStop(0, PALETTE.floodlight);
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 58, VIEW.width, 260);
  // Floodlight heads on the roof: two bright fixtures so the dusk light reads
  // as a memory point even in a small frame.
  for (const fx of [90, VIEW.width - 90]) {
    ctx.fillStyle = 'rgba(255, 230, 160, 0.9)';
    ctx.fillRect(fx - 16, 62, 32, 8);
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(fx - 8, 66, 3.5, 0, Math.PI * 2);
    ctx.arc(fx + 8, 66, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const dot of crowd) {
    const lift = excited ? dot.jump * 16 : 0;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - lift, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Banners along the bottom stand: home end red, away end blue.
  ctx.font = 'bold 15px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8442e';
  ctx.fillRect(120, STAND_BOTTOM + 36, 260, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('EMBER ULTRAS — BROMO BURNS', 250, STAND_BOTTOM + 50);
  ctx.fillStyle = '#2f7fe0';
  ctx.fillRect(900, STAND_BOTTOM + 36, 260, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TIDE WAVE — NEVER DRY', 1030, STAND_BOTTOM + 50);
  ctx.textAlign = 'left';
}

/** Paint the whole ground: stands, grass, markings and both goals. */
export function drawPitch(ctx, crowd, excited, netBulge) {
  drawStands(ctx, crowd, excited);
  drawStripes(ctx);
  drawMarkings(ctx);
  drawGoal(ctx, 0, netBulge);
  drawGoal(ctx, 1, netBulge);
}
