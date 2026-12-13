/**
 * Play mode sound, made live with the Web Audio API (no audio files, nothing
 * to license). Several chill music styles (see MUSIC), switchable live from
 * the Settings panel with a crossfade, plus sound effects:
 *  - a low rover hum that follows speed, and a phasing sound (see PHASE)
 *  - a small bell for stamps and a soft blip when a description opens
 * Starts on entering the game (the click allows audio) and fades out on exit.
 */
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const pickOne = (a) => a[(Math.random() * a.length) | 0];

/**
 * Music styles. Chords are MIDI notes, root first (a bass note plays an octave
 * below it). `voice` is the melody layer drawn over the pad.
 */
export const MUSIC = {
  lofi: {
    name: "Lo-fi",
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60, 64], [48, 52, 55, 59]], // Fmaj7 Em7 Dm9 Cmaj7
    len: 8, pad: { type: "triangle", gain: 0.026, cutoff: 1000, attack: 2.5, detune: 6 },
    voice: { kind: "pluck", notes: [72, 74, 76, 79, 81, 84], every: [1.4, 4], chance: 0.55 },
  },
  night: {
    name: "Night drive",
    chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 64]], // Am9 Fmaj7 Cmaj7 G6
    len: 5.76, pad: { type: "sawtooth", gain: 0.012, cutoff: 650, attack: 1.8, detune: 9 },
    voice: { kind: "arp", step: 0.36, pattern: [0, 1, 2, 3, 2, 1], up: 12, gain: 0.03 },
  },
  kalimba: {
    name: "Kalimba",
    chords: [[50, 54, 57, 61], [47, 50, 54, 57], [55, 59, 62, 66], [57, 61, 64, 66]], // Dmaj7 Bm7 Gmaj7 A6
    len: 6.4, pad: { type: "triangle", gain: 0.014, cutoff: 900, attack: 2.2, detune: 5 },
    voice: { kind: "kalimba", step: 0.4, pattern: [0, 2, 3, 1, 2, 0, 3, 2], up: 12, chance: 0.75 },
  },
  musicbox: {
    name: "Music box",
    chords: [[55, 59, 62, 66], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 59]], // Gmaj7 Em7 Cmaj7 D6
    len: 6.4, pad: { type: "sine", gain: 0.02, cutoff: 1400, attack: 2, detune: 4 },
    voice: { kind: "bell", step: 0.4, pattern: [0, 2, 1, 3, 2, 0, 3, 1], up: 24, chance: 0.8 },
  },
  space: {
    name: "Space drift",
    chords: [[50, 57, 62, 64], [46, 53, 57, 64], [43, 50, 55, 57], [41, 48, 52, 55, 57]], // Dsus2 Bbmaj7#11 Gsus2 Fmaj9
    len: 14, pad: { type: "triangle", gain: 0.022, cutoff: 700, attack: 5, detune: 11 },
    voice: { kind: "sparkle", notes: [74, 76, 78, 81, 83, 86], every: [2.5, 6], chance: 0.5 },
  },
};
export const DEFAULT_MUSIC = "kalimba";

/**
 * Sounds while phasing (holding Shift), picked in Settings. Shin's picks;
 * Speed rush is the default.
 */
export const PHASE = {
  off: { name: "Off" },
  whoosh: { name: "Whoosh" }, // soft wind, a band slowly sweeping
  muffle: { name: "Muffle" }, // the music goes muffled, like hearing it through a wall
  breeze: { name: "Breeze" }, // lower, gentler wind that comes in gusts
  ocean: { name: "Ocean" }, // slow waves washing in and out
  rush: { name: "Speed rush" }, // wind that rises with the rover's speed
};
export const DEFAULT_PHASE = "rush";
const VOLUME = 0.55;

export function createAudio() {
  let ctx = null, master, musicOut, muffle, sfx, verb, hum, humGain, humFilter;
  let rushBand = null;
  // volumes, 0..1 (set from the Settings sliders)
  let musicVol = 0.7, sfxVol = 0.7;
  /** phase sound layers: id -> { gain, level } */
  const phaseLayers = {};
  let phaseId = DEFAULT_PHASE;
  let bus = null; // current music: { gain, filter, stops }
  let style = MUSIC[DEFAULT_MUSIC], styleId = DEFAULT_MUSIC;
  let timer = 0, nextChord = 0, chordI = 0, nextNote = 0, playing = false;
  let muted = false;
  try { muted = localStorage.getItem("play-muted") === "1"; } catch {}

  function impulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function init() {
    if (ctx) return;
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);

    // shared reverb
    verb = ctx.createConvolver(); verb.buffer = impulse(3.5, 2.6);
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.5;
    verb.connect(verbOut).connect(master);

    // music volume: every music style plays through this
    musicOut = ctx.createGain(); musicOut.gain.value = musicVol;
    // "Muffle" phase sound closes this low-pass; wide open otherwise
    muffle = ctx.createBiquadFilter(); muffle.type = "lowpass"; muffle.frequency.value = 20000; muffle.Q.value = 0.7;
    musicOut.connect(muffle); muffle.connect(master); muffle.connect(verb);

    // effects bus
    sfx = ctx.createGain(); sfx.gain.value = sfxVol * 1.2;
    sfx.connect(master); sfx.connect(verb);

    // rover hum: soft low saw through a tight low-pass
    hum = ctx.createOscillator(); hum.type = "sawtooth"; hum.frequency.value = 45;
    humFilter = ctx.createBiquadFilter(); humFilter.type = "lowpass"; humFilter.frequency.value = 160;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    hum.connect(humFilter).connect(humGain).connect(sfx); hum.start();

    // phase sounds, each on its own gain (all silent until phasing)
    const layer = (id, level) => {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(sfx);
      phaseLayers[id] = { gain: g, level };
      return g;
    };
    // one shared loop of white noise feeds every texture
    const nlen = ctx.sampleRate * 3, noiseBuf = ctx.createBuffer(1, nlen, ctx.sampleRate), nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    const noise = () => {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.loopStart = Math.random() * 2; src.start(0, Math.random() * 2);
      return src;
    };
    const lfo = (hz, depth, target) => {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.frequency.value = hz; a.gain.value = depth; o.connect(a).connect(target); o.start();
    };
    const filt = (type, hz, q = 0.7) => {
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f;
    };
    {
      // whoosh: soft noise through a band-pass that slowly sweeps, like wind
      const bp = filt("bandpass", 650, 0.9);
      lfo(0.35, 280, bp.frequency);
      noise().connect(bp).connect(layer("whoosh", 0.09));
    }
    {
      // breeze: lower and gentler, with slow uneven gusts (two LFOs on the level)
      const bp = filt("bandpass", 420, 0.6), lp = filt("lowpass", 900), gust = ctx.createGain();
      gust.gain.value = 0.6;
      lfo(0.13, 0.25, gust.gain); lfo(0.21, 0.15, gust.gain); lfo(0.17, 120, bp.frequency);
      noise().connect(lp).connect(bp).connect(gust).connect(layer("breeze", 0.11));
    }
    {
      // ocean: low rumbling noise that swells and recedes like waves
      const lp = filt("lowpass", 600), wave = ctx.createGain();
      wave.gain.value = 0.55;
      lfo(0.12, 0.45, wave.gain); lfo(0.12, 350, lp.frequency);
      noise().connect(lp).connect(wave).connect(layer("ocean", 0.16));
    }
    {
      // speed rush: a band of wind whose pitch follows the rover's speed (set in update)
      rushBand = filt("bandpass", 500, 1.3);
      noise().connect(rushBand).connect(layer("rush", 0.1));
    }

    document.addEventListener("visibilitychange", () => {
      if (!playing) return;
      if (document.hidden) ctx.suspend(); else ctx.resume();
    });
  }

  /** A fresh music bus for the current style; fades in. */
  function makeBus(fadeIn) {
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(fadeIn ? 0 : 0.8, t);
    if (fadeIn) gain.gain.linearRampToValueAtTime(0.8, t + 1.5);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = style.pad.cutoff; filter.Q.value = 0.4;
    const lfo = ctx.createOscillator(), amt = ctx.createGain();
    lfo.frequency.value = 0.06; amt.gain.value = style.pad.cutoff * 0.3;
    lfo.connect(amt).connect(filter.frequency); lfo.start();
    filter.connect(gain); gain.connect(musicOut);
    return { gain, filter, stops: [lfo] };
  }

  function dropBus(b) {
    if (!b) return;
    const t = ctx.currentTime;
    b.gain.gain.cancelScheduledValues(t);
    b.gain.gain.setValueAtTime(b.gain.gain.value, t);
    b.gain.gain.linearRampToValueAtTime(0, t + 1.2);
    window.setTimeout(() => { b.stops.forEach((s) => s.stop()); b.gain.disconnect(); }, 16000);
  }

  function padChord(notes, t) {
    const p = style.pad, all = [notes[0] - 12, ...notes], out = bus.filter;
    all.forEach((n, i) => {
      for (const det of i === 0 ? [0] : [-p.detune, p.detune]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i === 0 ? "sine" : p.type;
        o.frequency.value = midi(n); o.detune.value = det;
        const peak = i === 0 ? 0.07 : p.gain;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + p.attack);
        g.gain.setValueAtTime(peak, t + style.len - 0.5);
        g.gain.linearRampToValueAtTime(0, t + style.len + 3);
        o.connect(g).connect(out);
        o.start(t); o.stop(t + style.len + 3.1);
      }
    });
    const v = style.voice;
    // patterned voices play through the chord
    if (v.kind === "arp" || v.kind === "bell" || v.kind === "kalimba") {
      const steps = Math.floor(style.len / v.step);
      for (let k = 0; k < steps; k++) {
        if (v.chance && Math.random() > v.chance) continue;
        const n = notes[v.pattern[k % v.pattern.length] % notes.length] + v.up;
        if (v.kind === "arp") synthNote(n, t + k * v.step, v.gain, 0.9, "triangle", bus.gain);
        else if (v.kind === "bell") bell(n, t + k * v.step, 0.035, bus.gain);
        else kalimba(n, t + k * v.step, bus.gain);
      }
    }
  }

  /** A soft plucked note with a quiet echo. */
  function pluck(n, t, vol = 0.05, out = bus.gain) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = midi(n);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.connect(g).connect(out);
    const d = ctx.createDelay(); d.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    g.connect(d); d.connect(fb).connect(d); d.connect(out);
    o.start(t); o.stop(t + 1.9);
  }

  /** A short synth note (arpeggios). */
  function synthNote(n, t, vol, dur, type, out) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = midi(n);
    f.type = "lowpass"; f.frequency.value = 1800;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(out);
    const d = ctx.createDelay(); d.delayTime.value = 0.54;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    g.connect(d); d.connect(fb).connect(d); d.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** Bell / music-box tone: a few inharmonic partials. */
  function bell(n, t, vol, out) {
    [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([m, a]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = midi(n) * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * a, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4 / m);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + 2.5 / m);
    });
  }

  /** Kalimba (thumb piano): warm sine, a woody overtone that dies fast. */
  function kalimba(n, t, out) {
    [[1, 0.045, 1.5], [3.01, 0.012, 0.25], [5.2, 0.005, 0.1]].forEach(([m, vol, dur]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = midi(n) * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }

  /** Slow-blooming high sparkle (space). */
  function sparkle(n, t, out) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = midi(n);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.022, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + 5.1);
  }

  function schedule() {
    const now = ctx.currentTime;
    while (nextChord < now + 1) {
      padChord(style.chords[chordI % style.chords.length], nextChord);
      chordI++; nextChord += style.len;
    }
    const v = style.voice;
    if (v.every && nextNote < now + 0.5) {
      const t = Math.max(now, nextNote);
      if (Math.random() < v.chance) {
        const n = pickOne(v.notes);
        if (v.kind === "pluck") pluck(n, t);
        else if (v.kind === "sparkle") sparkle(n, t, bus.gain);
      }
      nextNote = t + v.every[0] + Math.random() * (v.every[1] - v.every[0]);
    }
  }

  function restartMusic(fadeIn) {
    const t = ctx.currentTime;
    dropBus(bus);
    bus = makeBus(fadeIn);
    chordI = 0; nextChord = t + 0.1; nextNote = t + 2;
  }

  const level = () => (muted ? 0 : VOLUME);

  return {
    /** Call from the click that enters the game. */
    start(id) {
      init();
      ctx.resume();
      if (id && MUSIC[id]) { style = MUSIC[id]; styleId = id; }
      playing = true;
      const t = ctx.currentTime;
      restartMusic(false);
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(level(), t + 2.5);
      clearInterval(timer);
      timer = window.setInterval(schedule, 250);
      schedule();
    },
    stop() {
      if (!ctx || !playing) return;
      playing = false;
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 0.6);
      clearInterval(timer);
      window.setTimeout(() => { if (!playing) ctx.suspend(); }, 800);
    },
    /** Switch music style; crossfades if the game is playing. */
    setMusic(id) {
      if (!MUSIC[id] || id === styleId) return;
      style = MUSIC[id]; styleId = id;
      if (ctx && playing) { restartMusic(true); schedule(); }
    },
    /** Volumes from the Settings sliders, 0..1. */
    setVolumes(music, effects) {
      musicVol = music; sfxVol = effects;
      if (!ctx) return;
      musicOut.gain.setTargetAtTime(musicVol, ctx.currentTime, 0.05);
      sfx.gain.setTargetAtTime(sfxVol * 1.2, ctx.currentTime, 0.05);
    },
    /** Pick the phasing sound. */
    setPhase(id) {
      if (PHASE[id]) phaseId = id;
    },
    /** Every frame: rover speed (0..24) and phase amount (0..1). */
    update(speed, phase) {
      if (!ctx || !playing) return;
      const t = ctx.currentTime, s = Math.min(1, Math.abs(speed) / 13);
      humGain.gain.setTargetAtTime(s * 0.07, t, 0.15);
      hum.frequency.setTargetAtTime(42 + s * 30, t, 0.2);
      humFilter.frequency.setTargetAtTime(140 + s * 220, t, 0.2);
      for (const [id, l] of Object.entries(phaseLayers))
        l.gain.gain.setTargetAtTime(id === phaseId ? phase * l.level : 0, t, 0.12);
      // muffle: the music sinks under, as if behind a wall
      muffle.frequency.setTargetAtTime(phaseId === "muffle" ? 20000 * Math.pow(450 / 20000, phase) : 20000, t, 0.08);
      // speed rush: the wind band rises with speed
      rushBand.frequency.setTargetAtTime(380 + s * 1700, t, 0.15);
    },
    /** Stamp collected: a small two-note bell. */
    chime() {
      if (!ctx || !playing) return;
      const t = ctx.currentTime;
      pluck(79, t, 0.07, sfx);
      pluck(84, t + 0.12, 0.06, sfx);
    },
    /** Description opened: a soft blip. */
    blip() {
      if (!ctx || !playing) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(620, t);
      o.frequency.exponentialRampToValueAtTime(930, t + 0.08);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(sfx);
      o.start(t); o.stop(t + 0.2);
    },
    get muted() { return muted; },
    get playing() { return playing; },
    setMuted(m) {
      muted = m;
      try { localStorage.setItem("play-muted", m ? "1" : "0"); } catch {}
      if (ctx && playing) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.15);
    },
  };
}
