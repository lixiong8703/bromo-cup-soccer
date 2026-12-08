// Sound: every effect is synthesised with WebAudio — no audio files, no network.
// Whistle (two-tone square), kick thump (filtered sine drop), crowd cheer
// (filtered noise swell) and a click for menus. Silent until the first user
// gesture creates the AudioContext.

/** Create the sound board. `muted` starts false; toggle() flips it. */
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, filterFreq) {
    if (!ctx || muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Short kick thump. */
    kick() {
      if (!ensure()) return;
      tone(140, 0.12, 'sine', 0.7, 55);
      noise(0.06, 0.25, 900);
    },
    /** Pass: a softer, higher tap. */
    pass() {
      if (!ensure()) return;
      tone(220, 0.08, 'sine', 0.45, 110);
    },
    /** Referee whistle: two blasts for a goal, one short for kick-off. */
    whistle(long) {
      if (!ensure()) return;
      const blast = (delay, dur) => {
        setTimeout(() => tone(2350, dur, 'square', 0.16), delay);
      };
      blast(0, long ? 0.5 : 0.22);
      if (long) blast(550, 0.5);
    },
    /** Crowd roar that swells after a goal. */
    cheer() {
      if (!ensure()) return;
      noise(1.6, 0.6, 700);
      noise(1.2, 0.4, 1400);
    },
    /** Menu click. */
    click() {
      if (!ensure()) return;
      tone(660, 0.06, 'triangle', 0.3);
    },
  };
}
