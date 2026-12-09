/**
 * 1990s Japanese Arcade FM-Synth Soundtrack Sequencer + Layered SFX + Anime Dialogue Blips.
 * Zero external audio assets — pure WebAudio multi-channel synthesizer with 4 looping themes:
 *   - "title"   : Heroic OVA anime synth (D minor, 112 BPM)
 *   - "stage"   : Driving 16-bit bullet-hell shooter theme (E minor, 144 BPM)
 *   - "boss"    : Relentless industrial boss dreadnought theme (C minor, 160 BPM)
 *   - "victory" : Triumphant orbital sunrise fanfare (D major, 118 BPM)
 */

const MIDI_TO_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

const TRACKS = {
  title: {
    bpm: 112,
    steps: 32,
    // D minor heroic brass/arp progression: Dm -> Bb -> C -> A7
    bass: [
      38, 0, 38, 45, 38, 0, 50, 45,
      34, 0, 34, 41, 34, 0, 46, 41,
      36, 0, 36, 43, 36, 0, 48, 43,
      33, 0, 33, 40, 33, 40, 45, 49,
    ],
    lead: [
      62, 0, 0, 65, 69, 0, 67, 65,
      62, 0, 0, 58, 62, 0, 65, 0,
      64, 0, 67, 0, 72, 0, 71, 67,
      69, 0, 0, 0, 69, 67, 65, 64,
    ],
    arp: [
      50, 57, 62, 57, 50, 57, 62, 65,
      46, 53, 58, 53, 46, 53, 58, 62,
      48, 55, 60, 55, 48, 55, 60, 64,
      45, 52, 57, 52, 49, 55, 61, 57,
    ],
    drums: "10002000100120101000200010112012",
  },
  stage: {
    bpm: 146,
    steps: 32,
    // E minor driving Thunder Force / Gradius shooter theme!
    bass: [
      40, 40, 52, 40, 40, 52, 47, 50,
      40, 40, 52, 40, 43, 45, 47, 50,
      36, 36, 48, 36, 36, 48, 43, 48,
      38, 38, 50, 38, 35, 35, 47, 51,
    ],
    lead: [
      64, 0, 67, 71, 76, 0, 74, 71,
      72, 71, 67, 0, 64, 0, 67, 71,
      60, 0, 64, 67, 72, 0, 71, 67,
      69, 0, 74, 0, 71, 0, 75, 0,
    ],
    arp: [
      52, 59, 64, 59, 52, 59, 67, 59,
      52, 59, 64, 59, 55, 59, 67, 64,
      48, 55, 60, 55, 48, 55, 64, 55,
      50, 57, 62, 57, 47, 54, 59, 63,
    ],
    drums: "13032313131323031303231313132322",
  },
  boss: {
    bpm: 162,
    steps: 32,
    // C minor relentless high-tension industrial boss theme!
    bass: [
      36, 36, 48, 36, 39, 36, 48, 43,
      36, 36, 48, 36, 42, 41, 39, 38,
      32, 32, 44, 32, 36, 32, 44, 39,
      34, 34, 46, 34, 35, 35, 47, 50,
    ],
    lead: [
      72, 0, 75, 0, 79, 78, 75, 72,
      74, 0, 72, 71, 67, 0, 72, 75,
      68, 0, 72, 75, 80, 0, 79, 75,
      74, 72, 71, 67, 71, 74, 77, 79,
    ],
    arp: [
      48, 55, 60, 63, 48, 55, 60, 63,
      48, 54, 60, 63, 48, 55, 60, 62,
      44, 51, 56, 60, 44, 51, 56, 60,
      46, 53, 58, 62, 47, 53, 59, 62,
    ],
    drums: "13132313111323121313231311222322",
  },
  victory: {
    bpm: 118,
    steps: 32,
    // D major triumphant anime sunrise fanfare!
    bass: [
      38, 0, 45, 0, 50, 0, 45, 0,
      43, 0, 47, 0, 50, 0, 47, 0,
      45, 0, 49, 0, 52, 0, 49, 0,
      38, 0, 45, 0, 50, 45, 50, 0,
    ],
    lead: [
      62, 0, 66, 69, 74, 0, 73, 69,
      71, 0, 74, 0, 79, 0, 78, 74,
      76, 0, 73, 69, 73, 76, 81, 0,
      74, 0, 0, 73, 74, 0, 0, 0,
    ],
    arp: [
      50, 54, 57, 62, 50, 54, 57, 62,
      55, 59, 62, 67, 55, 59, 62, 67,
      57, 61, 64, 69, 57, 61, 64, 69,
      50, 57, 62, 66, 69, 66, 62, 57,
    ],
    drums: "10032003101320031003200310132020",
  },
};

const BGM_FILES = {
  title: "bgm_title.mp3",
  stage: "bgm_stage1.mp3",
  stage1: "bgm_stage1.mp3",
  stage1b: "bgm_stage1b.mp3",
  stage2: "bgm_stage2.mp3",
  stage2b: "bgm_stage2b.mp3",
  stage3: "bgm_stage3.mp3",
  stage3b: "bgm_stage3b.mp3",
  boss: "bgm_boss.mp3",
  victory: "bgm_victory.mp3",
  finale: "bgm_finale.mp3",
};

// Battle music: every song sits in a shuffle bag, so nothing repeats until the whole bag has played.
// Only the best-rated songs stay in the battle pools; Victory stays as the only victory track.
const STAGE_SONGS = [
  "bgm_stage1.mp3", "bgm_stage1b.mp3", "bgm_stage2.mp3", "bgm_stage2b.mp3", "bgm_stage3.mp3", "bgm_stage3b.mp3", "bgm_formular.mp3",
];
const BOSS_SONGS = ["bgm_boss.mp3", "bgm_formular.mp3", "bgm_stage3b.mp3"];
const BGM_PLAYLISTS = {
  title: ["bgm_title.mp3"],
  stage: STAGE_SONGS, stage1: STAGE_SONGS, stage2: STAGE_SONGS, stage3: STAGE_SONGS, stage4: STAGE_SONGS,
  boss: BOSS_SONGS,
  victory: ["bgm_victory.mp3"],
  finale: ["bgm_finale.mp3"],
};

export const ALL_BATTLE_SONGS = [...new Set([...STAGE_SONGS, ...BOSS_SONGS])];
export const isBossOnlySong = (file) => !STAGE_SONGS.includes(file);

const SHOT_VARIANTS = [
  { pitch: 1.0, len: 1.0, tsh: 1700 },
  { pitch: 0.93, len: 1.1, tsh: 1400 },
  { pitch: 1.06, len: 0.92, tsh: 2000 },
];

export const SONG_TITLES = {
  "bgm_title.mp3": "Defending Utopia (Japan)",
  "bgm_stage1.mp3": "Verteidige Utopia (Germany)",
  "bgm_stage1b.mp3": "Wings of Hope (Japan)",
  "bgm_stage2.mp3": "Vperyod, Avangard (Russia)",
  "bgm_stage2b.mp3": "Sturm über dem Ozean (Germany)",
  "bgm_stage3.mp3": "To the Last Sky (Japan)",
  "bgm_stage3b.mp3": "K Zvyozdam (Russia)",
  "bgm_boss.mp3": "Final Showdown (Japan)",
  "bgm_victory.mp3": "Victory (Japan)",
  "bgm_finale.mp3": "The Last Stop",
  "bgm_formular.mp3": "Stempel Drauf! (Germany)",
};

// Volume steps 0-10 (7 = the original mix)
const VOL_DEFAULT = 7;

export class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicEnabled = true;
    this.voicesEnabled = true;
    const metaBase = typeof document !== "undefined"
      ? document.querySelector('meta[name="asset-base"]')?.content || ""
      : "";
    const base = metaBase || "assets";
    this.assetVer = typeof document !== "undefined"
      ? document.querySelector('meta[name="asset-ver"]')?.content || "local"
      : "local";
    this.voiceBase = `${base}/voices`;
    this.musicBase = `${base}/music`;
    this._blobCache = new Map();
    this._rawCache = new Map();
    this._decodedVoiceCache = new Map();
    this._inflight = new Map();
    this._cachePromise = null;
    this._voiceToken = 0;
    this._activeVoiceSource = null;
    this._voiceEl = null;
    this._voiceSpeaking = false;
    this._bgmAudio = null;
    this._bgmToken = 0;
    this._bgmTrackKey = null;
    this._bgmPlaylist = [];
    this._bgmLoadedOk = false;
    this._bgmFailed = false;
    this._autoplayBlocked = false;
    this.lastBgmStartAt = 0;
    this._bgmTargetVol = 0.42;
    this._duckVol = 0.14;
    this._songBags = new Map();
    this._lastSong = null;
    this.songsOff = new Set(); // battle songs the player switched off (new songs start switched on)
    try { this.songsOff = new Set(JSON.parse(localStorage.getItem("du_songs_off") || "[]").filter((f) => ALL_BATTLE_SONGS.includes(f))); } catch {}
    if (this.songsOff.size >= ALL_BATTLE_SONGS.length) this.songsOff.clear();
    this.onSongChange = null;
    this.vol = { music: VOL_DEFAULT, voice: VOL_DEFAULT, sfx: VOL_DEFAULT };
    try { Object.assign(this.vol, JSON.parse(localStorage.getItem("du_volume") || "{}")); } catch {}

    this.currentTrack = null;
    this._step = 0;
    this._nextNoteTime = 0;
    this._timerId = null;

    this.lastShotAt = 0;
    this.lastGrazeAt = 0;
    this.lastBlipAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.musicGain.gain.value = 0;
      this.sfxGain.gain.value = 0.9 * this._volK("sfx");
      this.voiceGain.gain.value = 1.05 * this._volK("voice");
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this._syncMusicDuck();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this._timerId) {
      this._nextNoteTime = this.ctx.currentTime + 0.05;
      this._timerId = setInterval(() => this._schedulerTick(), 30);
    }
    // Resume real ACE-Step BGM if a track is already selected
    if (this._bgmAudio && !this.muted && this.musicEnabled && this._bgmAudio.paused) {
      this.lastBgmStartAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      this._bgmAudio.play().then(() => {
        this._bgmLoadedOk = true;
        this._bgmFailed = false;
        this._autoplayBlocked = false;
        this._syncMusicDuck();
      }).catch(() => {});
    }
    this._syncMusicDuck();
  }

  setMuted(m) {
    this.muted = m;
    if (m) {
      this.stopVoice();
      if (this._bgmAudio) this._bgmAudio.pause();
    } else if (this._bgmAudio && this.musicEnabled) {
      this._bgmAudio.play().catch(() => {});
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (this._bgmAudio) {
      if (!enabled) this._bgmAudio.pause();
      else if (!this.muted) this._bgmAudio.play().catch(() => {});
    }
    this._syncMusicDuck();
  }

  setVoicesEnabled(enabled) {
    this.voicesEnabled = enabled;
    if (!enabled) this.stopVoice();
  }

  _volK(kind) { return Math.max(0, Math.min(10, Number(this.vol[kind]) || 0)) / VOL_DEFAULT; }

  /** Change one volume ("music", "voice", "sfx") by a step; turning something up also switches it back on. */
  stepVolume(kind, delta) {
    const v = Math.max(0, Math.min(10, (Number(this.vol[kind]) || 0) + delta));
    this.vol[kind] = v;
    try { localStorage.setItem("du_volume", JSON.stringify(this.vol)); } catch {}
    if (delta > 0 && this.muted) this.setMuted(false);
    if (delta > 0 && kind === "music" && !this.musicEnabled) this.setMusicEnabled(true);
    if (delta > 0 && kind === "voice") this.voicesEnabled = true;
    if (this.sfxGain) this.sfxGain.gain.value = 0.9 * this._volK("sfx");
    if (this.voiceGain) this.voiceGain.gain.value = 1.05 * this._volK("voice");
    this._syncMusicDuck();
    return v;
  }

  /** The songs of a list the player kept on. If none is left there, any other song that is on. */
  _playable(list) {
    if (list.length < 2) return list;
    const on = (f) => !this.songsOff.has(f);
    const pool = list.filter(on);
    return pool.length ? pool : ALL_BATTLE_SONGS.filter(on);
  }

  _saveSongs() {
    this._songBags.clear();
    try { localStorage.setItem("du_songs_off", JSON.stringify([...this.songsOff])); } catch {}
  }

  /** Switch a battle song on (and play it, so you hear which one it is) or off. The last one stays on: returns false. */
  toggleSong(file) {
    const turnOn = this.songsOff.has(file);
    if (!turnOn && this.songsOff.size >= ALL_BATTLE_SONGS.length - 1) return false;
    if (turnOn) this.songsOff.delete(file);
    else this.songsOff.add(file);
    this._saveSongs();
    if (turnOn) this._playBgmFile(file, false);
    else if (this._bgmTrackKey === file) this.settleSong();
    return true;
  }

  allSongsOn() {
    this.songsOff.clear();
    this._saveSongs();
  }

  /** After choosing songs: go back to music that belongs here, unless it is already playing. */
  settleSong() {
    const list = this._bgmPlaylist;
    if (!list.length || this._playable(list).includes(this._bgmTrackKey)) return;
    this._playBgmFile(list.length > 1 ? this._drawSong(list) : list[0], list.length === 1);
  }

  /** Next song of a list from its shuffle bag; never the song that just played. */
  _drawSong(list) {
    const pool = this._playable(list);
    let bag = this._songBags.get(list);
    if (!bag?.length) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      this._songBags.set(list, bag);
    }
    let i = bag.length - 1;
    while (i > 0 && bag[i] === this._lastSong) i--;
    let song = bag.splice(i, 1)[0];
    if (song === this._lastSong && pool.length > 1) song = this._drawSong(list);
    this._lastSong = song;
    return song;
  }

  songTitle() { return SONG_TITLES[this._bgmTrackKey] || ""; }

  nextSong() {
    if (this._bgmPlaylist.length < 2) return;
    this._playBgmFile(this._drawSong(this._bgmPlaylist), false);
  }

  _syncMusicDuck() {
    const ducked = this._voiceSpeaking;
    const bgmVol = !this.musicEnabled || this.muted ? 0 : Math.min(1, (ducked ? this._duckVol : 0.42) * this._volK("music"));
    this._bgmTargetVol = bgmVol;
    if (this._bgmAudio) this._bgmAudio.volume = bgmVol;
    if (!this.musicGain || !this.ctx) return;
    // Keep WebAudio chiptune synth strictly silent unless the MP3 track genuinely failed to load!
    const useSynthFallback = this.musicEnabled && this._bgmFailed && !this._bgmLoadedOk;
    const synthVol = !useSynthFallback ? 0 : (ducked ? 0.09 : 0.25) * this._volK("music");
    this.musicGain.gain.setTargetAtTime(synthVol, this.ctx.currentTime, 0.04);
  }

  _stopVoicePlaybackOnly() {
    if (this._activeVoiceSource) {
      try {
        this._activeVoiceSource.onended = null;
        this._activeVoiceSource.stop();
        this._activeVoiceSource.disconnect();
      } catch {}
      this._activeVoiceSource = null;
    }
    if (this._voiceEl) {
      try {
        this._voiceEl.onended = null;
        this._voiceEl.onerror = null;
        this._voiceEl.pause();
        this._voiceEl.currentTime = 0;
      } catch {}
    }
  }

  stopVoice() {
    this._voiceToken++;
    this._stopVoicePlaybackOnly();
    this._voiceSpeaking = false;
    this._syncMusicDuck();
  }

  _getCache() {
    if (this._cachePromise !== null) return this._cachePromise;
    const canCache = typeof window !== "undefined"
      && window.location?.protocol !== "file:"
      && this.assetVer !== "local"
      && typeof caches !== "undefined";
    if (!canCache) {
      this._cachePromise = Promise.resolve(null);
      return this._cachePromise;
    }
    const cacheName = `defending-utopia-${this.assetVer}`;
    this._cachePromise = (async () => {
      try {
        // Purge older release cache buckets automatically so browser storage stays lean
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("defending-utopia-") && k !== cacheName).map((k) => caches.delete(k)));
        return await caches.open(cacheName);
      } catch {
        return null;
      }
    })();
    return this._cachePromise;
  }

  async preloadUrl(url, retries = 4) {
    if (this._blobCache.has(url)) return this._blobCache.get(url);
    if (this._inflight.has(url)) return this._inflight.get(url);
    if (typeof window === "undefined" || window.location?.protocol === "file:" || typeof fetch !== "function") {
      return url;
    }
    const task = (async () => {
      const cache = await this._getCache();
      const storeBuffer = (ab) => {
        if (!url.startsWith(this.musicBase)) this._rawCache.set(url, ab); // songs play from the blob, never decoded
        const blobUrl = URL.createObjectURL(new Blob([ab], { type: "audio/mpeg" }));
        this._blobCache.set(url, blobUrl);
        return blobUrl;
      };
      if (cache) {
        try {
          const hit = await cache.match(url);
          if (hit && hit.ok) {
            return storeBuffer(await hit.arrayBuffer());
          }
        } catch {}
      }
      for (let attempt = 0; attempt < retries; attempt++) {
        try {
          const res = await fetch(url, { cache: "force-cache" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          if (cache) {
            try { await cache.put(url, res.clone()); } catch {}
          }
          return storeBuffer(await res.arrayBuffer());
        } catch {
          if (attempt < retries - 1) {
            await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
          }
        }
      }
      return url;
    })().finally(() => this._inflight.delete(url));
    this._inflight.set(url, task);
    return task;
  }

  async preloadBatch({ voiceIds = [], trackNames = [] } = {}, onProgress = null) {
    const urls = [];
    for (const vid of new Set(voiceIds)) {
      if (vid) urls.push(`${this.voiceBase}/${vid}.mp3`);
    }
    for (const tn of new Set(trackNames)) {
      const file = tn.endsWith(".mp3") ? tn : BGM_FILES[tn];
      if (file) urls.push(`${this.musicBase}/${file}`);
    }
    const total = urls.length;
    let done = 0;
    onProgress?.(done, total);
    const concurrency = 6;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, Math.max(1, total)) }, async () => {
      while (cursor < total) {
        const u = urls[cursor++];
        await this.preloadUrl(u);
        done++;
        onProgress?.(done, total);
      }
    });
    await Promise.all(workers);
  }

  _resolveAudioSrc(url) {
    return this._blobCache.get(url) || url;
  }

  async _getDecodedVoiceBuffer(rawUrl) {
    if (this._decodedVoiceCache.has(rawUrl)) return this._decodedVoiceCache.get(rawUrl);
    if (!this.ctx) return null;
    let ab = this._rawCache.get(rawUrl);
    if (!ab) {
      await this.preloadUrl(rawUrl);
      ab = this._rawCache.get(rawUrl);
    }
    if (!ab) return null;
    try {
      const decoded = await this.ctx.decodeAudioData(ab.slice(0));
      // Keep decoded LRU bounded (~36 clips in RAM; raw compressed ArrayBuffers stay cached for instant re-decode)
      if (this._decodedVoiceCache.size >= 36) {
        const oldest = this._decodedVoiceCache.keys().next().value;
        this._decodedVoiceCache.delete(oldest);
      }
      this._decodedVoiceCache.set(rawUrl, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  _playVoiceViaElement(rawUrl, token, volume, finish) {
    if (typeof Audio === "undefined") { finish(false); return; }
    if (!this._voiceEl) this._voiceEl = new Audio();
    const el = this._voiceEl;
    el.pause();
    el.onended = () => { if (token === this._voiceToken) finish(true); };
    el.onerror = () => { if (token === this._voiceToken) finish(false); };
    el.volume = Math.max(0, Math.min(1, volume * this._volK("voice")));
    el.src = this._resolveAudioSrc(rawUrl);
    el.currentTime = 0;
    const p = el.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => { if (token === this._voiceToken) finish(false); });
    }
  }

  playVoice(voiceId, { interrupt = true, volume = 0.98, onEnded = null } = {}) {
    if (!voiceId || this.muted || !this.voicesEnabled) {
      return false;
    }
    if (!interrupt && this._voiceSpeaking) return false;
    this.unlock();

    // Monotonic token guarantees stale stops/ends from skipped scenes can NEVER silence a new voice!
    const token = ++this._voiceToken;
    this._stopVoicePlaybackOnly();
    this._voiceSpeaking = true;
    this._currentVoiceId = voiceId;
    // Battle one-liners only nudge the music down; story scenes need it quieter
    this._duckVol = /^(hx|cry|bark)_/.test(voiceId) ? 0.22 : 0.14;
    this._syncMusicDuck();

    let settled = false;
    const finish = (playedOk) => {
      if (settled) return;
      settled = true;
      if (token === this._voiceToken) {
        this._activeVoiceSource = null;
        this._voiceSpeaking = false;
        this._currentVoiceId = null;
        this._syncMusicDuck();
      }
      onEnded?.(playedOk);
    };

    const rawUrl = `${this.voiceBase}/${voiceId}.mp3`;
    const canWebAudio = Boolean(
      this.ctx && this.voiceGain &&
      typeof window !== "undefined" && window.location?.protocol !== "file:"
    );

    if (canWebAudio) {
      (async () => {
        try {
          if (this.ctx.state === "suspended") {
            await this.ctx.resume().catch(() => {});
          }
          if (token !== this._voiceToken || this.muted || !this.voicesEnabled) return;
          const buf = await this._getDecodedVoiceBuffer(rawUrl);
          if (token !== this._voiceToken || this.muted || !this.voicesEnabled) return;
          if (buf && this.ctx.state === "running") {
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const g = this.ctx.createGain();
            g.gain.value = Math.max(0, Math.min(1.4, volume));
            src.connect(g);
            g.connect(this.voiceGain);
            src.onended = () => {
              if (token === this._voiceToken) finish(true);
            };
            this._activeVoiceSource = src;
            src.start(0);
            return;
          }
        } catch {}
        if (token === this._voiceToken && !this.muted && this.voicesEnabled) {
          this._playVoiceViaElement(rawUrl, token, volume, finish);
        }
      })();
      return true;
    }

    this._playVoiceViaElement(rawUrl, token, volume, finish);
    return true;
  }

  isBgmPlaying() {
    return Boolean(
      !this.muted && this.musicEnabled &&
      this._bgmAudio && !this._bgmAudio.paused && this._bgmAudio.readyState >= 2
    );
  }

  _playBgmFile(file, loopSingle = false) {
    if (typeof Audio === "undefined") return;
    const bgmToken = ++this._bgmToken;
    if (!this._bgmAudio) {
      this._bgmAudio = new Audio();
      this._bgmAudio.preload = "auto";
      this._bgmAudio.autoplay = true;
    }
    const el = this._bgmAudio;
    try { el.pause(); } catch {}
    el.loop = loopSingle;
    el.onended = null;
    if (!loopSingle && this._bgmPlaylist.length > 1) {
      el.onended = () => {
        if (bgmToken !== this._bgmToken) return;
        this.nextSong();
      };
    }
    this._bgmTrackKey = file;
    this.onSongChange?.(file);
    this._bgmLoadedOk = false;
    this._bgmFailed = false;
    const rawUrl = `${this.musicBase}/${file}`;
    const tryPlay = () => {
      if (bgmToken !== this._bgmToken || this.muted || !this.musicEnabled) return;
      this.lastBgmStartAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (bgmToken === this._bgmToken) {
            this._bgmLoadedOk = true;
            this._bgmFailed = false;
            this._autoplayBlocked = false;
            this._syncMusicDuck();
          }
        }).catch((err) => {
          if (bgmToken === this._bgmToken && err && err.name === "NotAllowedError") {
            this._autoplayBlocked = true;
          }
        });
      }
    };
    el.oncanplay = () => {
      if (bgmToken === this._bgmToken) {
        this._bgmLoadedOk = true;
        this._bgmFailed = false;
        this._syncMusicDuck();
        if (el.paused && !this.muted && this.musicEnabled) tryPlay();
      }
    };
    el.onerror = () => {
      if (bgmToken === this._bgmToken) {
        this._bgmLoadedOk = false;
        this._bgmFailed = true;
        this._syncMusicDuck();
      }
    };
    el.volume = this._bgmTargetVol;
    el.src = this._resolveAudioSrc(rawUrl);
    el.currentTime = 0;
    tryPlay();
    this._syncMusicDuck();
  }

  setTrack(trackName) {
    const playlist = BGM_PLAYLISTS[trackName] || [BGM_FILES[trackName] || BGM_FILES.stage1];
    // Same list (e.g. stage 1 -> 2): let the current song play on
    if (this._bgmAudio && (this.currentTrack === trackName || this._bgmPlaylist === playlist)) {
      this.currentTrack = trackName;
      if (!this.muted && this.musicEnabled && this._bgmAudio.paused) {
        this._bgmAudio.play().catch(() => {});
      }
      return;
    }
    this.currentTrack = trackName;
    this._step = 0;
    if (this.ctx) this._nextNoteTime = this.ctx.currentTime + 0.04;

    this._bgmPlaylist = playlist;
    // Only one song switched on: don't restart it when a boss arrives
    const pool = this._playable(playlist);
    if (playlist.length > 1 && pool.length === 1 && pool[0] === this._bgmTrackKey && this._bgmAudio && !this._bgmAudio.paused) return;
    this._playBgmFile(playlist.length > 1 ? this._drawSong(playlist) : playlist[0], playlist.length === 1);
  }

  _schedulerTick() {
    if (!this.ctx || this.ctx.state !== "running" || this.muted || !this.musicEnabled) return;
    if (!this._bgmFailed || this._bgmLoadedOk) return;
    const synthKey = this.currentTrack?.startsWith("stage") ? "stage" : this.currentTrack;
    const track = TRACKS[synthKey];
    if (!track) return;

    const secPer16th = 60 / track.bpm / 4;
    if (this._nextNoteTime < this.ctx.currentTime - 0.25) {
      this._nextNoteTime = this.ctx.currentTime + 0.04;
    }
    while (this._nextNoteTime < this.ctx.currentTime + 0.14) {
      this._scheduleStep(track, this._step, this._nextNoteTime, secPer16th);
      this._nextNoteTime += secPer16th;
      this._step = (this._step + 1) % track.steps;
    }
  }

  _scheduleStep(track, step, t, dur16) {
    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      this._musicNote(MIDI_TO_HZ(bassMidi), t, dur16 * 0.92, "sawtooth", 0.24, 520);
    }
    const arpMidi = track.arp[step];
    if (arpMidi > 0) {
      this._musicNote(MIDI_TO_HZ(arpMidi), t, dur16 * 0.72, "triangle", 0.11, 2400);
    }
    const leadMidi = track.lead[step];
    if (leadMidi > 0) {
      const freq = MIDI_TO_HZ(leadMidi);
      this._musicNote(freq, t, dur16 * 1.75, "square", 0.14, 3200);
      this._musicNote(freq * 1.004, t, dur16 * 1.75, "sawtooth", 0.07, 2600);
    }
    const d = track.drums[step];
    if (d === "1") this._musicKick(t);
    else if (d === "2") this._musicSnare(t);
    else if (d === "3") this._musicHat(t);
  }

  _musicNote(freq, t, dur, type, vol, cutoff) {
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _musicKick(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  _musicSnare(t) {
    this._noiseAt(t, 0.095, 0.22, 1450, this.musicGain);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  _musicHat(t) {
    this._noiseAt(t, 0.032, 0.09, 6800, this.musicGain);
  }

  /** Player shot: arcade-style "pew" in the low mids (a high chirp grates in rapid fire):
   *  a warm triangle sweep downward plus a tiny band-passed noise "tsh" for the attack, all under a 2.4 kHz lowpass
   *  (harsh highs are what tire the ear in rapid fire). Three variants rotate, with a little random detune,
   *  so a long burst never sounds like one sample on repeat. Quiet on purpose: it plays several times a second. */
  _shot(isRobot) {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const v = SHOT_VARIANTS[(this.shotVariant = ((this.shotVariant || 0) + 1) % SHOT_VARIANTS.length)];
    const k = v.pitch * (0.97 + Math.random() * 0.06);
    const [f0, f1, dur, gain] = isRobot ? [430, 120, 0.085, 0.05] : [660, 210, 0.065, 0.038];
    const filt = this.ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(2400, t);
    filt.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur * v.len);
    filt.connect(g);
    g.connect(this.sfxGain);
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f0 * k, t);
    osc.frequency.exponentialRampToValueAtTime(f1 * k, t + dur * v.len);
    osc.connect(filt);
    osc.start(t);
    osc.stop(t + dur * v.len + 0.02);
    this._noiseAt(t, 0.018, gain * (isRobot ? 0.9 : 0.6), v.tsh * (isRobot ? 0.7 : 1), this.sfxGain);
  }

  _tone(freq0, freq1, dur, type = "square", gain = 0.08, delay = 0) {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now);
    if (freq1 !== freq0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), now + dur);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  _noiseAt(when, dur, gain, freq, dest) {
    if (!this.ctx || !dest) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(freq, when);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest);
    src.start(when);
  }

  _noise(dur, gain = 0.12, highpass = 240, delay = 0) {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    this._noiseAt(this.ctx.currentTime + delay, dur, gain, highpass, this.sfxGain);
  }

  playVoiceBlip(speaker = "marx") {
    if (this.muted || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBlipAt < 42) return;
    this.lastBlipAt = nowMs;
    if (speaker === "baron") {
      this._tone(165 + Math.random() * 35, 130, 0.045, "sawtooth", 0.055);
    } else if (speaker === "lenin") {
      this._tone(340 + Math.random() * 55, 390, 0.036, "square", 0.04);
    } else if (speaker === "mao") {
      this._tone(270 + Math.random() * 40, 295, 0.042, "triangle", 0.055);
    } else {
      this._tone(215 + Math.random() * 35, 240, 0.042, "sawtooth", 0.045);
    }
  }

  playUiTick(confirm = false) {
    if (this.muted || !this.ctx) return;
    if (confirm) {
      this._tone(587, 880, 0.09, "triangle", 0.07);
      this._tone(880, 1175, 0.12, "triangle", 0.07, 0.05);
    } else {
      this._tone(520, 620, 0.045, "triangle", 0.05);
    }
  }

  playEvents(events) {
    if (this.muted || !this.ctx || !events.length) return;
    const nowMs = performance.now();
    for (const ev of events) {
      if (ev.type === "shoot") {
        if (nowMs - this.lastShotAt < 72) continue;
        this.lastShotAt = nowMs;
        this._shot(Boolean(ev.isRobot));
      } else if (ev.type === "transform") {
        // Iconic mechanical transforming-mecha servo + chime!
        const notes = ev.toRobot ? [330, 440, 587, 880] : [784, 587, 440, 330];
        notes.forEach((f, i) => this._tone(f, f * 1.06, 0.12, "sawtooth", 0.075, i * 0.052));
        this._noise(0.22, 0.11, 1100, 0.02);
        this._tone(160, 90, 0.16, "square", 0.08, 0.01);
      } else if (ev.type === "graze") {
        if (nowMs - this.lastGrazeAt < 40) continue;
        this.lastGrazeAt = nowMs;
        const pitch = Math.min(2600, 1450 + (ev.chain || 0) * 55);
        this._tone(pitch, pitch * 1.25, 0.036, "triangle", 0.055);
      } else if (ev.type === "explode") {
        this._noise(ev.big ? 0.65 : 0.19, ev.big ? 0.24 : 0.10, ev.big ? 150 : 420);
        this._tone(ev.big ? 145 : 220, 34, ev.big ? 0.52 : 0.17, "sawtooth", ev.big ? 0.15 : 0.07);
      } else if (ev.type === "bomb") {
        this._noise(0.95, 0.26, 170);
        this._tone(180, 620, 0.28, "sawtooth", 0.12);
        this._tone(620, 82, 0.72, "sawtooth", 0.13, 0.24);
        [440, 554, 659, 880].forEach((f, i) => this._tone(f, f * 1.03, 0.22, "square", 0.06, i * 0.06));
      } else if (ev.type === "wingmen") {
        // Heroic comrade squadron arrival fanfare!
        [392, 523, 659, 784].forEach((f, i) => this._tone(f, f * 1.04, 0.16, "triangle", 0.085, i * 0.055));
        this._noise(0.28, 0.11, 900, 0.04);
      } else if (ev.type === "propaganda") {
        // Retro Soviet radio megaphone broadcast sweep + brass call!
        this._noise(0.24, 0.12, 1600);
        [330, 440, 494, 659].forEach((f, i) => this._tone(f, f * 1.02, 0.18, "sawtooth", 0.08, i * 0.065));
      } else if (ev.type === "intervention") {
        // Uplifting Utopian conversion solidarity chime!
        [523, 659, 784, 1046].forEach((f, i) => this._tone(f, f * 1.05, 0.18, "triangle", 0.09, i * 0.05));
      } else if (ev.type === "revolution_combine") {
        // Super-Robot combining servo fanfare!
        [220, 330, 440, 587, 880].forEach((f, i) => this._tone(f, f * 1.08, 0.22, "sawtooth", 0.085, i * 0.085));
        this._noise(0.55, 0.14, 720, 0.05);
      } else if (ev.type === "revolution_lock") {
        // Heavy mechanical Gundam/Voltron module lock-on clank + rising chime!
        const base = 260 + (ev.step || 1) * 110;
        this._noise(0.16, 0.22, 420);
        this._tone(base * 0.55, base * 0.32, 0.14, "square", 0.13);
        this._tone(base, base * 1.5, 0.22, "sawtooth", 0.11, 0.05);
        this._tone(base * 1.5, base * 2.0, 0.18, "triangle", 0.09, 0.11);
      } else if (ev.type === "revolution_beam") {
        // Colossal 8-second Revolution Cannon crimson hyper-beam roar!
        this._noise(2.4, 0.26, 220);
        this._tone(160, 520, 0.38, "sawtooth", 0.13);
        this._tone(520, 120, 2.2, "sawtooth", 0.11, 0.34);
      } else if (ev.type === "warning") {
        for (let i = 0; i < 3; i++) {
          this._tone(420, 640, 0.24, "sawtooth", 0.095, i * 0.34);
        }
      } else if (ev.type === "laser_charge") {
        this._tone(240, 1080, 0.88, "sine", 0.075);
      } else if (ev.type === "laser_fire") {
        this._noise(0.52, 0.18, 760);
        this._tone(200, 88, 0.52, "sawtooth", 0.11);
      } else if (ev.type === "phase" || ev.type === "pickup") {
        this._tone(523, 784, 0.12, "triangle", 0.085);
        this._tone(784, 1046, 0.18, "triangle", 0.085, 0.085);
      } else if (ev.type === "player_hit") {
        // Dramatic multi-layered mecha breach explosion + reactor power-down + alarm!
        this._noise(0.75, 0.32, 165);
        this._noise(0.45, 0.22, 620, 0.04);
        this._tone(160, 28, 0.68, "sawtooth", 0.22);
        this._tone(420, 62, 0.55, "square", 0.14, 0.03);
        this._tone(720, 480, 0.14, "sawtooth", 0.11, 0.18);
        this._tone(720, 480, 0.16, "sawtooth", 0.10, 0.36);
      } else if (ev.type === "shield_on") {
        this._tone(340, 720, 0.14, "sine", 0.085);
        this._tone(510, 960, 0.12, "triangle", 0.055, 0.03);
      } else if (ev.type === "shield_block") {
        this._tone(980, 1480, 0.055, "triangle", 0.06);
      } else if (ev.type === "parry") {
        // Crisp metallic-golden anime parry clang + rising counter-chime!
        this._noise(0.11, 0.14, 2400);
        this._tone(880, 1760, 0.12, "triangle", 0.11);
        this._tone(1318, 2093, 0.16, "sine", 0.095, 0.04);
        if (ev.perfect) {
          this._tone(1760, 2637, 0.28, "sine", 0.11, 0.08);
          this._tone(2093, 3136, 0.34, "triangle", 0.07, 0.14);
        }
      } else if (ev.type === "special_launch") {
        this._noise(0.22, 0.16, 420);
        this._tone(240, 90, 0.26, "sawtooth", 0.1);
      } else if (ev.type === "solidarity_wave") {
        [392, 523, 659, 784, 1046].forEach((f, i) => this._tone(f, f * 1.01, 0.3, "triangle", 0.1, i * 0.06));
      } else if (ev.type === "tutorial_done") {
        this._tone(587, 880, 0.11, "triangle", 0.085);
        this._tone(880, 1175, 0.16, "triangle", 0.09, 0.08);
      } else if (ev.type === "rapid_burst") {
        this._tone(520, 1040, 0.09, "sawtooth", 0.08);
        this._tone(780, 1320, 0.11, "square", 0.065, 0.05);
      } else if (ev.type === "energy_empty") {
        this._tone(260, 130, 0.16, "sawtooth", 0.085);
      } else if (ev.type === "victory") {
        [523, 659, 784, 1046, 1318].forEach((f, i) => this._tone(f, f, 0.32, "triangle", 0.10, i * 0.13));
      }
    }
  }
}
