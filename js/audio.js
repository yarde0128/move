const MUSIC_SETTING = 'taffy_music_enabled';
const EFFECTS_SETTING = 'taffy_sfx_enabled';
const A4 = 440;
const LOOK_AHEAD = 0.12;

const TRACKS = {
  menu: {
    bpm: 96,
    chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]],
    melody: [76, null, 79, 81, 79, null, 76, null, 74, null, 72, 74, 76, null, 79, null],
    instrument: 'sine'
  },
  1: {
    bpm: 116,
    chords: [[60, 64, 67], [65, 69, 72], [62, 65, 69], [67, 71, 74]],
    melody: [72, 76, 79, null, 81, 79, 76, null, 77, 81, 84, 81, 79, null, 74, null],
    instrument: 'triangle'
  },
  2: {
    bpm: 132,
    chords: [[57, 60, 64], [60, 64, 67], [53, 57, 60], [55, 59, 62]],
    melody: [69, 72, null, 76, 72, 69, 64, null, 67, null, 72, 76, 83, 79, 74, null],
    instrument: 'triangle'
  },
  3: {
    bpm: 144,
    chords: [[62, 65, 69], [58, 62, 65], [65, 69, 72], [60, 64, 67]],
    melody: [74, null, 77, 81, 84, 81, 77, null, 82, 81, 77, null, 76, 79, 84, null],
    instrument: 'triangle'
  }
};

const EFFECTS = {
  ui: [610, 760, 0.075, 0.04],
  tick: [445, 500, 0.085, 0.04],
  start: [525, 785, 0.19, 0.07],
  jump: [365, 780, 0.16, 0.075],
  land: [155, 82, 0.1, 0.045],
  drop: [495, 210, 0.12, 0.052],
  warning: [550, 720, 0.15, 0.044],
  wave: [185, 110, 0.19, 0.05, 640],
  bubble: [345, 650, 0.24, 0.045],
  pop: [850, 220, 0.12, 0.05, 1800],
  pad: [320, 520, 0.15, 0.042],
  eject: [520, 175, 0.19, 0.055],
  beam: [1150, 222, 0.22, 0.052, 2400],
  hit: [240, 86, 0.21, 0.085, 1250],
  phase: [493, 739, 0.24, 0.05]
};

function frequency(note) {
  return A4 * 2 ** ((note - 69) / 12);
}

function readToggle(key) {
  try {
    return localStorage.getItem(key) !== 'false';
  } catch {
    return true;
  }
}

function saveToggle(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Audio still works when the browser blocks storage.
  }
}

export class AudioManager {
  constructor() {
    this.musicEnabled = readToggle(MUSIC_SETTING);
    this.sfxEnabled = readToggle(EFFECTS_SETTING);
    this.scene = 'menu';
    this.paused = false;
    this.context = null;
    this.voices = new Map();
    this.scheduler = null;
    this.step = 0;
    this.lastLand = -Infinity;
  }

  createGraph() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.context = new AudioContextClass();
    this.music = this.context.createGain();
    this.sfx = this.context.createGain();
    this.music.gain.value = this.musicEnabled ? 0.46 : 0;
    this.sfx.gain.value = this.sfxEnabled ? 0.68 : 0;

    const limiter = this.context.createDynamicsCompressor();
    limiter.threshold.value = -19;
    limiter.ratio.value = 5;
    this.music.connect(limiter);
    this.sfx.connect(limiter);
    limiter.connect(this.context.destination);

    this.noiseBuffer = this.context.createBuffer(1, Math.ceil(this.context.sampleRate * 0.24), this.context.sampleRate);
    const noise = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < noise.length; i += 1) noise[i] = Math.random() * 2 - 1;
  }

  async unlock() {
    try {
      if (!this.context) this.createGraph();
      if (this.context && this.context.state !== 'running') await this.context.resume();
      this.startMusic();
    } catch {
      // Browsers may deny audio until the next user gesture.
    }
  }

  setScene(scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.step = 0;
    this.stopMusic();
    this.startMusic();
    if (this.musicEnabled && this.available && (scene === 'victory' || scene === 'defeated')) {
      const notes = scene === 'victory' ? [72, 76, 79, 84, 88] : [76, 72, 67];
      this.arpeggio(notes, this.music, 0.065);
    }
  }

  setPaused(paused) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.stopMusic();
      this.stopVoices(this.sfx);
    } else {
      this.startMusic();
    }
  }

  get available() {
    return this.context?.state === 'running' && !this.paused && !document.hidden;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    saveToggle(MUSIC_SETTING, enabled);
    if (!this.context) return;
    this.music.gain.setTargetAtTime(enabled ? 0.46 : 0, this.context.currentTime, 0.025);
    if (enabled) this.startMusic();
    else this.stopMusic();
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    saveToggle(EFFECTS_SETTING, enabled);
    if (!this.context) return;
    this.sfx.gain.setTargetAtTime(enabled ? 0.68 : 0, this.context.currentTime, 0.025);
    if (!enabled) this.stopVoices(this.sfx);
  }

  startMusic() {
    if (!this.available || !this.musicEnabled || !TRACKS[this.scene] || this.scheduler !== null) return;
    this.nextNote = this.context.currentTime + 0.05;
    this.scheduler = window.setInterval(() => this.schedule(), 32);
    this.schedule();
  }

  stopMusic() {
    window.clearInterval(this.scheduler);
    this.scheduler = null;
    this.stopVoices(this.music);
  }

  stopVoices(bus) {
    if (!this.context) return;
    for (const [source, output] of this.voices) {
      if (output !== bus) continue;
      try {
        source.stop(this.context.currentTime + 0.015);
      } catch {
        // The source may already be in its onended callback.
      }
      this.voices.delete(source);
    }
  }

  schedule() {
    if (!this.available) return;
    const track = TRACKS[this.scene];
    const now = this.context.currentTime;
    // Skip notes missed by a throttled frame instead of scheduling a burst.
    this.nextNote = Math.max(now, this.nextNote);
    while (this.nextNote < now + LOOK_AHEAD) {
      this.musicStep(track, this.nextNote);
      this.nextNote += 60 / track.bpm / 4;
      this.step = (this.step + 1) % 64;
    }
  }

  musicStep(track, time) {
    const position = this.step % 16;
    const bar = Math.floor(this.step / 16);
    const chord = track.chords[bar];
    if (position === 0 || position === 8) {
      for (const note of chord) this.tone(frequency(note), time, 0.42, 0.025, this.music, 'sine');
    }

    if (position % 2 === 0) {
      const note = track.melody[position / 2 + (bar % 2) * 8];
      if (note) this.tone(frequency(note), time, 0.18, 0.055, this.music, track.instrument);
    }

    if (this.scene === 'menu') return;
    if (position % 4 === 0) this.tone(frequency(chord[0] - 24), time, 0.14, 0.043, this.music, 'triangle');
    if (position === 4 || position === 12) {
      this.noise(time, 0.065, 0.026, this.music, this.scene === 3 ? 2200 : 920);
    }
    if (this.scene === 2 && position % 4 === 2) {
      this.tone(frequency(chord[1] + 12), time, 0.07, 0.033, this.music, 'sine');
    }
  }

  play(name) {
    if (!this.available || !this.sfxEnabled) return;
    if (name === 'pickup' || name === 'milkReady') {
      this.arpeggio(name === 'pickup' ? [76, 81, 84, 88] : [72, 76, 84], this.sfx, 0.055);
      return;
    }

    const effect = EFFECTS[name];
    if (!effect) return;
    const now = this.context.currentTime + 0.005;
    if (name === 'land') {
      if (now - this.lastLand < 0.1) return;
      this.lastLand = now;
    }
    const [start, end, duration, volume, noiseFrequency] = effect;
    this.tone(start, now, duration, volume, this.sfx, 'triangle', end);
    if (noiseFrequency) this.noise(now, duration * 0.68, volume * 0.54, this.sfx, noiseFrequency);
  }

  arpeggio(notes, bus, volume) {
    const start = this.context.currentTime + 0.012;
    notes.forEach((note, index) => {
      this.tone(frequency(note), start + index * 0.09, 0.18, volume, bus, 'triangle');
    });
  }

  connectVoice(source, envelope, bus, start, end, filter) {
    source.connect(filter || envelope);
    if (filter) filter.connect(envelope);
    envelope.connect(bus);
    this.voices.set(source, bus);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      envelope.disconnect();
      filter?.disconnect();
    };
    source.start(start);
    source.stop(end);
  }

  tone(hz, start, duration, volume, bus, type, endHz) {
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, start);
    if (endHz) oscillator.frequency.exponentialRampToValueAtTime(endHz, start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + Math.min(duration * 0.25, 0.012));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    this.connectVoice(oscillator, envelope, bus, start, start + duration + 0.015);
  }

  noise(start, duration, volume, bus, hz) {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const envelope = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    this.connectVoice(source, envelope, bus, start, start + duration, filter);
  }
}
