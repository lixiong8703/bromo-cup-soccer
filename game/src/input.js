// Input: keyboard state plus mouse clicks. Keys are read as a held set each
// frame; single presses (pass, shoot, switch, pause...) are queued as actions
// the main loop consumes once. Clicking a teammate passes to them; clicking open
// grass sets a run-to spot for the controlled player.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_PASS = 16;
export const ACTION_SHOOT = 32;
export const ACTION_PRESS = 64;
export const ACTION_SWITCH = 128;

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

/** Create the input state bound to the canvas; returns {keys, takeActions, ...}. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let clicks = [];
  let shootHeld = false;
  let shootHeldTime = 0;

  function keyCode(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(keyCode(e));
    switch (e.code) {
      case 'Enter':
      case 'Space':
        actions |= ACTION_CONFIRM;
        break;
      case 'KeyP':
        actions |= ACTION_PAUSE;
        break;
      case 'KeyM':
        actions |= ACTION_MUTE;
        break;
      case 'KeyR':
        actions |= ACTION_RESTART;
        break;
      case 'KeyX':
        actions |= ACTION_PASS;
        break;
      case 'KeyC':
        actions |= ACTION_SHOOT;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        actions |= ACTION_PRESS;
        break;
      default:
        break;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyCode(e));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clicks.push({ x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY });
    actions |= ACTION_CONFIRM;
  });

  return {
    keys,
    /** Movement direction from held keys, normalised. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      const d = Math.hypot(x, y);
      return d > 0 ? { x: x / d, y: y / d } : { x: 0, y: 0 };
    },
    sprintHeld() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    shootKeyHeld() {
      return keys.has('KeyC');
    },
    /** True while the shoot key is held, with how long (for the power bar). */
    shootCharge(dt) {
      if (keys.has('KeyC')) {
        shootHeld = true;
        shootHeldTime += dt;
      } else {
        shootHeld = false;
        shootHeldTime = 0;
      }
      return shootHeld ? Math.min(1, shootHeldTime / 0.9) : 0;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    hasMoveInput() {
      return MOVE_KEYS && (keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD')
        || keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight'));
    },
  };
}
