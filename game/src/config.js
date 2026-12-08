// Bromo Cup — Volcano Derby Soccer: every tuning number and colour in one place.
// Logical canvas is 1280x800. The pitch sits between two stands; the top bar holds the
// scoreboard. No rule below depends on the real screen size: the renderer scales the
// fixed logical field to the window.

export const VIEW = { width: 1280, height: 800 };
export const HUD_H = 58;
export const STAND_TOP = 96;
export const STAND_BOTTOM = 744;

// Pitch rectangle (inside the stands), in logical pixels.
export const PITCH = { x: 64, y: 104, w: 1152, h: 632 };
export const GOAL = { width: 18, depth: 46, mouth: 150 };
export const STEP = 1 / 60;

// A match is two halves of two minutes. The clock counts up; half-time at 120 s.
export const HALF_SECONDS = 120;
export const HALVES = 2;

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 335,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 16,
  exhaustedSpeed: 165,
  controlRadius: 26,
  tackleRadius: 34,
};

export const BALL = {
  radius: 13,
  friction: 0.985,
  passSpeed: 620,
  shotSpeed: 880,
  maxSpeed: 1100,
  dribbleOffset: 24,
};

export const TEAMS = {
  home: { name: 'EMBER', short: 'EMB', colour: '#e8442e', dark: '#8f1d10', kit: '#ff5a3c', socks: '#ffd23f' },
  away: { name: 'TIDE', short: 'TID', colour: '#2f7fe0', dark: '#123f7d', kit: '#3f9dff', socks: '#ffffff' },
};

export const PALETTE = {
  grassA: '#2e7d32',
  grassB: '#2a6e2e',
  grassNight: '#1d5c26',
  line: '#f5f7f0',
  stand: '#232a3a',
  standRoof: '#161c28',
  hud: '#101623',
  hudEdge: '#f2b705',
  text: '#f4f6f8',
  muted: '#aab4c4',
  banner: '#f2b705',
  floodlight: 'rgba(255, 214, 130, 0.70)',
  duskSky: '#2b1e3a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Deterministic seeded random (mulberry32): the same seed always paints the same crowd. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a value into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
