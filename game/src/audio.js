// Synthesized sound: every effect and the bassline are built from oscillators
// and filtered noise at run time — no audio files, no network. Everything is
// guarded: with no AudioContext (headless runs, muted tab) every call is a
// no-op, and sound only starts after the first user gesture.

const MUSIC_STEPS = [55, 0, 65.41, 0, 49, 0, 58.27, 0, 55, 0, 65.41, 0, 73.42, 65.41, 58.27, 49];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = 0;
  let musicStep = 0;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx || muted) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // A failed blip never stops the game.
    }
  }

  function noise(dur, vol, freq) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
    } catch {
      // A failed burst never stops the game.
    }
  }

  return {
    /** Call from the first user gesture; starts the bassline loop. */
    unlock() {
      if (started) return;
      started = true;
      if (!ensure()) return;
      try {
        if (ctx.state === 'suspended') void ctx.resume();
      } catch {
        // Playing without sound is fine.
      }
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.32;
      return muted;
    },
    /** Advance the 16-step bassline; call once per frame with dt. */
    update(dt) {
      if (!ctx || muted || ctx.state !== 'running') return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = 0.21;
      const freq = MUSIC_STEPS[musicStep % MUSIC_STEPS.length];
      musicStep += 1;
      if (freq > 0) tone(freq, 0.2, 'triangle', 0.16);
    },
    shoot() {
      tone(880, 0.07, 'square', 0.05, 440);
    },
    explosion() {
      noise(0.28, 0.22, 900);
      tone(120, 0.25, 'sawtooth', 0.14, 40);
    },
    shard() {
      tone(1320, 0.09, 'sine', 0.09, 1980);
    },
    bank() {
      tone(523, 0.1, 'sine', 0.12);
      setTimeout(() => tone(659, 0.1, 'sine', 0.12), 70);
      setTimeout(() => tone(784, 0.16, 'sine', 0.12), 140);
    },
    hit() {
      noise(0.2, 0.25, 500);
      tone(220, 0.3, 'sawtooth', 0.16, 55);
    },
    graze() {
      tone(1760, 0.06, 'sine', 0.06, 2200);
    },
    powerup() {
      tone(660, 0.09, 'triangle', 0.12, 990);
      setTimeout(() => tone(990, 0.12, 'triangle', 0.12, 1320), 80);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.14), i * 90));
    },
    gameOver() {
      [392, 311, 233, 175].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'sawtooth', 0.12), i * 160));
    },
  };
}
