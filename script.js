(() => {
  const BUILTIN_TRACKS = [
    {
      id: "midnight-drift",
      title: "Midnight Drift",
      artist: "Wave Sessions",
      album: "Late Night Tapes",
      genre: "Lo-Fi Chill",
      engine: "lofi",
      duration: 42,
      bpm: 78,
      accent: "#6366f1",
      accent2: "#38bdf8",
      type: "synth"
    },
    {
      id: "blue-horizon",
      title: "Blue Horizon",
      artist: "Clearwater",
      album: "Drift Studies",
      genre: "Ambient Space",
      engine: "ambient",
      duration: 48,
      bpm: 62,
      accent: "#0ea5e9",
      accent2: "#22d3ee",
      type: "synth"
    },
    {
      id: "golden-hour",
      title: "Golden Hour",
      artist: "Solstice",
      album: "Acoustic Postcards",
      genre: "Acoustic Bossa",
      engine: "acoustic",
      duration: 38,
      bpm: 104,
      accent: "#f59e0b",
      accent2: "#fb7185",
      type: "synth"
    },
    {
      id: "neon-rain",
      title: "Neon Rain",
      artist: "Nightdrive",
      album: "Turbo 1986",
      genre: "Synthwave",
      engine: "synthwave",
      duration: 40,
      bpm: 118,
      accent: "#ec4899",
      accent2: "#8b5cf6",
      type: "synth"
    },
    {
      id: "quiet-meadow",
      title: "Quiet Meadow",
      artist: "Hana Keys",
      album: "Morning Piano",
      genre: "Solo Piano",
      engine: "piano",
      duration: 44,
      bpm: 70,
      accent: "#10b981",
      accent2: "#14b8a6",
      type: "synth"
    }
  ];

  const EQ_PRESETS = {
    flat: { bass: 0, mid: 0, treble: 0 },
    bass: { bass: 7, mid: -1, treble: 1 },
    vocal: { bass: -2, mid: 5, treble: 2 },
    warm: { bass: 4, mid: 1, treble: -3 }
  };

  // Helper: MIDI note number to frequency
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  const root = document.documentElement;
  const htmlAudio = document.getElementById("html-audio");
  const themeToggle = document.getElementById("theme-toggle");
  const uploadBtn = document.getElementById("upload-btn");
  const audioUpload = document.getElementById("audio-upload");
  const sleepTimerSelect = document.getElementById("sleep-timer");
  const timerReadout = document.getElementById("timer-readout");

  const vinylWrap = document.getElementById("vinyl-wrap");
  const coverArt = document.getElementById("cover-art");
  const coverGenre = document.getElementById("cover-genre");
  const statusText = document.getElementById("status-text");
  const trackTitle = document.getElementById("track-title");
  const trackArtist = document.getElementById("track-artist");
  const trackAlbum = document.getElementById("track-album");
  const favBtn = document.getElementById("fav-btn");
  const favLabel = document.getElementById("fav-label");
  const vizModeBtn = document.getElementById("viz-mode-btn");
  const vizModeLabel = document.getElementById("viz-mode-label");
  const canvas = document.getElementById("visualizer");
  const ctx = canvas.getContext("2d");

  const progressTrack = document.getElementById("progress-track");
  const progressFill = document.getElementById("progress-fill");
  const progressThumb = document.getElementById("progress-thumb");
  const progressTooltip = document.getElementById("progress-tooltip");
  const currentTimeEl = document.getElementById("current-time");
  const totalDurationEl = document.getElementById("total-duration");

  const playBtn = document.getElementById("play-btn");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const shuffleBtn = document.getElementById("shuffle-btn");
  const repeatBtn = document.getElementById("repeat-btn");
  const repeatBadge = document.getElementById("repeat-badge");

  const muteBtn = document.getElementById("mute-btn");
  const volumeSlider = document.getElementById("volume-slider");
  const volumeValue = document.getElementById("volume-value");
  const eqSelect = document.getElementById("eq-select");
  const speedSelect = document.getElementById("speed-select");
  const autoplayToggle = document.getElementById("autoplay-toggle");

  const tabBtns = document.querySelectorAll(".tab-btn");
  const countAll = document.getElementById("count-all");
  const countFavs = document.getElementById("count-favs");
  const playlistSearch = document.getElementById("playlist-search");
  const trackList = document.getElementById("track-list");
  const playlistSummary = document.getElementById("playlist-summary");
  const toastEl = document.getElementById("toast");

  let tracks = [...BUILTIN_TRACKS];
  let currentIndex = 0;
  let isPlaying = false;
  let isShuffle = false;
  let repeatMode = "all";
  let activeTab = "all";
  let searchQuery = "";
  let vizMode = "bars";
  let playbackRate = 1;
  let volume = 0.75;
  let lastVolume = 0.75;
  let toastTimer = null;

  let favorites = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem("wave-favorites") || "[]");
    if (Array.isArray(saved)) favorites = new Set(saved);
  } catch {
    favorites = new Set();
  }

  let sleepEndTime = 0;
  let sleepInterval = null;

  // Web Audio graph
  let audioCtx = null;
  let noiseBuffer = null;
  let masterGain = null;
  let bassFilter = null;
  let midFilter = null;
  let trebleFilter = null;
  let analyser = null;
  let mediaSourceNode = null;
  let sessionGain = null;

  // Synth scheduler state
  let synthTimer = null;
  let synthStep = 0;
  let synthElapsed = 0;
  let lastTickTime = 0;
  let isSeeking = false;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-show"), 2000);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function saveFavorites() {
    try {
      localStorage.setItem("wave-favorites", JSON.stringify([...favorites]));
    } catch {}
  }

  const savedTheme = localStorage.getItem("wave-theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    root.dataset.theme = savedTheme;
  }

  themeToggle.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("wave-theme", next);
  });

  function ensureAudioContext() {
    if (audioCtx) {
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return;
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    audioCtx = new AC();

    // Shared white noise buffer for percussion & vinyl texture
    const len = Math.floor(audioCtx.sampleRate * 1.2);
    noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    bassFilter = audioCtx.createBiquadFilter();
    bassFilter.type = "lowshelf";
    bassFilter.frequency.value = 180;

    midFilter = audioCtx.createBiquadFilter();
    midFilter.type = "peaking";
    midFilter.frequency.value = 1100;
    midFilter.Q.value = 1;

    trebleFilter = audioCtx.createBiquadFilter();
    trebleFilter.type = "highshelf";
    trebleFilter.frequency.value = 4200;

    masterGain = audioCtx.createGain();
    masterGain.gain.value = volume;

    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.8;

    bassFilter.connect(midFilter);
    midFilter.connect(trebleFilter);
    trebleFilter.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);

    try {
      mediaSourceNode = audioCtx.createMediaElementSource(htmlAudio);
      mediaSourceNode.connect(bassFilter);
    } catch {}

    applyEq(eqSelect.value);
  }

  function createSessionBus() {
    if (!audioCtx) return null;
    const g = audioCtx.createGain();
    g.gain.value = 0.9;
    g.connect(bassFilter);
    return g;
  }

  function fadeAndDisconnectSession() {
    if (!sessionGain || !audioCtx) return;
    const old = sessionGain;
    sessionGain = null;
    const now = audioCtx.currentTime;
    try {
      old.gain.cancelScheduledValues(now);
      old.gain.setValueAtTime(Math.max(old.gain.value, 0.001), now);
      old.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    } catch {}
    window.setTimeout(() => {
      try { old.disconnect(); } catch {}
    }, 140);
  }

  function applyEq(presetKey) {
    const preset = EQ_PRESETS[presetKey] || EQ_PRESETS.flat;
    if (!bassFilter || !audioCtx) return;
    const now = audioCtx.currentTime;
    bassFilter.gain.setTargetAtTime(preset.bass, now, 0.08);
    midFilter.gain.setTargetAtTime(preset.mid, now, 0.08);
    trebleFilter.gain.setTargetAtTime(preset.treble, now, 0.08);
  }

  function buildCoverSvg(track) {
    if (track.engine === "ambient") {
      return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g-${track.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0284c7"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs>
        <rect width="200" height="200" fill="url(#g-${track.id})"/>
        <circle cx="100" cy="100" r="72" fill="none" stroke="#fff" stroke-opacity="0.22" stroke-width="2"/>
        <circle cx="100" cy="100" r="48" fill="none" stroke="#fff" stroke-opacity="0.38" stroke-width="2"/>
        <circle cx="100" cy="100" r="24" fill="#fff" fill-opacity="0.32"/>
      </svg>`;
    }
    if (track.engine === "acoustic") {
      return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g-${track.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#f43f5e"/></linearGradient></defs>
        <rect width="200" height="200" fill="url(#g-${track.id})"/>
        <circle cx="100" cy="88" r="42" fill="#fff" fill-opacity="0.82"/>
        <path d="M0 128 Q50 112 100 128 T200 128 L200 200 L0 200 Z" fill="#431407" fill-opacity="0.38"/>
        <path d="M0 154 Q60 140 120 154 T200 148 L200 200 L0 200 Z" fill="#431407" fill-opacity="0.48"/>
      </svg>`;
    }
    if (track.engine === "synthwave") {
      return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g-${track.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3b0764"/><stop offset="55%" stop-color="#ec4899"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient></defs>
        <rect width="200" height="200" fill="url(#g-${track.id})"/>
        <circle cx="100" cy="96" r="44" fill="#fde047" fill-opacity="0.85"/>
        <g fill="#3b0764" fill-opacity="0.55"><rect x="40" y="92" width="120" height="5"/><rect x="40" y="104" width="120" height="6"/><rect x="40" y="118" width="120" height="8"/></g>
        <path d="M0 132 L200 132 M20 200 L85 132 M65 200 L95 132 M135 200 L105 132 M180 200 L115 132 M0 152 L200 152 M0 176 L200 176" stroke="#38bdf8" stroke-width="1.5" stroke-opacity="0.65"/>
      </svg>`;
    }
    if (track.engine === "piano") {
      return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g-${track.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#059669"/><stop offset="100%" stop-color="#14b8a6"/></linearGradient></defs>
        <rect width="200" height="200" fill="url(#g-${track.id})"/>
        <g transform="translate(32,58)">
          <rect x="0" y="0" width="22" height="84" rx="4" fill="#fff" fill-opacity="0.88"/>
          <rect x="26" y="0" width="22" height="84" rx="4" fill="#fff" fill-opacity="0.88"/>
          <rect x="52" y="0" width="22" height="84" rx="4" fill="#fff" fill-opacity="0.88"/>
          <rect x="78" y="0" width="22" height="84" rx="4" fill="#fff" fill-opacity="0.88"/>
          <rect x="104" y="0" width="22" height="84" rx="4" fill="#fff" fill-opacity="0.88"/>
          <rect x="16" y="0" width="14" height="50" rx="3" fill="#064e3b"/>
          <rect x="42" y="0" width="14" height="50" rx="3" fill="#064e3b"/>
          <rect x="94" y="0" width="14" height="50" rx="3" fill="#064e3b"/>
        </g>
      </svg>`;
    }
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g-${track.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${track.accent}"/><stop offset="100%" stop-color="${track.accent2}"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#g-${track.id})"/>
      <circle cx="152" cy="54" r="64" fill="#ffffff" fill-opacity="0.14"/>
      <path d="M0 132 Q 50 100 100 128 T 200 118 L 200 200 L 0 200 Z" fill="#080b12" fill-opacity="0.24"/>
      <g stroke="#ffffff" stroke-opacity="0.86" stroke-width="5" stroke-linecap="round">
        <line x1="68" y1="92" x2="68" y2="108"/>
        <line x1="84" y1="74" x2="84" y2="126"/>
        <line x1="100" y1="58" x2="100" y2="142"/>
        <line x1="116" y1="78" x2="116" y2="122"/>
        <line x1="132" y1="92" x2="132" y2="108"/>
      </g>
    </svg>`;
  }

  function applyThemeColors(track) {
    root.style.setProperty("--accent", track.accent);
    root.style.setProperty("--accent-2", track.accent2);
    root.style.setProperty("--accent-soft", `${track.accent}2e`);
  }

  // ---- Instrument Primitives ----
  function playKick(bus, t, freqStart, freqEnd, dur, vol) {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur * 0.65);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function playNoiseHit(bus, t, filterType, freq, q, dur, vol) {
    if (!noiseBuffer) return;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  function playTone(bus, t, freq, type, dur, vol, attack, cutoff) {
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  // ---- 5 Distinct Musical Engines ----

  // 1. Lo-Fi Chill (Midnight Drift): swung boom-bap, warm Rhodes, soulful lead
  function stepLofi(bus, step, beatDur) {
    const now = audioCtx.currentTime;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const chords = [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59]  // Cmaj7
    ];
    const lead = [
      [72, 0, 0, 76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 0, 0],
      [71, 0, 0, 74, 0, 0, 72, 0, 67, 0, 0, 0, 0, 69, 0, 0],
      [69, 0, 72, 0, 74, 0, 0, 72, 0, 0, 65, 0, 69, 0, 0, 0],
      [67, 0, 0, 71, 0, 0, 72, 0, 0, 0, 64, 0, 0, 0, 0, 0]
    ];
    const chord = chords[bar];

    if (s === 0 || s === 8) {
      chord.forEach((n, i) => {
        playTone(bus, now + i * 0.015, hz(n), "triangle", beatDur * 7.2, 0.06, 0.04, 880);
      });
      playTone(bus, now, hz(chord[0] - 12), "sine", beatDur * 7, 0.2, 0.03, 280);
    }

    const mel = lead[bar][s];
    if (mel) {
      playTone(bus, now, hz(mel), "sine", beatDur * 3.1, 0.11, 0.025, 1600);
      playTone(bus, now, hz(mel), "triangle", beatDur * 2.2, 0.035, 0.015, 1100);
    }

    // Swung boom-bap groove
    if (s === 0 || s === 7 || s === 10) playKick(bus, now, 110, 42, 0.24, 0.28);
    if (s === 4 || s === 12) {
      playNoiseHit(bus, now, "bandpass", 1450, 1.4, 0.15, 0.14);
      playTone(bus, now, 185, "triangle", 0.09, 0.1, 0.004, 900);
    }
    if (s % 2 === 0) playNoiseHit(bus, now, "highpass", 5200, 1, 0.045, 0.035);
    if (s % 4 === 2) playNoiseHit(bus, now, "highpass", 7200, 2, 0.025, 0.018); // vinyl texture
  }

  // 2. Ambient Space (Blue Horizon): zero drums, long dreamy pads, crystal chimes
  function stepAmbient(bus, step, beatDur) {
    const now = audioCtx.currentTime;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const pads = [
      [48, 55, 59, 64, 67], // Cmaj9
      [45, 52, 55, 60, 64], // Am7
      [53, 60, 64, 69, 72], // Fmaj9
      [55, 59, 62, 67, 71]  // Gmaj7
    ];
    const chimes = [
      [84, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 88, 0, 0, 0],
      [81, 0, 0, 0, 84, 0, 0, 0, 0, 0, 76, 0, 0, 0, 0, 0],
      [88, 0, 0, 0, 0, 84, 0, 0, 81, 0, 0, 0, 0, 0, 79, 0],
      [86, 0, 0, 0, 0, 0, 83, 0, 0, 0, 79, 0, 0, 0, 0, 0]
    ];

    if (s === 0) {
      pads[bar].forEach((n) => {
        playTone(bus, now, hz(n), "sine", beatDur * 17, 0.055, beatDur * 4, 1200);
        playTone(bus, now, hz(n) * 1.003, "triangle", beatDur * 16, 0.02, beatDur * 5, 780);
      });
    }

    const chime = chimes[bar][s];
    if (chime) {
      playTone(bus, now, hz(chime), "sine", beatDur * 9, 0.06, 0.02, 4200);
      playTone(bus, now + 0.01, hz(chime + 12), "sine", beatDur * 6, 0.018, 0.03, 5200);
    }
  }

  // 3. Acoustic Bossa (Golden Hour): plucked guitar, syncopated rimshot & shaker
  function stepAcoustic(bus, step, beatDur) {
    const now = audioCtx.currentTime;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const chords = [
      [55, 59, 62, 67], // G
      [50, 54, 57, 62], // D
      [52, 55, 59, 64], // Em
      [48, 52, 55, 60]  // C
    ];
    const melody = [
      [74, 0, 0, 71, 0, 74, 76, 0, 0, 74, 0, 71, 0, 0, 69, 0],
      [74, 0, 78, 0, 0, 76, 74, 0, 69, 0, 0, 74, 0, 71, 0, 0],
      [71, 0, 0, 74, 0, 76, 79, 0, 0, 76, 0, 74, 0, 0, 71, 0],
      [72, 0, 76, 0, 0, 79, 76, 0, 74, 0, 0, 72, 0, 0, 67, 0]
    ];
    const chord = chords[bar];

    // Bossa guitar comping
    if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) {
      chord.slice(1).forEach((n, i) => {
        playTone(bus, now + i * 0.012, hz(n), "sawtooth", beatDur * 2.1, 0.038, 0.008, 1750);
      });
    }
    // Warm upright bass root/fifth
    if (s === 0 || s === 8) {
      const bassNote = s === 0 ? chord[0] - 12 : chord[0] - 5;
      playTone(bus, now, hz(bassNote), "triangle", beatDur * 3.4, 0.2, 0.012, 520);
    }

    const mel = melody[bar][s];
    if (mel) {
      playTone(bus, now, hz(mel), "triangle", beatDur * 2.3, 0.11, 0.006, 2600);
      playTone(bus, now, hz(mel) * 2, "sine", beatDur * 0.9, 0.025, 0.004, 3200);
    }

    // Light bossa percussion (rimshot + crisp shaker)
    if (s === 0 || s === 6 || s === 8 || s === 14) {
      playKick(bus, now, 95, 52, 0.12, 0.14);
    }
    if (s === 3 || s === 6 || s === 10 || s === 12 || s === 15) {
      playNoiseHit(bus, now, "bandpass", 2800, 6, 0.035, 0.07);
    }
    if (s % 2 === 1) {
      playNoiseHit(bus, now, "highpass", 6800, 1.5, 0.055, 0.04);
    }
  }

  // 4. Synthwave (Neon Rain): 4-on-the-floor kick, driving octave bass, bright retro lead
  function stepSynthwave(bus, step, beatDur) {
    const now = audioCtx.currentTime;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const roots = [33, 29, 36, 31]; // A1, F1, C2, G1
    const pads = [
      [57, 60, 64],
      [53, 57, 60],
      [60, 64, 67],
      [55, 59, 62]
    ];
    const lead = [
      [69, 0, 72, 76, 0, 76, 74, 0, 72, 0, 69, 0, 72, 74, 0, 0],
      [77, 0, 76, 72, 0, 72, 74, 0, 69, 0, 0, 72, 76, 0, 74, 0],
      [72, 0, 76, 79, 0, 79, 76, 0, 74, 0, 72, 0, 71, 0, 0, 0],
      [74, 0, 79, 0, 76, 0, 74, 0, 71, 0, 74, 76, 0, 72, 71, 0]
    ];

    // Driving pulsing 8th-note bass
    if (s % 2 === 0) {
      const oct = (s / 2) % 2 === 1 ? 12 : 0;
      playTone(bus, now, hz(roots[bar] + oct), "sawtooth", beatDur * 1.65, 0.14, 0.008, 720);
    }

    // Lush retro chord stabs
    if (s === 0 || s === 8) {
      pads[bar].forEach((n) => {
        playTone(bus, now, hz(n), "sawtooth", beatDur * 7.2, 0.032, 0.03, 1400);
        playTone(bus, now, hz(n) * 1.005, "sawtooth", beatDur * 7.2, 0.025, 0.03, 1200);
      });
    }

    // Punchy square/saw lead hook
    const mel = lead[bar][s];
    if (mel) {
      playTone(bus, now, hz(mel), "square", beatDur * 1.85, 0.055, 0.008, 2800);
      playTone(bus, now, hz(mel) * 0.997, "sawtooth", beatDur * 1.85, 0.035, 0.008, 2400);
    }

    // Classic 4-on-the-floor electronic drums
    if (s % 4 === 0) playKick(bus, now, 155, 38, 0.22, 0.34);
    if (s === 4 || s === 12) {
      playNoiseHit(bus, now, "bandpass", 1750, 0.9, 0.22, 0.2);
      playTone(bus, now, 210, "triangle", 0.11, 0.12, 0.004, 1100);
    }
    if (s % 2 === 1) playNoiseHit(bus, now, "highpass", 7600, 1.2, 0.06, 0.055);
  }

  // 5. Solo Piano (Quiet Meadow): delicate felt piano, broken left hand, lyrical melody
  function stepPiano(bus, step, beatDur) {
    const now = audioCtx.currentTime;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const leftHand = [
      [50, 57, 62, 66, 62, 57, 62, 57], // Dmaj7
      [47, 54, 59, 62, 59, 54, 59, 54], // Bm7
      [43, 50, 55, 59, 55, 50, 55, 50], // Gmaj7
      [45, 52, 57, 61, 57, 52, 57, 52]  // A
    ];
    const rightHand = [
      [78, 0, 0, 0, 76, 0, 74, 0, 73, 0, 0, 0, 74, 0, 0, 0],
      [74, 0, 0, 0, 71, 0, 74, 0, 78, 0, 0, 0, 76, 0, 0, 0],
      [79, 0, 0, 0, 78, 0, 74, 0, 71, 0, 0, 0, 74, 0, 0, 0],
      [76, 0, 0, 0, 73, 0, 69, 0, 71, 0, 0, 0, 73, 0, 0, 0]
    ];

    if (s % 2 === 0) {
      const note = leftHand[bar][s / 2];
      playTone(bus, now, hz(note), "triangle", beatDur * 3.8, 0.085, 0.01, 1350);
      playTone(bus, now, hz(note) * 2, "sine", beatDur * 1.4, 0.018, 0.008, 1800);
    }

    const mel = rightHand[bar][s];
    if (mel) {
      playTone(bus, now, hz(mel), "sine", beatDur * 5.2, 0.13, 0.008, 2200);
      playTone(bus, now, hz(mel) * 2, "sine", beatDur * 2.1, 0.03, 0.005, 3200);
      playTone(bus, now, hz(mel) * 3, "sine", beatDur * 0.9, 0.01, 0.004, 3800);
    }
  }

  function triggerSynthStep(track) {
    if (!audioCtx || !isPlaying || track.type !== "synth" || !sessionGain) return;
    const stepMs = (60000 / (track.bpm * playbackRate)) / 4; // 16th-note resolution
    const beatDur = stepMs / 1000;

    if (track.engine === "lofi") stepLofi(sessionGain, synthStep, beatDur);
    else if (track.engine === "ambient") stepAmbient(sessionGain, synthStep, beatDur);
    else if (track.engine === "acoustic") stepAcoustic(sessionGain, synthStep, beatDur);
    else if (track.engine === "synthwave") stepSynthwave(sessionGain, synthStep, beatDur);
    else if (track.engine === "piano") stepPiano(sessionGain, synthStep, beatDur);

    // Subtle swing on Lo-Fi off-beat 16ths
    let nextDelay = stepMs;
    if (track.engine === "lofi") {
      nextDelay = synthStep % 2 === 0 ? stepMs * 1.18 : stepMs * 0.82;
    }

    synthStep += 1;
    synthTimer = window.setTimeout(() => triggerSynthStep(track), nextDelay);
  }

  function stopSynth() {
    if (synthTimer) {
      window.clearTimeout(synthTimer);
      synthTimer = null;
    }
    fadeAndDisconnectSession();
  }

  function getCurrentDuration() {
    const track = tracks[currentIndex];
    if (!track) return 0;
    if (track.type === "file") {
      return Number.isFinite(htmlAudio.duration) ? htmlAudio.duration : (track.duration || 0);
    }
    return track.duration;
  }

  function getCurrentTime() {
    const track = tracks[currentIndex];
    if (!track) return 0;
    if (track.type === "file") return htmlAudio.currentTime || 0;
    return synthElapsed;
  }

  function updateProgressUI(time, dur) {
    if (isSeeking) return;
    const pct = dur > 0 ? Math.min(100, (time / dur) * 100) : 0;
    progressFill.style.width = `${pct}%`;
    progressThumb.style.left = `${pct}%`;
    progressTrack.setAttribute("aria-valuenow", String(Math.round(pct)));
    currentTimeEl.textContent = formatTime(time);
    totalDurationEl.textContent = formatTime(dur);
  }

  function updatePlayUI() {
    document.body.classList.toggle("is-playing-ui", isPlaying);
    vinylWrap.classList.toggle("is-playing", isPlaying);
    playBtn.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
    statusText.textContent = isPlaying ? "Now Playing" : "Paused";
    renderPlaylist();
  }

  function updateFavUI() {
    const track = tracks[currentIndex];
    if (!track) return;
    const fav = favorites.has(track.id);
    favBtn.classList.toggle("is-fav", fav);
    favLabel.textContent = fav ? "Liked" : "Like";
  }

  function loadTrack(index, shouldPlay = false) {
    stopSynth();
    htmlAudio.pause();
    if (tracks.length === 0) return;

    currentIndex = (index + tracks.length) % tracks.length;
    const track = tracks[currentIndex];
    synthElapsed = 0;
    synthStep = 0;

    trackTitle.textContent = track.title;
    trackArtist.textContent = track.artist;
    trackAlbum.textContent = track.album;
    coverGenre.textContent = track.genre;
    coverArt.innerHTML = buildCoverSvg(track);
    applyThemeColors(track);
    updateFavUI();
    updateProgressUI(0, track.duration || 0);

    if (track.type === "file") {
      htmlAudio.src = track.src;
      htmlAudio.playbackRate = playbackRate;
      htmlAudio.volume = 1;
      htmlAudio.load();
    } else {
      htmlAudio.removeAttribute("src");
    }

    if (shouldPlay) {
      startPlayback();
    } else {
      isPlaying = false;
      updatePlayUI();
      statusText.textContent = "Ready to Play";
    }
  }

  function startPlayback() {
    const track = tracks[currentIndex];
    if (!track) return;
    ensureAudioContext();
    if (masterGain) masterGain.gain.value = volume;

    isPlaying = true;
    lastTickTime = performance.now();

    if (track.type === "file") {
      htmlAudio.playbackRate = playbackRate;
      htmlAudio.play().catch(() => {
        isPlaying = false;
        updatePlayUI();
        showToast("Click Play again to start audio");
      });
    } else {
      stopSynth();
      sessionGain = createSessionBus();
      triggerSynthStep(track);
    }

    updatePlayUI();
  }

  function pausePlayback() {
    stopSynth();
    htmlAudio.pause();
    isPlaying = false;
    updatePlayUI();
  }

  function togglePlay() {
    if (isPlaying) pausePlayback();
    else startPlayback();
  }

  function getNextIndex(step = 1) {
    if (tracks.length <= 1) return 0;
    if (isShuffle && step > 0) {
      let next = currentIndex;
      while (next === currentIndex) {
        next = Math.floor(Math.random() * tracks.length);
      }
      return next;
    }
    return (currentIndex + step + tracks.length) % tracks.length;
  }

  function handleTrackEnd() {
    if (repeatMode === "one") {
      seekTo(0);
      startPlayback();
      return;
    }
    if (!autoplayToggle.checked) {
      pausePlayback();
      seekTo(0);
      return;
    }
    if (repeatMode === "off" && !isShuffle && currentIndex === tracks.length - 1) {
      pausePlayback();
      seekTo(0);
      return;
    }
    loadTrack(getNextIndex(1), true);
  }

  function seekTo(seconds) {
    const track = tracks[currentIndex];
    if (!track) return;
    const dur = getCurrentDuration();
    const clamped = Math.max(0, Math.min(dur, seconds));

    if (track.type === "file") {
      htmlAudio.currentTime = clamped;
    } else {
      synthElapsed = clamped;
      const stepsPerSec = (track.bpm * 4) / 60;
      synthStep = Math.floor(clamped * stepsPerSec);
    }
    updateProgressUI(clamped, dur);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function drawVisualizer() {
    const w = canvas.getBoundingClientRect().width;
    const h = canvas.getBoundingClientRect().height;
    if (!w || !h) return;

    ctx.clearRect(0, 0, w, h);
    const track = tracks[currentIndex];
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, track?.accent || "#6366f1");
    grad.addColorStop(1, track?.accent2 || "#38bdf8");

    const bins = analyser ? analyser.frequencyBinCount : 48;
    const data = new Uint8Array(bins);
    if (analyser && isPlaying) {
      if (vizMode === "wave") analyser.getByteTimeDomainData(data);
      else analyser.getByteFrequencyData(data);
    }

    if (vizMode === "wave") {
      ctx.beginPath();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      const slice = w / (bins - 1);
      for (let i = 0; i < bins; i += 1) {
        const v = isPlaying && analyser ? data[i] / 128 : 1;
        const y = (v * h) / 2;
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo(i * slice, y);
      }
      ctx.stroke();
    } else {
      const barCount = Math.min(44, bins);
      const gap = 4;
      const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);
      ctx.fillStyle = grad;
      for (let i = 0; i < barCount; i += 1) {
        const val = isPlaying && analyser ? data[i] / 255 : 0.08 + Math.sin(i * 0.45) * 0.03;
        const barH = Math.max(4, val * (h - 6));
        const x = i * (barW + gap);
        const y = (h - barH) / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 3);
        ctx.fill();
      }
    }
  }

  function frameLoop() {
    const now = performance.now();
    const dt = (now - lastTickTime) / 1000;
    lastTickTime = now;

    const track = tracks[currentIndex];
    if (track && isPlaying && track.type === "synth") {
      synthElapsed += dt * playbackRate;
      if (synthElapsed >= track.duration) {
        synthElapsed = track.duration;
        handleTrackEnd();
      }
    }
    if (track) {
      updateProgressUI(getCurrentTime(), getCurrentDuration());
    }
    drawVisualizer();
    window.requestAnimationFrame(frameLoop);
  }

  htmlAudio.addEventListener("loadedmetadata", () => {
    const track = tracks[currentIndex];
    if (track && track.type === "file" && Number.isFinite(htmlAudio.duration)) {
      track.duration = htmlAudio.duration;
      updateProgressUI(htmlAudio.currentTime, track.duration);
      renderPlaylist();
    }
  });

  htmlAudio.addEventListener("ended", handleTrackEnd);

  function getSeekRatio(clientX) {
    const rect = progressTrack.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }

  progressTrack.addEventListener("mousemove", (event) => {
    const ratio = getSeekRatio(event.clientX);
    progressTooltip.style.left = `${ratio * 100}%`;
    progressTooltip.textContent = formatTime(ratio * getCurrentDuration());
  });

  progressTrack.addEventListener("pointerdown", (event) => {
    isSeeking = true;
    progressTrack.classList.add("is-dragging");
    const ratio = getSeekRatio(event.clientX);
    const dur = getCurrentDuration();
    progressFill.style.width = `${ratio * 100}%`;
    progressThumb.style.left = `${ratio * 100}%`;
    currentTimeEl.textContent = formatTime(ratio * dur);

    const onMove = (e) => {
      const r = getSeekRatio(e.clientX);
      progressFill.style.width = `${r * 100}%`;
      progressThumb.style.left = `${r * 100}%`;
      currentTimeEl.textContent = formatTime(r * dur);
    };
    const onUp = (e) => {
      isSeeking = false;
      progressTrack.classList.remove("is-dragging");
      seekTo(getSeekRatio(e.clientX) * dur);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });

  function setVolume(val) {
    volume = Math.max(0, Math.min(1, val));
    const pct = Math.round(volume * 100);
    volumeSlider.value = String(pct);
    volumeValue.textContent = `${pct}%`;
    muteBtn.classList.toggle("is-muted", volume === 0);
    if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.04);
    } else {
      htmlAudio.volume = volume;
    }
  }

  volumeSlider.addEventListener("input", (event) => {
    const val = Number(event.target.value) / 100;
    if (val > 0) lastVolume = val;
    setVolume(val);
  });

  muteBtn.addEventListener("click", () => {
    if (volume > 0) {
      lastVolume = volume;
      setVolume(0);
    } else {
      setVolume(lastVolume || 0.75);
    }
  });

  playBtn.addEventListener("click", togglePlay);
  prevBtn.addEventListener("click", () => {
    if (getCurrentTime() > 3) seekTo(0);
    else loadTrack(getNextIndex(-1), isPlaying);
  });
  nextBtn.addEventListener("click", () => loadTrack(getNextIndex(1), isPlaying));

  shuffleBtn.addEventListener("click", () => {
    isShuffle = !isShuffle;
    shuffleBtn.classList.toggle("is-active", isShuffle);
    showToast(isShuffle ? "Shuffle on" : "Shuffle off");
  });

  repeatBtn.addEventListener("click", () => {
    const order = ["all", "one", "off"];
    repeatMode = order[(order.indexOf(repeatMode) + 1) % order.length];
    repeatBtn.classList.toggle("is-active", repeatMode !== "off");
    repeatBadge.hidden = repeatMode !== "one";
    repeatBtn.setAttribute("aria-label", `Repeat mode: ${repeatMode}`);
    showToast(`Repeat: ${repeatMode}`);
  });

  favBtn.addEventListener("click", () => {
    const track = tracks[currentIndex];
    if (track) toggleFavorite(track.id);
  });

  function toggleFavorite(id) {
    if (favorites.has(id)) {
      favorites.delete(id);
      showToast("Removed from favorites");
    } else {
      favorites.add(id);
      showToast("Added to favorites");
    }
    saveFavorites();
    updateFavUI();
    renderPlaylist();
  }

  vizModeBtn.addEventListener("click", () => {
    vizMode = vizMode === "bars" ? "wave" : "bars";
    vizModeLabel.textContent = vizMode === "bars" ? "Bars" : "Wave";
  });

  eqSelect.addEventListener("change", (event) => {
    applyEq(event.target.value);
    showToast(`EQ: ${event.target.options[event.target.selectedIndex].text}`);
  });

  speedSelect.addEventListener("change", (event) => {
    playbackRate = Number(event.target.value);
    htmlAudio.playbackRate = playbackRate;
    showToast(`Speed: ${playbackRate}×`);
  });

  sleepTimerSelect.addEventListener("change", () => {
    window.clearInterval(sleepInterval);
    sleepInterval = null;
    const mins = Number(sleepTimerSelect.value);
    if (!mins) {
      timerReadout.hidden = true;
      showToast("Sleep timer off");
      return;
    }
    sleepEndTime = Date.now() + mins * 60000;
    timerReadout.hidden = false;
    showToast(`Sleep timer set for ${mins} min`);

    const updateTimer = () => {
      const remaining = Math.max(0, sleepEndTime - Date.now());
      timerReadout.textContent = `Sleep ${formatTime(remaining / 1000)}`;
      if (remaining <= 0) {
        window.clearInterval(sleepInterval);
        sleepInterval = null;
        sleepTimerSelect.value = "0";
        timerReadout.hidden = true;
        pausePlayback();
        showToast("Sleep timer ended");
      }
    };
    updateTimer();
    sleepInterval = window.setInterval(updateTimer, 1000);
  });

  uploadBtn.addEventListener("click", () => audioUpload.click());
  audioUpload.addEventListener("change", (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const palette = [
      ["#ec4899", "#8b5cf6"],
      ["#0ea5e9", "#6366f1"],
      ["#f97316", "#eab308"],
      ["#14b8a6", "#22c55e"]
    ];

    let firstAdded = -1;
    files.forEach((file, idx) => {
      if (!file.type.startsWith("audio/")) return;
      const [accent, accent2] = palette[(tracks.length + idx) % palette.length];
      const title = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim() || "Local Track";
      tracks.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        artist: "Local Audio",
        album: "Uploaded",
        genre: "Local File",
        duration: 0,
        accent,
        accent2,
        type: "file",
        src: URL.createObjectURL(file)
      });
      if (firstAdded === -1) firstAdded = tracks.length - 1;
    });

    if (firstAdded >= 0) {
      activeTab = "all";
      tabBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.tab === "all"));
      loadTrack(firstAdded, true);
      showToast(`${files.length} ${files.length === 1 ? "track" : "tracks"} added`);
    }
    audioUpload.value = "";
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      tabBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderPlaylist();
    });
  });

  playlistSearch.addEventListener("input", (event) => {
    searchQuery = event.target.value;
    renderPlaylist();
  });

  function renderPlaylist() {
    countAll.textContent = String(tracks.length);
    countFavs.textContent = String(tracks.filter((t) => favorites.has(t.id)).length);

    const q = searchQuery.trim().toLowerCase();
    const visible = tracks
      .map((track, idx) => ({ track, idx }))
      .filter(({ track }) => {
        if (activeTab === "favs" && !favorites.has(track.id)) return false;
        if (!q) return true;
        return (
          track.title.toLowerCase().includes(q) ||
          track.artist.toLowerCase().includes(q) ||
          track.genre.toLowerCase().includes(q)
        );
      });

    trackList.innerHTML = "";
    if (visible.length === 0) {
      const li = document.createElement("li");
      li.className = "list-empty";
      li.textContent = activeTab === "favs"
        ? "No favorite tracks yet. Click Like on any song."
        : "No matching tracks found.";
      trackList.appendChild(li);
    } else {
      visible.forEach(({ track, idx }) => {
        const li = document.createElement("li");
        const active = idx === currentIndex;
        li.className = "track-item" + (active ? " is-active" : "") + (active && isPlaying ? " is-playing" : "");

        const thumb = document.createElement("div");
        thumb.className = "track-thumb";
        thumb.style.background = `linear-gradient(135deg, ${track.accent}, ${track.accent2})`;
        thumb.innerHTML = `<span class="thumb-label">${String(idx + 1).padStart(2, "0")}</span><span class="eq-bars" aria-hidden="true"><span></span><span></span><span></span></span>`;

        const info = document.createElement("div");
        info.className = "track-info";
        const strong = document.createElement("strong");
        strong.textContent = track.title;
        const sub = document.createElement("span");
        sub.textContent = `${track.artist} · ${track.genre}`;
        info.append(strong, sub);

        const right = document.createElement("div");
        right.className = "track-right";

        const fav = document.createElement("button");
        fav.type = "button";
        fav.className = "row-icon-btn" + (favorites.has(track.id) ? " is-fav" : "");
        fav.setAttribute("aria-label", `Toggle favorite for ${track.title}`);
        fav.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`;
        fav.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleFavorite(track.id);
        });

        const dur = document.createElement("span");
        dur.className = "row-dur";
        dur.textContent = track.duration > 0 ? formatTime(track.duration) : "--:--";

        right.append(fav, dur);

        if (track.type === "file") {
          const del = document.createElement("button");
          del.type = "button";
          del.className = "row-icon-btn";
          del.setAttribute("aria-label", `Remove ${track.title}`);
          del.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"></line><line x1="18" y1="6" x2="6" y2="18"></line></svg>`;
          del.addEventListener("click", (e) => {
            e.stopPropagation();
            const wasCurrent = idx === currentIndex;
            tracks.splice(idx, 1);
            if (wasCurrent) loadTrack(0, false);
            else if (idx < currentIndex) currentIndex -= 1;
            renderPlaylist();
            showToast("Track removed");
          });
          right.appendChild(del);
        }

        li.append(thumb, info, right);
        li.addEventListener("click", () => {
          if (idx === currentIndex) togglePlay();
          else loadTrack(idx, true);
        });
        trackList.appendChild(li);
      });
    }

    const totalSecs = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
    playlistSummary.textContent = `${tracks.length} ${tracks.length === 1 ? "track" : "tracks"} · ${formatTime(totalSecs)} total`;
  }

  document.addEventListener("keydown", (event) => {
    if (event.target.matches("input, select, textarea")) return;
    if (event.key === " ") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      seekTo(getCurrentTime() + 5);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      seekTo(getCurrentTime() - 5);
    } else if (event.key.toLowerCase() === "n") {
      loadTrack(getNextIndex(1), isPlaying);
    } else if (event.key.toLowerCase() === "p") {
      loadTrack(getNextIndex(-1), isPlaying);
    } else if (event.key.toLowerCase() === "m") {
      muteBtn.click();
    } else if (event.key.toLowerCase() === "s") {
      shuffleBtn.click();
    } else if (event.key.toLowerCase() === "r") {
      repeatBtn.click();
    }
  });

  repeatBtn.classList.add("is-active");
  setVolume(0.75);
  loadTrack(0, false);
  lastTickTime = performance.now();
  window.requestAnimationFrame(frameLoop);
})();
