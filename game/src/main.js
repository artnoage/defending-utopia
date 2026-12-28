/**
 * Browser runtime controller for Bullethell Stage 01:
 *   - 1990s Anime Story Cutscene Player (Launch, Mid-Boss, Boss Intro, Victory)
 *   - First-class Gamepad / Controller support (Papifa-style live tester, analog movement,
 *     D-Pad menu navigation, Dual-Rumble haptics)
 *   - Multi-track FM-Synth Arcade Soundtrack (Title, Stage, Boss, Victory)
 *   - Full-Window 16:9 Viewport + Pause Menu + Collapsible Test & Scene Drawer
 */

import { DIFFICULTIES, DIFFICULTY_ORDER, FIXED_DT, LEADERS, STAGES } from "./constants.js";
import { GameEngine, branchAllowed, validCheckpoint } from "./engine.js";
import { ALL_BATTLE_SONGS, ArcadeAudio, SONG_TITLES, isBossOnlySong } from "./audio.js";
import { GamepadManager } from "./gamepad.js";
import { TouchController, isTouchCapable } from "./touch.js";
import { TutorialController } from "./tutorial.js";
import { BATTLE_CRIES, SPEAKERS, collectAllVoiceLines, getRadioComm, getStoryCutscene } from "./story.js";
import { HERO_LINES, allHeroLines, heroLines } from "./herolines.js";
import { ART_LOOK, BG_SET, GameRenderer } from "./renderer.js";

const BASE_LEADERS = ["marx", "lenin", "mao"];
const ALL_LEADERS = ["marx", "lenin", "mao", "rosa", "camus", "trotsky"];

export function bootGame() {
  const canvas = document.getElementById("game-canvas");
  const stageWrap = document.getElementById("stage-wrap");
  const startOverlay = document.getElementById("start-overlay");
  const hangarOverlay = document.getElementById("hangar-overlay");
  const branchOverlay = document.getElementById("branch-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const controlsOverlay = document.getElementById("controls-overlay");
  const drawer = document.getElementById("test-drawer");
  const statusEl = document.getElementById("status-bar");
  const padBadge = document.getElementById("pad-badge");
  const modalPadStatus = document.getElementById("modal-pad-status");
  const titleHint = document.getElementById("title-hint");

  const audio = new ArcadeAudio();
  const gamepad = new GamepadManager();
  const renderer = new GameRenderer(canvas);
  const urlDiff = (() => {
    try {
      const q = new URLSearchParams(window.location.search).get("diff")?.toLowerCase();
      if (q && DIFFICULTIES[q]) return q;
    } catch {}
    try {
      const saved = localStorage.getItem("du_difficulty")?.toLowerCase();
      if (saved && DIFFICULTIES[saved]) return saved;
    } catch {}
    return "easy";
  })();
  let selectedDifficulty = urlDiff;
  const engine = new GameEngine({ leaderId: "marx", seed: 1917, godMode: false, difficulty: selectedDifficulty });
  // Heroes comment on only some of the things that happen (story radio always plays)
  const HERO_TALK_CHANCE = 0.3;
  engine.heroTalks = () => Math.random() < HERO_TALK_CHANCE;
  const tutorial = new TutorialController(engine);
  const tutorialPanel = document.getElementById("tutorial-panel");
  const tutPadWrap = document.getElementById("tut-pad-wrap");
  const tutBody = document.getElementById("tut-body");
  const tutComplete = document.getElementById("tut-complete");
  const tutCountEl = document.getElementById("tut-count");
  const tutPhaseEl = document.getElementById("tut-phase");
  const tutTitleEl = document.getElementById("tut-title");
  const tutCaptionEl = document.getElementById("tut-caption");
  const tutLsKnob = document.getElementById("tut-ls-knob");
  const preloadStatusEl = document.getElementById("preload-status");
  const preloadBarFill = document.getElementById("preload-bar-fill");
  const preloadTextEl = document.getElementById("preload-text");

  const mobilePad = document.getElementById("mobile-pad");
  const skipBtn = document.getElementById("btn-skip-cutscene");
  // The whole area around the game picture steers too (landscape phones have dark side strips).
  const viewportShell = document.querySelector(".viewport-shell");
  const touch = new TouchController([viewportShell || canvas, mobilePad], canvas);
  touch.onFirstTouch = () => {
    audio.unlock();
    document.body.classList.add("touch-ui");
  };
  if (isTouchCapable()) document.body.classList.add("touch-ui");
  touch.bindActionButtons({
    fireBtn: document.getElementById("touch-fire"),
    shieldBtn: document.getElementById("touch-shield"),
    burstBtn: document.getElementById("touch-burst"),
    transformBtn: document.getElementById("touch-transform"),
    bombBtn: document.getElementById("touch-bomb"),
    focusBtn: document.getElementById("touch-focus"),
  });
  touch.bindActionButtons({
    fireBtn: document.getElementById("deck-fire"),
    shieldBtn: document.getElementById("deck-shield"),
    burstBtn: document.getElementById("deck-burst"),
    transformBtn: document.getElementById("deck-transform"),
    bombBtn: document.getElementById("deck-bomb"),
    focusBtn: document.getElementById("deck-focus"),
  });
  document.getElementById("touch-pause")?.addEventListener("click", () => {
    audio.unlock();
    setPaused(!paused);
  });
  skipBtn?.addEventListener("click", () => {
    audio.unlock();
    finishCutscene();
  });
  // Audio unlock & default title theme start are handled cleanly in onFirstGesture below

  let started = false;
  let paused = false;
  let controlsOpen = false;
  let hangarOpen = false;
  let branchOpen = false;
  let storyEnabled = true;
  let autoFire = false;
  let autoBot = false;
  let showDebug = false;
  let slowMo = false;
  let selectedLeader = "marx";
  let selectedStage = 1;
  let ngPlusMode = false;
  let ngPlusUnlocked = false;
  try { ngPlusUnlocked = localStorage.getItem("du_ngplus_unlocked") === "1"; } catch {}
  let introWatchedOnce = false;
  let pauseCursor = 0;
  let branchCursor = 0; // 0 = revolution, 1 = counter-revolution
  let homeCursor = 0;   // Home Menu controller focus index
  let campaignActive = false;
  const saveKey = "du_campaign_v1";
  const continueButton = document.getElementById("btn-home-continue");
  const homeButtons = ["btn-home-continue", "btn-home-newgame", "btn-home-ngplus", "btn-home-difficulty",
    "btn-home-tutorial", "btn-title-controls", "btn-home-songs", "btn-home-bgset"].map(id => document.getElementById(id));

  function readCampaign() {
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey));
      return validCheckpoint(saved, ngPlusUnlocked) ? saved : null;
    } catch { return null; }
  }

  const canSaveCampaign = () => campaignActive && !tutorial.active && !autoBot && !engine.godMode;
  function saveCampaign(section) {
    if (!canSaveCampaign()) return;
    const saved = engine.checkpoint(section);
    if (!validCheckpoint(saved, ngPlusUnlocked)) return;
    try { localStorage.setItem(saveKey, JSON.stringify(saved)); } catch { /* full or blocked */ }
  }

  function refreshContinue() {
    const s = readCampaign();
    continueButton.hidden = !s;
    const fresh = document.getElementById("btn-home-newgame");
    fresh.classList.toggle("home-cta", !s);
    fresh.classList.toggle("home-row", !!s);
    if (s) {
      const sections = { intro: "Intro", start: "Zone 1", mid1: "Mid-boss 1", zone2: "Zone 2", mid2: "Mid-boss 2", zone3: "Zone 3", boss: "Boss" };
      const stage = s.stage + (s.branch ? (s.branch === "counter" ? "B" : "A") : "");
      document.getElementById("continue-at").textContent =
        `${s.ngPlus ? "NG+ · " : ""}Stage ${stage} · ${sections[s.section]}\n${LEADERS[s.leaderId].name} · ${DIFFICULTIES[s.difficulty].label}`;
    }
    homeCursor = 0;
    syncHomeHighlight();
  }

  const unlockedLeaders = () => (ngPlusUnlocked ? ALL_LEADERS : BASE_LEADERS);

  function unlockNgPlus() {
    ngPlusUnlocked = true;
    try { localStorage.setItem("du_ngplus_unlocked", "1"); } catch {}
    syncButtons();
  }

  function openHangar(forNgPlus = false) {
    clearAllHeldInputs();
    ngPlusMode = Boolean(forNgPlus && ngPlusUnlocked);
    hangarOpen = true;
    startOverlay?.classList.add("hidden");
    hangarOverlay?.classList.remove("hidden");
    const ht = document.getElementById("hangar-title");
    if (ht) ht.textContent = ngPlusMode ? "NEW GAME+ — SELECT YOUR PILOT" : "SELECT YOUR PILOT";
    const hPill = document.getElementById("hangar-mode-pill");
    if (hPill) {
      hPill.classList.toggle("ngplus", ngPlusMode);
      hPill.textContent = ngPlusMode ? "New Game+ · All 4 Chapters" : "Campaign · Stages 1–3";
    }
    syncButtons();
    audio.playUiTick(false);
  }

  function closeHangarToHome() {
    clearAllHeldInputs();
    hangarOpen = false;
    hangarOverlay?.classList.add("hidden");
    startOverlay?.classList.remove("hidden");
    syncButtons();
    audio.playUiTick(false);
  }

  function syncBranchHighlight() {
    const cards = Array.from(document.querySelectorAll("[data-ng-branch]"));
    cards.forEach((c, i) => {
      const active = i === branchCursor;
      c.classList.toggle("focused", active);
      const pill = c.querySelector(".select-pill");
      if (pill) pill.textContent = active ? "▶ PRESS [A] / ENTER TO CONFIRM" : "← / → OR D-PAD TO SELECT";
    });
  }

  function setDifficulty(diffId, { announce = false } = {}) {
    const id = DIFFICULTIES[diffId] ? diffId : "easy";
    selectedDifficulty = id;
    engine.setDifficulty(id);
    try { localStorage.setItem("du_difficulty", id); } catch {}
    syncButtons();
    audio.playUiTick(false);
    if (announce && started) {
      const cfg = DIFFICULTIES[id];
      engine.showBanner(`DIFFICULTY — ${cfg.badge}`, cfg.summary, 2.0, id === "hard" ? "#fb7185" : id === "medium" ? "#fde047" : "#86efac");
    }
  }

  function cycleDifficulty(delta = 1) {
    const idx = Math.max(0, DIFFICULTY_ORDER.indexOf(selectedDifficulty));
    const next = DIFFICULTY_ORDER[(idx + delta + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length];
    setDifficulty(next);
  }

  function getHomeButtons() {
    return homeButtons.filter(el => el && !el.hidden && !(el.id === "btn-home-ngplus" && !ngPlusUnlocked));
  }

  function syncHomeHighlight() {
    homeButtons.forEach(el => el?.classList.remove("focused"));
    const btns = getHomeButtons();
    if (!btns.length) return;
    homeCursor = ((homeCursor % btns.length) + btns.length) % btns.length;
    btns[homeCursor]?.classList.add("focused");
  }

  function syncTutorialUI(pad) {
    if (!tutorialPanel) return;
    if (!tutorial.active) {
      tutorialPanel.classList.add("hidden");
      return;
    }
    const vs = tutorial.getViewState(activeKb());
    tutorialPanel.classList.remove("hidden");
    tutorialPanel.dataset.phase = vs.phase;
    const isComplete = vs.phase === "complete";
    tutPadWrap?.classList.toggle("hidden", isComplete);
    tutBody?.classList.toggle("hidden", isComplete);
    tutComplete?.classList.toggle("hidden", !isComplete);
    if (isComplete) return;

    if (tutCountEl) tutCountEl.textContent = `${vs.index + 1} / ${vs.total}`;
    if (tutPhaseEl) {
      tutPhaseEl.textContent = vs.phase === "watch" ? "WATCH"
        : vs.phase === "gap" ? "GET READY"
        : vs.phase === "try" ? "YOUR TURN"
        : "✓ NICE!";
    }
    if (tutTitleEl) tutTitleEl.textContent = vs.title;
    if (tutCaptionEl) tutCaptionEl.textContent = vs.caption;

    const targetSet = new Set(vs.padKeys || []);
    const activeSet = new Set();
    let lsX = 0;
    let lsY = 0;
    if (vs.phase === "watch") {
      for (const k of vs.demoPadVis.press || []) activeSet.add(k);
      lsX = vs.demoPadVis.ls?.[0] || 0;
      lsY = vs.demoPadVis.ls?.[1] || 0;
    } else if (vs.phase === "try" || vs.phase === "done") {
      const kb = activeKb();
      const kX = (keys.has(kb.move.right) ? 1 : 0) - (keys.has(kb.move.left) ? 1 : 0);
      const kY = (keys.has(kb.move.down) ? 1 : 0) - (keys.has(kb.move.up) ? 1 : 0);
      lsX = Math.abs(pad?.moveX || 0) > 0.05 ? pad.moveX : kX;
      lsY = Math.abs(pad?.moveY || 0) > 0.05 ? pad.moveY : kY;
      if (kb.fire.some((c) => keys.has(c)) || pad?.fire) activeSet.add("X");
      if (keys.has(kb.burst) || pad?.rapidBurstEdge) activeSet.add("LT");
      if (keys.has(kb.shield) || pad?.shield) activeSet.add("B");
      if (keys.has(kb.transform) || pad?.transform) activeSet.add("Y");
      if (keys.has(kb.comrade) || pad?.bomb) activeSet.add("A");
      if (Math.hypot(lsX, lsY) > 0.2) activeSet.add("LS");
    }
    tutorialPanel.querySelectorAll("[data-tpad]").forEach((el) => {
      const key = el.getAttribute("data-tpad");
      el.classList.toggle("target", targetSet.has(key));
      el.classList.toggle("on", activeSet.has(key));
    });
    if (tutLsKnob) {
      tutLsKnob.setAttribute("cx", (58 + Math.max(-1, Math.min(1, lsX)) * 10).toFixed(1));
      tutLsKnob.setAttribute("cy", (66 + Math.max(-1, Math.min(1, lsY)) * 10).toFixed(1));
    }
  }

  function startTutorialMode() {
    campaignActive = false;
    audio.unlock();
    clearAllHeldInputs();
    paused = false;
    hangarOpen = false;
    branchOpen = false;
    controlsOpen = false;
    activeCutscene = null;
    audio.stopVoice();
    started = true;
    startOverlay?.classList.add("hidden");
    hangarOverlay?.classList.add("hidden");
    branchOverlay?.classList.add("hidden");
    pauseOverlay?.classList.add("hidden");
    controlsOverlay?.classList.add("hidden");
    engine.reset(selectedLeader, 1917, 1, null, false);
    tutorial.start();
    syncTutorialUI(null);
    syncButtons();
    audio.setTrack("stage1");
    audio.playUiTick(true);
  }

  function exitTutorialToHome() {
    if (tutorial.active) tutorial.stop();
    tutorialPanel?.classList.add("hidden");
    returnToHomeMenu();
  }

  function openBranchChoice() {
    clearAllHeldInputs();
    branchOpen = true;
    closeRepick();
    branchCursor = engine.leaderId === "trotsky" ? 1 : 0;
    branchOverlay?.classList.remove("hidden");
    syncBranchHighlight();
    audio.playUiTick(true);
  }

  function returnToHomeMenu() {
    campaignActive = false;
    clearAllHeldInputs();
    if (tutorial.active) tutorial.stop();
    tutorialPanel?.classList.add("hidden");
    paused = false;
    started = false;
    hangarOpen = false;
    branchOpen = false;
    activeCutscene = null;
    audio.stopVoice();
    pauseOverlay?.classList.add("hidden");
    hangarOverlay?.classList.add("hidden");
    branchOverlay?.classList.add("hidden");
    startOverlay?.classList.remove("hidden");
    engine.reset(selectedLeader, 1917, 1, null, false);
    syncButtons();
    refreshContinue();
    audio.setTrack("title");
  }

  // Route rules: Marx, Lenin and Mao never join the counter-revolution, and Trotsky only fights in it.
  // Choosing a route the pilot refuses asks for a new pilot instead.
  let repickBranch = null;
  let repickCursor = 0;
  const repickLeaders = () => unlockedLeaders().filter((lid) => branchAllowed(lid, repickBranch));
  function openRepick(branchId) {
    repickBranch = branchId;
    repickCursor = 0;
    const name = LEADERS[engine.leaderId]?.name || "This pilot";
    const msg = branchId === "counter"
      ? `${name} will never betray the revolution!`
      : `${name} only fights in the counter-revolution!`;
    const box = document.getElementById("branch-repick");
    const msgEl = document.getElementById("branch-repick-msg");
    const list = document.getElementById("branch-repick-pilots");
    if (msgEl) msgEl.textContent = msg;
    if (list) {
      const assetBase = document.querySelector('meta[name="asset-base"]')?.content || "assets";
      list.innerHTML = "";
      repickLeaders().forEach((lid, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "repick-pilot";
        b.dataset.repick = lid;
        b.innerHTML = `<img src="${assetBase}/portrait_${lid}.webp" alt=""><span>${LEADERS[lid].name}</span>`;
        b.addEventListener("mouseenter", () => { repickCursor = i; syncRepick(); });
        b.addEventListener("click", () => { audio.unlock(); repickPilot(lid); });
        list.appendChild(b);
      });
    }
    box?.classList.remove("hidden");
    syncRepick();
    audio.playUiTick(true);
  }
  function syncRepick() {
    document.querySelectorAll("[data-repick]").forEach((b, i) => b.classList.toggle("focused", i === repickCursor));
  }
  function closeRepick() {
    repickBranch = null;
    document.getElementById("branch-repick")?.classList.add("hidden");
  }
  function repickPilot(lid) {
    const branchId = repickBranch;
    closeRepick();
    engine.setLeader(lid);
    selectedLeader = lid;
    audio.preloadBatch({ voiceIds: allHeroLines(lid).map((l) => l.voiceId) });
    engine.showBanner(`${LEADERS[lid].name} TAKES THE COCKPIT!`, branchId === "counter" ? "Counter-Revolution" : "Revolution", 2.2, LEADERS[lid].accent);
    chooseNgPlusBranch(branchId);
  }

  function chooseNgPlusBranch(branchId) {
    if (!branchAllowed(engine.leaderId, branchId)) { openRepick(branchId); return; }
    closeRepick();
    clearAllHeldInputs();
    branchOpen = false;
    branchOverlay?.classList.add("hidden");
    engine.ngPlus = true;
    if (engine.stageIndex !== 4) {
      engine.reset(engine.leaderId, 1917, 4, null, true);
    }
    // Both Revolution AND Counter-Revolution launch a full playable Stage 4 campaign!
    // Counter-Revolution Stage 4B fights against the Revolutionaries (Lenin/Marx, Mao/Rosa & The Revolution Robot)!
    engine.setNgPlusBranch(branchId === "counter" ? "counter" : "revolution");
    saveCampaign("start");
    updateMusicTrack();
    syncButtons();
  }

  // Keyboard Layout Presets: "millennial" (WASD + IOPKL;) or "boomer" (Arrows + AQWSDE)
  const KB_LAYOUTS = {
    millennial: {
      id: "millennial",
      label: "Millennial",
      shortHint: "WASD Move · K/Space Fire · I Burst · L Iron Curtain · O Hammer↔Sickle · ; Comrade · P Focus",
      move: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" },
      fire: ["KeyK", "Space"],
      burst: "KeyI",
      shield: "KeyL",
      transform: "KeyO",
      comrade: "Semicolon",
      focus: ["KeyP", "ShiftLeft", "ShiftRight"],
      table: {
        move: "W A S D",
        fire: "K / Space",
        burst: "I",
        shield: "L",
        transform: "O",
        comradeTap: "Tap ;",
        comradeHold: "Hold ; (0.5s)",
        focus: "P / Shift",
        pause: "F1 / ~ / Esc",
      },
    },
    boomer: {
      id: "boomer",
      label: "Boomer",
      shortHint: "Arrows Move · A/Space Fire · Q Burst · S Iron Curtain · W Hammer↔Sickle · D Comrade · E Focus",
      move: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" },
      fire: ["KeyA", "Space"],
      burst: "KeyQ",
      shield: "KeyS",
      transform: "KeyW",
      comrade: "KeyD",
      focus: ["KeyE", "ShiftLeft", "ShiftRight"],
      table: {
        move: "Arrow Keys",
        fire: "A / Space",
        burst: "Q",
        shield: "S",
        transform: "W",
        comradeTap: "Tap D",
        comradeHold: "Hold D (0.5s)",
        focus: "E / Shift",
        pause: "P / F1 / Esc",
      },
    },
  };
  let kbLayoutId = "millennial";
  try {
    const saved = localStorage.getItem("du_kb_layout");
    if (saved && KB_LAYOUTS[saved]) kbLayoutId = saved;
  } catch {}
  const activeKb = () => KB_LAYOUTS[kbLayoutId] || KB_LAYOUTS.millennial;

  // Active full-canvas anime cutscene state
  let activeCutscene = null; // { data, lineIndex, charCount, elapsed, onDone }

  const keys = new Set();
  const keyDownAt = new Map();
  let pendingKeyFireEdge = false;
  let pendingKeyBurstEdge = false;

  const GAME_KEYS = new Set([
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    "KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE",
    "KeyI", "KeyO", "KeyP", "KeyK", "KeyL", "Semicolon",
    "Space", "ShiftLeft", "ShiftRight", "Tab", "Backspace", "F1", "Backquote",
  ]);

  function clearAllHeldInputs() {
    keys.clear();
    keyDownAt.clear();
    pendingKeyFireEdge = false;
    pendingKeyBurstEdge = false;
    touch.reset();
    gamepad.latchHeldButtons();
    if (engine?.player) {
      engine.player.prevBombHeld = false;
      engine.player.comradeHoldTimer = 0;
      engine.player.comradeConsumedThisHold = false;
      engine.player.prevTransformHeld = false;
    }
  }

  function openControlsModal() {
    clearAllHeldInputs();
    controlsOpen = true;
    controlsOverlay?.classList.remove("hidden");
    audio.playUiTick(false);
  }

  function closeControlsModal() {
    clearAllHeldInputs();
    controlsOpen = false;
    controlsOverlay?.classList.add("hidden");
    audio.playUiTick(false);
  }

  // ---- Song chooser (home menu and pause menu): two columns of songs, then "Done" ----
  const songsOverlay = document.getElementById("songs-overlay");
  const songCells = [];
  let songsOpen = false;
  let songCursor = 0;
  const songsOnLabel = () => `${ALL_BATTLE_SONGS.length - audio.songsOff.size} of ${ALL_BATTLE_SONGS.length}`;

  function syncSongs(note = "") {
    songCells.forEach((cell, i) => {
      cell.classList.toggle("active", i === songCursor);
      if (!cell.dataset.song) return;
      const on = !audio.songsOff.has(cell.dataset.song);
      cell.classList.toggle("off", !on);
      cell.setAttribute("aria-pressed", String(on));
      cell.classList.toggle("playing", cell.dataset.song === audio._bgmTrackKey);
    });
    const info = document.getElementById("songs-note");
    if (info) {
      info.textContent = note || `${songsOnLabel()} on. Switching a song on plays it.`;
      info.classList.toggle("warn", !!note);
    }
    for (const id of ["home-songs-state", "pause-songs-state"]) {
      const el = document.getElementById(id);
      if (el) el.textContent = `${songsOnLabel()} ↗`;
    }
  }

  function buildSongs() {
    const list = document.getElementById("songs-list");
    if (!list) return;
    const addCell = (parent, html, run) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pause-btn song-cell";
      b.innerHTML = html;
      const i = songCells.push(b) - 1;
      b.addEventListener("mouseenter", () => { songCursor = i; syncSongs(); });
      b.addEventListener("click", () => { audio.unlock(); songCursor = i; run(); });
      parent.appendChild(b);
      return b;
    };
    for (const file of ALL_BATTLE_SONGS) {
      const tag = isBossOnlySong(file) ? `<span class="pause-side">boss fights</span>` : "";
      addCell(list, `<span class="song-name"><i aria-hidden="true"></i>${SONG_TITLES[file]}</span>${tag}`, () => {
        const ok = audio.toggleSong(file);
        syncSongs(ok ? "" : "One song has to stay on. For silence, turn the music off.");
        audio.playUiTick(ok);
      }).dataset.song = file;
    }
    addCell(list, "<span>Switch all on</span>", () => { audio.allSongsOn(); syncSongs(); audio.playUiTick(true); });
    addCell(document.getElementById("songs-foot"), "<span>Done</span>", closeSongs);
    syncSongs();
  }

  function openSongs() {
    clearAllHeldInputs();
    songsOpen = true;
    songCursor = 0;
    songsOverlay?.classList.remove("hidden");
    syncSongs();
    audio.playUiTick(false);
  }

  function closeSongs() {
    clearAllHeldInputs();
    songsOpen = false;
    songsOverlay?.classList.add("hidden");
    audio.settleSong();
    syncSongs();
    syncPauseHighlight();
    audio.playUiTick(false);
  }

  function moveSongCursor(dx, dy) {
    const done = songCells.length - 1; // full-width last row
    if (dy > 0) songCursor = songCursor === done ? 0 : Math.min(done, songCursor + 2);
    else if (dy < 0) songCursor = songCursor === done ? (done - 1) & ~1 : songCursor < 2 ? done : songCursor - 2;
    else if (dx && songCursor !== done && (songCursor ^ 1) < done) songCursor ^= 1;
    syncSongs();
    songCells[songCursor]?.scrollIntoView?.({ block: "nearest" });
    audio.playUiTick(false);
  }

  function restartLevel(stageIdx = engine.stageIndex) {
    const branch = engine.ngPlusBranch;
    clearAllHeldInputs();
    audio.stopVoice();
    if (stageIdx === 1) engine.ngPlusBranch = "revolution";
    engine.reset(engine.leaderId, 1917, stageIdx, null, engine.ngPlus);
    if (stageIdx === 4) engine.setNgPlusBranch(branch);
    selectedStage = stageIdx;
    saveCampaign("start");
    updateMusicTrack();
    syncButtons();
  }

  audio.onSongChange = (file) => {
    if (ALL_BATTLE_SONGS.includes(file)) renderer.songToast = { title: SONG_TITLES[file] || "", until: performance.now() + 5000 };
  };

  // ---- Pause menu (also opens by itself when the last life is gone) ----
  let pauseArmed = null; // action waiting for its second press
  let pauseQuipAt = -Infinity;
  let gameOverAt = 0;
  const pauseRows = () => Array.from(document.querySelectorAll("[data-pause-act]")).filter((b) => !b.hidden);

  function setPaused(next) {
    if (!started || activeCutscene) return;
    const failed = engine.mode === "game_over";
    if (!next && failed && paused) return; // nothing to resume: pick a restart
    clearAllHeldInputs();
    paused = next;
    pauseCursor = 0;
    pauseArmed = null;
    pauseOverlay?.classList.toggle("hidden", !paused);
    if (paused) fillPauseMenu(failed);
    syncPauseHighlight();
    audio.playUiTick(false);
  }

  function fillPauseMenu(failed) {
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    const lid = engine.leaderId;
    const spk = SPEAKERS[lid];
    const row = (act) => document.querySelector(`[data-pause-act="${act}"]`);
    const tut = tutorial.active;
    pauseOverlay.classList.toggle("failed", failed);
    pauseOverlay.style.setProperty("--hero", spk.color);
    row("resume").hidden = failed;
    row("restart_game").hidden = tut;
    set("pause-title", failed ? "MECHA DESTROYED" : "PAUSED");
    const code = engine.stageIndex === 4 ? (engine.ngPlusBranch === "counter" ? "LEVEL 4B" : "LEVEL 4A") : `LEVEL ${engine.stageIndex}`;
    const diffBadge = DIFFICULTIES[engine.difficulty]?.badge || "EASY";
    set("pause-stage", tut ? "TUTORIAL" : `${code} · ${engine.stage.title} · ${diffBadge}`);
    set("pause-restart-label", tut ? "Restart tutorial" : `Restart level ${engine.stageIndex}`);
    set("pause-score", `Score ${Math.floor(engine.score).toLocaleString("en-US")}`);
    set("pause-hero", spk.name);
    const img = document.getElementById("pause-portrait");
    if (img) img.src = renderer.assets[spk.portrait]?.src || `${audio.voiceBase.replace(/\/voices$/, "")}/${spk.portrait}.webp`;
    const quip = failed ? null : pickHeroLine("pause", lid);
    const last = failed && lastLine.get(`over:${lid}`);
    set("pause-quote", `“${quip?.text || heroLines("over", lid).find((l) => l.voiceId === last)?.text || heroLines("over", lid)[0].text}”`);
    const now = performance.now();
    if (quip && !audio._voiceSpeaking && now - pauseQuipAt > 30000) {
      pauseQuipAt = now;
      audio.playVoice(quip.voiceId, { interrupt: false });
    }
  }

  function syncPauseHighlight() {
    const btns = pauseRows();
    document.querySelectorAll("[data-pause-act]").forEach((b) => {
      b.classList.toggle("active", b === btns[pauseCursor]);
      b.classList.toggle("armed", b.dataset.pauseAct === pauseArmed);
    });
    document.querySelectorAll("[data-vol]").forEach((b) => {
      const v = audio.vol[b.dataset.vol];
      const off = audio.muted || (b.dataset.vol === "music" && !audio.musicEnabled) || (b.dataset.vol === "voice" && !audio.voicesEnabled);
      b.style.setProperty("--lvl", `${off ? 0 : v * 10}%`);
      const num = b.querySelector(".pause-val");
      if (num) num.textContent = off || v === 0 ? "OFF" : String(v);
    });
    const song = document.getElementById("pause-song");
    if (song) song.textContent = audio.songTitle();
  }

  function movePauseCursor(delta) {
    const n = pauseRows().length;
    pauseCursor = (pauseCursor + delta + n) % n;
    pauseArmed = null;
    syncPauseHighlight();
    audio.playUiTick(false);
  }

  /** Left/right on a volume row changes it; on the song row it skips to the next song. */
  function adjustPauseRow(delta, row = pauseRows()[pauseCursor]) {
    if (row?.dataset.vol) {
      audio.stepVolume(row.dataset.vol, delta);
      syncButtons();
      if (row.dataset.vol === "voice") heroLinePreview();
    } else if (row?.dataset.pauseAct === "song") audio.nextSong();
    else return;
    syncPauseHighlight();
    audio.playUiTick(false);
  }
  function heroLinePreview() {
    const l = !audio._voiceSpeaking && pickHeroLine("pause", engine.leaderId);
    if (l) audio.playVoice(l.voiceId, { interrupt: false });
  }

  function playCurrentCutsceneVoice() {
    if (!activeCutscene) return;
    const sc = activeCutscene;
    const idx = sc.lineIndex;
    const line = sc.data.lines[idx];
    sc.voiceFinished = false;
    sc.postVoiceWait = 0;
    sc.minSlideSec = Math.max(2.6, (line?.text?.length || 40) / 22);
    if (!line?.voiceId || !audio.voicesEnabled || audio.muted) {
      sc.voiceFinished = true;
      return;
    }
    const startedOk = audio.playVoice(line.voiceId, {
      interrupt: true,
      onEnded: (playedOk) => {
        if (activeCutscene === sc && sc.lineIndex === idx) {
          sc.voiceFinished = true;
          if (!playedOk) {
            // Audio was blocked/unavailable -> rely on readable minSlideSec timer
            sc.fallbackTimerOnly = true;
          }
        }
      },
    });
    if (!startedOk) {
      sc.voiceFinished = true;
      sc.fallbackTimerOnly = true;
    }
  }

  function startCutscene(sceneId, onDone = null) {
    clearAllHeldInputs();
    const data = getStoryCutscene(sceneId, engine.leaderId);
    if (!data) {
      onDone?.();
      return;
    }
    audio.unlock();
    if (data.music) audio.setTrack(data.music);
    activeCutscene = {
      data,
      lineIndex: 0,
      charCount: 0,
      elapsed: 0,
      lineElapsed: 0,
      voiceFinished: false,
      fallbackTimerOnly: false,
      postVoiceWait: 0,
      minSlideSec: 3.0,
      onDone,
    };
    playCurrentCutsceneVoice();
  }

  function nextCutsceneSlide() {
    if (!activeCutscene) return;
    activeCutscene.lineIndex++;
    if (activeCutscene.lineIndex >= activeCutscene.data.lines.length) {
      finishCutscene();
    } else {
      activeCutscene.charCount = 0;
      activeCutscene.lineElapsed = 0;
      activeCutscene.voiceFinished = false;
      activeCutscene.fallbackTimerOnly = false;
      activeCutscene.postVoiceWait = 0;
      playCurrentCutsceneVoice();
    }
  }

  function finishCutscene() {
    if (!activeCutscene) return;
    clearAllHeldInputs();
    audio.stopVoice();
    const cb = activeCutscene.onDone;
    activeCutscene = null;
    audio.playUiTick(true);
    cb?.();
    updateMusicTrack();
  }

  // Phones: hide the browser bars and hold landscape for the run (Android; iPhone Safari has no such API).
  function enterPhoneFullscreen() {
    const phone = document.body.classList.contains("touch-ui") && Math.min(innerWidth, innerHeight) <= 540;
    const root = document.documentElement;
    if (!phone || document.fullscreenElement || !root.requestFullscreen) return;
    root.requestFullscreen({ navigationUI: "hide" })
      .then(() => screen.orientation?.lock?.("landscape"))
      .catch(() => {});
  }

  function launchGame(saved = null) {
    audio.unlock();
    enterPhoneFullscreen();
    clearAllHeldInputs();
    if (saved) {
      if (!engine.restoreCheckpoint(saved, ngPlusUnlocked)) { refreshContinue(); return; }
      selectedLeader = engine.leaderId;
      selectedDifficulty = engine.difficulty;
      ngPlusMode = engine.ngPlus;
    } else {
      ngPlusMode = Boolean(ngPlusMode && ngPlusUnlocked);
      engine.ngPlusBranch = "revolution";
      engine.reset(selectedLeader, 1917, 1, null, ngPlusMode, selectedDifficulty);
    }
    selectedStage = engine.stageIndex;
    campaignActive = true;
    if (!saved) saveCampaign("start");
    audio.preloadBatch({ voiceIds: allHeroLines(selectedLeader).map((l) => l.voiceId) });
    started = true;
    paused = false;
    hangarOpen = false;
    branchOpen = false;
    startOverlay?.classList.add("hidden");
    hangarOverlay?.classList.add("hidden");
    branchOverlay?.classList.add("hidden");
    pauseOverlay?.classList.add("hidden");
    syncButtons();
    if (saved) {
      if (saved.section === "intro") playStageIntro();
      else updateMusicTrack();
      return;
    }
    startCutscene("intro_story", () => {
      startCutscene("s1_launch", () => audio.setTrack("stage1"));
    });
  }

  async function transitionToNextStage() {
    const nextStageIdx = engine.stageIndex + 1;
    const maxStage = engine.ngPlus ? 4 : 3;
    if (nextStageIdx > maxStage) return;
    if (nextStageIdx <= 4 && stagePreloadPromises[nextStageIdx]) {
      engine.showBanner(`PRELOADING STAGE 0${nextStageIdx}...`, "Buffering full level into memory for smooth play!", 10, "#38f2ff");
      try { await stagePreloadPromises[nextStageIdx]; } catch {}
    }
    if (!started || engine.mode !== "stage_clear" || engine.stageIndex + 1 !== nextStageIdx || !engine.advanceToNextStage()) return;
    selectedStage = engine.stageIndex;
    syncButtons();
    playStageIntro();
  }

  function playStageIntro() {
    const nextIntro = engine.stage.introScene;
    if (engine.stageIndex === 4 && engine.ngPlus) {
      startCutscene("s4_intro", () => openBranchChoice());
    } else if (nextIntro) {
      startCutscene(nextIntro, () => { saveCampaign("start"); updateMusicTrack(); });
    } else {
      updateMusicTrack();
    }
  }

  function updateMusicTrack() {
    if (activeCutscene) {
      if (activeCutscene.data.music) audio.setTrack(activeCutscene.data.music);
      return;
    }
    if (!started) {
      audio.setTrack("title");
      return;
    }
    if (engine.mode === "stage_clear" || engine.mode === "campaign_clear") {
      audio.setTrack("victory");
      return;
    }
    const hasBoss = engine.enemies.some((e) => e.isBoss || e.isMidBoss);
    if (hasBoss) {
      audio.setTrack("boss");
    } else {
      audio.setTrack(
        engine.stageIndex === 1 ? "stage1" :
        engine.stageIndex === 2 ? "stage2" :
        engine.stageIndex === 3 ? "stage3" : "stage4"
      );
    }
  }

  // Shuffle bag per hero and kind: every line is heard once before any repeats
  const lineBags = new Map();
  const lastLine = new Map();
  const OLD_CRIES = { transform: 6, plane: 6, bomb: 6, propaganda: 1, intervene: 1, hit: 1 };
  function pickHeroLine(kind, leaderId) {
    const lid = ALL_LEADERS.includes(leaderId) ? leaderId : "marx";
    const key = `${kind}:${lid}`;
    let bag = lineBags.get(key);
    if (!bag?.length) {
      bag = heroLines(kind, lid);
      for (let n = 1; n <= (OLD_CRIES[kind] || 0); n++) {
        const voiceId = kind === "plane" ? `cry_plane_${lid}_${n}` : `cry_${kind}_${lid}${n > 1 ? `_${n}` : ""}`;
        bag.push({ voiceId, speakerId: lid, text: BATTLE_CRIES[voiceId].text });
      }
      const bark = getRadioComm(`bark_${kind}`, lid);
      if (bark) bag.push({ voiceId: bark.voiceId, speakerId: lid, text: bark.text });
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag[bag.length - 1].voiceId === lastLine.get(key)) bag.unshift(bag.pop());
      lineBags.set(key, bag);
    }
    const chosen = bag.pop();
    if (chosen) lastLine.set(key, chosen.voiceId);
    return chosen;
  }

  const lineSeconds = (text) => 1.3 + text.length / 15;

  /** Hero one-liner: voice plus the communication box (the only place where heroes "speak" in battle). */
  function heroSay(kind, leaderId, { interrupt = true } = {}) {
    if (!interrupt && (audio._voiceSpeaking || engine.radioComm)) return false;
    if (kind !== "over" && !engine.heroTalks()) return false; // the last words also appear on the game-over menu
    const l = pickHeroLine(kind, leaderId);
    if (!l) return false;
    const duration = lineSeconds(l.text);
    engine.radioComm = { key: "hero", kind, leaderId, timer: duration, duration, line: { ...l, speaker: SPEAKERS[l.speakerId] } };
    audio.playVoice(l.voiceId, { interrupt: true });
    return true;
  }
  // Quips for things that happen all the time: only when nobody is talking, and not too often
  let lastQuipAt = -Infinity;
  function heroQuip(kind, leaderId, gapSec) {
    const now = performance.now();
    if (tutorial.active || now - lastQuipAt < gapSec * 1000) return;
    if (heroSay(kind, leaderId, { interrupt: false })) lastQuipAt = now;
  }

  function handleEngineEvents(events) {
    if (!events.length) return;
    audio.playEvents(events);
    for (const ev of events) {
      if (ev.type === "checkpoint") {
        saveCampaign(ev.section);
      } else if (ev.type === "victory" && engine.mode === "campaign_clear" && canSaveCampaign()) {
        try { localStorage.removeItem(saveKey); } catch { /* storage disabled */ }
        campaignActive = false;
      } else if (ev.type === "transform") {
        gamepad.rumble(0.28, 0.55, 130);
        const canCutOldTransform = /^(transform|plane)$/.test(engine.radioComm?.kind || "");
        heroSay(ev.toRobot ? "transform" : "plane", ev.leader, { interrupt: canCutOldTransform });
      } else if (ev.type === "bomb") {
        gamepad.rumble(0.90, 0.72, 420);
        heroSay("bomb", ev.leader);
      } else if (ev.type === "wingmen") {
        gamepad.rumble(0.65, 0.55, 240);
        heroSay("bomb", ev.leader);
      } else if (ev.type === "propaganda") {
        gamepad.rumble(0.45, 0.70, 260);
        heroSay("propaganda", ev.leader);
      } else if (ev.type === "intervention") {
        gamepad.rumble(0.35, 0.65, 200);
        heroSay("intervene", ev.leader);
      } else if (ev.type === "ngplus_unlock") {
        unlockNgPlus();
      } else if (ev.type === "revolution_combine") {
        gamepad.rumble(0.95, 0.85, 520);
        heroSay("bomb", ev.leader);
      } else if (ev.type === "revolution_lock") {
        gamepad.rumble(0.75, 0.90, 140);
      } else if (ev.type === "revolution_beam") {
        gamepad.rumble(1.0, 0.90, 800);
      } else if (ev.type === "player_hit") {
        gamepad.rumble(1.0, 0.95, 520);
        if (ev.leader) heroSay(ev.livesLeft > 0 ? "hit" : "over", ev.leader);
      } else if (ev.type === "rapid_burst") {
        gamepad.rumble(0.55, 0.72, 160);
        heroQuip("burst", engine.leaderId, 14);
      } else if (ev.type === "shield_block") {
        gamepad.rumble(0.22, 0.42, 70);
      } else if (ev.type === "parry") {
        gamepad.rumble(ev.perfect ? 0.95 : 0.62, 0.85, ev.perfect ? 300 : 220);
        heroQuip("parry", engine.leaderId, ev.perfect ? 6 : 14);
      } else if (ev.type === "tutorial_done") {
        gamepad.rumble(0.24, 0.55, 130);
      } else if (ev.type === "energy_empty") {
        gamepad.rumble(0.38, 0.22, 110);
      } else if (ev.type === "phase") {
        gamepad.rumble(0.72, 0.60, 300);
      } else if (ev.type === "explode" && ev.big) {
        gamepad.rumble(0.60, 0.45, 240);
      } else if (ev.type === "pickup") {
        gamepad.rumble(0.15, 0.38, 85);
      } else if (ev.type === "radio") {
        let rc = getRadioComm(ev.key, ev.leaderId);
        if (ev.key.startsWith("bark_")) {
          const kind = ev.key.slice(5);
          const l = pickHeroLine(ev.detail ? `${kind}_${ev.detail}` : kind, ev.leaderId);
          if (l) rc = { ...l, speaker: SPEAKERS[l.speakerId] };
          if (engine.radioComm && rc) {
            engine.radioComm.line = rc;
            engine.radioComm.timer = engine.radioComm.duration = Math.max(engine.radioComm.duration, lineSeconds(rc.text));
          }
        }
        if (rc?.voiceId) audio.playVoice(rc.voiceId, { interrupt: true });
      } else if (ev.type === "stage_clear") {
        saveCampaign("intro");
        audio.playEvents([{ type: "victory" }]);
        if (storyEnabled && ev.victoryScene) {
          startCutscene(ev.victoryScene, () => transitionToNextStage());
        } else {
          setTimeout(() => transitionToNextStage(), 1800);
        }
      } else if (ev.type === "cutscene") {
        const isEndingScene = ev.sceneId === "first_ending" || ev.sceneId === "outro_story"
          || ev.sceneId === "s4_counter_ending" || ev.sceneId === "s3_ending" || ev.sceneId === "s4_ending";
        if (storyEnabled && !autoBot) {
          startCutscene(ev.sceneId, isEndingScene ? returnToHomeMenu : null);
        } else if (isEndingScene) {
          setTimeout(returnToHomeMenu, 2600);
        }
      }
    }
  }

  function selectStage(num) {
    if (!STAGES[num]) return;
    selectedStage = num;
    document.querySelectorAll("[data-pick-stage]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.pickStage) === num);
    });
    engine.reset(selectedLeader, 1917, selectedStage);
    audio.playUiTick(false);
    syncButtons();
  }

  function selectLeader(lid) {
    if (!LEADERS[lid]) return;
    if (LEADERS[lid].unlockable && !ngPlusUnlocked) {
      audio.playUiTick(false);
      return;
    }
    selectedLeader = lid;
    document.querySelectorAll("[data-pick-leader]").forEach((b) => {
      b.classList.toggle("active", b.dataset.pickLeader === lid);
    });
    engine.reset(selectedLeader, 1917, selectedStage, null, ngPlusMode);
    audio.playUiTick(false);
    syncButtons();
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      stageWrap?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  // Cutscenes auto-advance smoothly one slide after another (no manual click/Space required)
  canvas?.addEventListener("click", () => {
    audio.unlock();
  });

  // Blur any toolbar/overlay button right after click so Space/Enter never re-triggers it during battle!
  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("button");
    if (btn) btn.blur();
  }, true);

  const keyDown = (e) => {
    audio.unlock();
    gamepad.lastUsedDevice = "keyboard";
    const code = e.code;

    // Never let Alt/Ctrl/Meta browser shortcuts trap keys in the held set!
    if (code === "AltLeft" || code === "AltRight" || code === "MetaLeft" || code === "MetaRight" || code === "ControlLeft" || code === "ControlRight") {
      clearAllHeldInputs();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) {
      clearAllHeldInputs();
      return;
    }

    if (GAME_KEYS.has(code)) {
      e.preventDefault();
    }

    // If a UI button still holds focus, blur it immediately so Space/Enter never hijacks battle controls
    if (document.activeElement && document.activeElement.tagName === "BUTTON") {
      document.activeElement.blur();
    }

    if (controlsOpen) {
      if (code === "Escape" || code === "KeyB" || code === "Enter") closeControlsModal();
      return;
    }

    if (songsOpen) {
      if (code === "Escape" || code === "Backspace" || code === "F1" || code === "KeyB") closeSongs();
      else if (code === "ArrowDown" || code === "KeyS") moveSongCursor(0, 1);
      else if (code === "ArrowUp" || code === "KeyW") moveSongCursor(0, -1);
      else if (code === "ArrowRight" || code === "KeyD") moveSongCursor(1, 0);
      else if (code === "ArrowLeft" || code === "KeyA") moveSongCursor(-1, 0);
      else if ((code === "Enter" || code === "Space") && !e.repeat) {
        e.preventDefault();
        songCells[songCursor]?.click();
      }
      return;
    }

    if (activeCutscene) {
      // Fullscreen-safe intro/cutscene skip! Enter / Space / Backspace / Tab skip WITHOUT exiting fullscreen!
      if (code === "Enter" || code === "Space" || code === "Backspace" || code === "Tab") {
        e.preventDefault();
        finishCutscene();
      } else if (code === "Escape" && !document.fullscreenElement) {
        finishCutscene();
      }
      return;
    }

    if (branchOpen && repickBranch) {
      const n = repickLeaders().length;
      if (code === "ArrowLeft" || code === "KeyA") { repickCursor = (repickCursor + n - 1) % n; syncRepick(); audio.playUiTick(false); }
      else if (code === "ArrowRight" || code === "KeyD") { repickCursor = (repickCursor + 1) % n; syncRepick(); audio.playUiTick(false); }
      else if (code === "Enter" || code === "Space") repickPilot(repickLeaders()[repickCursor]);
      else if (code === "Escape" || code === "Backspace") { closeRepick(); audio.playUiTick(false); }
      return;
    }
    if (branchOpen) {
      if (code === "ArrowLeft" || code === "KeyA") {
        branchCursor = 0; syncBranchHighlight(); audio.playUiTick(false);
      } else if (code === "ArrowRight" || code === "KeyD") {
        branchCursor = 1; syncBranchHighlight(); audio.playUiTick(false);
      } else if (code === "Enter" || code === "Space") {
        chooseNgPlusBranch(branchCursor === 1 ? "counter" : "revolution");
      } else if (code === "Digit1") {
        chooseNgPlusBranch("revolution");
      } else if (code === "Digit2") {
        chooseNgPlusBranch("counter");
      }
      return;
    }

    if (!started) {
      if (hangarOpen) {
        const order = unlockedLeaders();
        const idx = Math.max(0, order.indexOf(selectedLeader));
        if (code === "ArrowRight" || code === "KeyD") selectLeader(order[(idx + 1) % order.length]);
        else if (code === "ArrowLeft" || code === "KeyA") selectLeader(order[(idx + order.length - 1) % order.length]);
        else if (code === "Enter" || code === "Space") launchGame();
        else if (code === "Backspace" || (code === "Escape" && !document.fullscreenElement)) closeHangarToHome();
        else if (code === "KeyF") toggleFullscreen();
      } else {
        const homeBtns = getHomeButtons();
        if (code === "ArrowDown" || code === "KeyS") {
          homeCursor = (homeCursor + 1) % homeBtns.length;
          syncHomeHighlight();
          audio.playUiTick(false);
        } else if (code === "ArrowUp" || code === "KeyW") {
          homeCursor = (homeCursor + homeBtns.length - 1) % homeBtns.length;
          syncHomeHighlight();
          audio.playUiTick(false);
        } else if ((code === "ArrowRight" || code === "KeyD") && homeBtns[homeCursor]?.id === "btn-home-difficulty") {
          cycleDifficulty(1);
        } else if ((code === "ArrowLeft" || code === "KeyA") && homeBtns[homeCursor]?.id === "btn-home-difficulty") {
          cycleDifficulty(-1);
        } else if (code === "Enter" || code === "Space") {
          homeBtns[homeCursor]?.click();
        } else if (code === "KeyF") {
          toggleFullscreen();
        }
      }
      return;
    }

    if (tutorial.active) {
      if (code === "Tab") {
        e.preventDefault();
        tutorial.skipStep();
        syncTutorialUI(null);
        audio.playUiTick(false);
        return;
      }
      if (code === "Escape" && !document.fullscreenElement) {
        e.preventDefault();
        exitTutorialToHome();
        return;
      }
      if (tutorial.phase === "complete" && (code === "Enter" || code === "Space")) {
        e.preventDefault();
        tutorial.stop();
        tutorialPanel?.classList.add("hidden");
        started = false;
        openHangar(false);
        return;
      }
    }

    const isPauseKey = code === "F1" || code === "Backquote"
      || (code === "Escape" && !document.fullscreenElement)
      || (code === "KeyP" && kbLayoutId === "boomer");
    if (isPauseKey) {
      setPaused(!paused);
      return;
    }
    if (paused) {
      if (code === "ArrowDown" || code === "KeyS") movePauseCursor(1);
      else if (code === "ArrowUp" || code === "KeyW") movePauseCursor(-1);
      else if (code === "ArrowRight" || code === "KeyD") adjustPauseRow(1);
      else if (code === "ArrowLeft" || code === "KeyA") adjustPauseRow(-1);
      else if ((code === "Enter" || code === "Space") && !e.repeat) {
        e.preventDefault(); // a focused button must not be clicked a second time by the browser
        pauseRows()[pauseCursor]?.click();
      }
      return;
    }

    const kb = activeKb();
    if (e.repeat && !keys.has(code)) return; // Never let key-repeat from a skipped cutscene/menu bleed into gameplay!
    const wasDown = keys.has(code);
    keys.add(code);
    keyDownAt.set(code, performance.now());
    if (!wasDown && !e.repeat && kb.fire.includes(code)) pendingKeyFireEdge = true;
    if (!wasDown && !e.repeat && code === kb.burst) pendingKeyBurstEdge = true;
    if (code === "KeyR" && e.shiftKey) {
      restartLevel();
    } else if (code === "KeyT") {
      drawer?.classList.toggle("open");
      syncButtons();
    } else if (code === "KeyF") {
      toggleFullscreen();
    }
  };
  const keyUp = (e) => {
    const code = e.code;
    if (code === "AltLeft" || code === "AltRight" || code === "MetaLeft" || code === "MetaRight" || code === "ControlLeft" || code === "ControlRight") {
      clearAllHeldInputs();
      return;
    }
    keys.delete(code);
    keyDownAt.delete(code);
  };
  window.addEventListener("keydown", keyDown, { capture: true });
  window.addEventListener("keyup", keyUp, { capture: true });
  window.addEventListener("blur", clearAllHeldInputs);
  window.addEventListener("contextmenu", clearAllHeldInputs);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearAllHeldInputs(); });
  document.addEventListener("fullscreenchange", clearAllHeldInputs);

  function setKbLayout(id) {
    if (!KB_LAYOUTS[id]) return;
    clearAllHeldInputs();
    kbLayoutId = id;
    try { localStorage.setItem("du_kb_layout", id); } catch {}
    audio.playUiTick(false);
    syncButtons();
  }

  document.querySelectorAll("[data-kb-layout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      setKbLayout(btn.dataset.kbLayout);
    });
  });

  // Wire Home Menu / Hangar / NG+ Branch / Modal / Pause / Drawer UI buttons
  homeButtons.forEach(el => {
    el?.addEventListener("mouseenter", () => {
      const idx = getHomeButtons().indexOf(el);
      if (idx >= 0) {
        homeCursor = idx;
        syncHomeHighlight();
      }
    });
  });
  document.getElementById("btn-home-tutorial")?.addEventListener("click", () => {
    startTutorialMode();
  });
  document.getElementById("btn-tut-skip")?.addEventListener("click", () => {
    audio.unlock();
    tutorial.skipStep();
    syncTutorialUI(null);
    audio.playUiTick(false);
  });
  document.getElementById("btn-tut-exit")?.addEventListener("click", () => {
    audio.unlock();
    exitTutorialToHome();
  });
  document.getElementById("btn-tut-menu")?.addEventListener("click", () => {
    audio.unlock();
    exitTutorialToHome();
  });
  document.getElementById("btn-tut-play")?.addEventListener("click", () => {
    audio.unlock();
    if (tutorial.active) tutorial.stop();
    tutorialPanel?.classList.add("hidden");
    started = false;
    openHangar(false);
  });
  continueButton.addEventListener("click", () => {
    const saved = readCampaign();
    if (saved) launchGame(saved);
    else refreshContinue();
  });
  window.addEventListener("storage", e => {
    if (!started && (!e.key || e.key === saveKey)) refreshContinue();
  });
  document.getElementById("btn-home-newgame")?.addEventListener("click", () => {
    audio.unlock();
    openHangar(false);
  });
  document.getElementById("btn-home-ngplus")?.addEventListener("click", () => {
    audio.unlock();
    if (!ngPlusUnlocked) {
      audio.playUiTick(false);
      return;
    }
    openHangar(true);
  });
  document.getElementById("btn-home-difficulty")?.addEventListener("click", () => {
    audio.unlock();
    cycleDifficulty(1);
  });
  document.getElementById("btn-hangar-difficulty")?.addEventListener("click", () => {
    audio.unlock();
    cycleDifficulty(1);
  });
  buildSongs();
  document.getElementById("btn-home-songs")?.addEventListener("click", () => { audio.unlock(); openSongs(); });
  document.getElementById("btn-home-kb")?.addEventListener("click", () => {
    audio.unlock();
    setKbLayout(kbLayoutId === "millennial" ? "boomer" : "millennial");
  });
  document.getElementById("btn-home-music")?.addEventListener("click", () => {
    audio.unlock();
    audio.setMusicEnabled(!audio.musicEnabled);
    if (audio.musicEnabled && !started) audio.setTrack("title");
    syncButtons();
  });
  document.getElementById("btn-home-voices")?.addEventListener("click", () => {
    audio.unlock();
    audio.setVoicesEnabled(!audio.voicesEnabled);
    syncButtons();
  });
  document.getElementById("title-bgm-pill")?.addEventListener("click", () => {
    const wasPlaying = audio.isBgmPlaying();
    const justStarted = (performance.now() - (audio.lastBgmStartAt || 0)) < 500;
    audio.unlock();
    // Never toggle OFF on the very same click whose pointerdown just unlocked browser autoplay!
    if (justStarted) {
      syncButtons();
      syncTitleMusicPill();
      return;
    }
    if (audio.muted) {
      audio.setMuted(false);
      audio.setMusicEnabled(true);
      audio.setTrack("title");
    } else if (!audio.musicEnabled) {
      audio.setMusicEnabled(true);
      audio.setTrack("title");
    } else if (!wasPlaying) {
      audio.setTrack("title");
    } else {
      audio.setMusicEnabled(false);
    }
    syncButtons();
    syncTitleMusicPill();
  });
  document.getElementById("btn-hangar-back")?.addEventListener("click", () => {
    audio.unlock();
    closeHangarToHome();
  });
  document.querySelectorAll("[data-ng-branch]").forEach((btn, idx) => {
    btn.addEventListener("mouseenter", () => {
      branchCursor = idx;
      syncBranchHighlight();
    });
    btn.addEventListener("click", () => {
      audio.unlock();
      chooseNgPlusBranch(btn.dataset.ngBranch);
    });
  });

  document.querySelectorAll("[data-pick-leader]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      selectLeader(btn.dataset.pickLeader);
    });
  });

  document.querySelectorAll("[data-pick-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      selectStage(Number(btn.dataset.pickStage));
    });
  });

  function enterLiveBattleForTest({ keepCutscene = false } = {}) {
    campaignActive = false;
    clearAllHeldInputs();
    if (tutorial.active) tutorial.stop();
    tutorialPanel?.classList.add("hidden");
    if (!keepCutscene) {
      activeCutscene = null;
      audio.stopVoice();
    }
    paused = false;
    hangarOpen = false;
    branchOpen = false;
    controlsOpen = false;
    started = true;
    startOverlay?.classList.add("hidden");
    hangarOverlay?.classList.add("hidden");
    branchOverlay?.classList.add("hidden");
    pauseOverlay?.classList.add("hidden");
    controlsOverlay?.classList.add("hidden");
  }

  function switchTestStage(stageSpec) {
    const spec = String(stageSpec).toLowerCase();
    const is4b = spec === "4b";
    const sNum = spec.startsWith("4") ? 4 : Math.max(1, Math.min(4, Number(spec) || 1));
    enterLiveBattleForTest();
    selectedStage = sNum;
    if (sNum === 4) unlockNgPlus();
    engine.ngPlusBranch = is4b ? "counter" : "revolution";
    engine.reset(engine.leaderId, 1917, sNum, null, sNum === 4 || ngPlusMode);
    if (sNum === 4) engine.setNgPlusBranch(is4b ? "counter" : "revolution");
    updateMusicTrack();
    syncButtons();
  }

  document.querySelectorAll("[data-swap-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      switchTestStage(btn.dataset.swapStage);
    });
  });

  document.querySelectorAll("[data-jump-boss]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      switchTestStage(btn.dataset.jumpBoss);
      engine.jumpToSection("boss");
      updateMusicTrack();
      syncButtons();
    });
  });

  document.getElementById("btn-voices")?.addEventListener("click", () => {
    audio.unlock();
    audio.setVoicesEnabled(!audio.voicesEnabled);
    syncButtons();
  });

  document.getElementById("btn-launch")?.addEventListener("click", () => launchGame());
  document.getElementById("btn-title-controls")?.addEventListener("click", () => { audio.unlock(); openControlsModal(); });
  document.getElementById("btn-controls")?.addEventListener("click", () => { audio.unlock(); openControlsModal(); });
  padBadge?.addEventListener("click", () => { audio.unlock(); openControlsModal(); });
  document.getElementById("btn-close-controls")?.addEventListener("click", closeControlsModal);

  document.getElementById("btn-story-toggle")?.addEventListener("click", () => {
    storyEnabled = !storyEnabled;
    syncButtons();
  });

  document.getElementById("btn-music")?.addEventListener("click", () => {
    audio.unlock();
    audio.setMusicEnabled(!audio.musicEnabled);
    syncButtons();
  });

  const bgSetState = document.getElementById("home-bgset-state");
  if (bgSetState) bgSetState.textContent = BG_SET === "soft" ? "Soft" : "Cel";
  document.getElementById("btn-home-bgset")?.addEventListener("click", () => {
    try { localStorage.setItem("du_bgset", BG_SET === "soft" ? "cel" : "soft"); } catch {}
    window.location.reload();
  });

  const lookBtn = document.getElementById("btn-look");
  if (lookBtn) lookBtn.textContent = `🎨 Look: ${ART_LOOK === "orbitals" ? "80s cel (new)" : "Classic"}`;
  lookBtn?.addEventListener("click", () => {
    try { localStorage.setItem("du_look", ART_LOOK === "orbitals" ? "classic" : "orbitals"); } catch {}
    window.location.reload();
  });

  document.getElementById("btn-rumble")?.addEventListener("click", () => {
    gamepad.rumbleEnabled = !gamepad.rumbleEnabled;
    syncButtons();
  });
  document.getElementById("btn-test-rumble")?.addEventListener("click", () => {
    audio.unlock();
    gamepad.rumble(0.85, 0.65, 320);
    audio.playUiTick(true);
  });
  document.getElementById("btn-modal-autofire")?.addEventListener("click", () => {
    autoFire = !autoFire;
    syncButtons();
  });

  document.querySelectorAll("[data-pause-act]").forEach((btn) => {
    btn.addEventListener("mouseenter", () => {
      const i = pauseRows().indexOf(btn);
      if (i < 0 || i === pauseCursor) return;
      pauseCursor = i;
      pauseArmed = null;
      syncPauseHighlight();
    });
    btn.addEventListener("click", (ev) => {
      const act = btn.dataset.pauseAct;
      const i = pauseRows().indexOf(btn);
      if (i >= 0) pauseCursor = i;
      if (btn.dataset.vol) {
        // Mouse/touch: left half quieter, right half louder. Confirm button: louder, wrapping to off.
        const box = btn.getBoundingClientRect();
        if (ev.detail) adjustPauseRow(ev.clientX < box.left + box.width * 0.5 ? -1 : 1, btn);
        else adjustPauseRow(audio.vol[btn.dataset.vol] >= 10 ? -10 : 1, btn);
        return;
      }
      if (act === "song") { adjustPauseRow(1, btn); return; }
      // Losing the whole run takes a second press
      const gameOver = engine.mode === "game_over";
      if ((act === "restart_game" || act === "title") && !gameOver && !tutorial.active && pauseArmed !== act) {
        pauseArmed = act;
        syncPauseHighlight();
        audio.playUiTick(false);
        return;
      }
      if (act === "resume") setPaused(false);
      else if (act === "controls") openControlsModal();
      else if (act === "songs") openSongs();
      else if (act === "title") returnToHomeMenu();
      else {
        if (tutorial.active) { startTutorialMode(); return; }
        restartLevel(act === "restart_game" ? 1 : engine.stageIndex);
        setPaused(false);
      }
    });
  });

  document.getElementById("btn-fullscreen")?.addEventListener("click", toggleFullscreen);
  document.getElementById("btn-drawer")?.addEventListener("click", () => {
    drawer?.classList.toggle("open");
    syncButtons();
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      enterLiveBattleForTest();
      engine.jumpToSection(btn.dataset.jump);
      updateMusicTrack();
      syncButtons();
    });
  });

  document.querySelectorAll("[data-scene]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      enterLiveBattleForTest({ keepCutscene: true });
      startCutscene(btn.dataset.scene);
    });
  });

  document.querySelectorAll("[data-swap-leader]").forEach((btn) => {
    btn.addEventListener("click", () => {
      campaignActive = false;
      audio.unlock();
      engine.setLeader(btn.dataset.swapLeader);
      selectedLeader = btn.dataset.swapLeader;
      syncButtons();
    });
  });

  document.querySelectorAll("[data-set-pwr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      campaignActive = false;
      engine.setPowerLevel(Number(btn.dataset.setPwr));
      syncButtons();
    });
  });

  document.getElementById("btn-unlock-ngplus")?.addEventListener("click", () => {
    campaignActive = false;
    audio.unlock();
    unlockNgPlus();
    engine.ngPlus = true;
    engine.showBanner("NEW GAME+ UNLOCKED!", "Rosa Luxemburg, Albert Camus & Chapter 4 unlocked!", 2.2, "#fb7185");
  });
  document.getElementById("btn-test-branch")?.addEventListener("click", () => {
    campaignActive = false;
    audio.unlock();
    unlockNgPlus();
    started = true;
    startOverlay?.classList.add("hidden");
    hangarOverlay?.classList.add("hidden");
    openBranchChoice();
  });
  document.getElementById("btn-propaganda")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    engine._triggerPropaganda(true);
    handleEngineEvents(engine.drainEvents());
  });
  document.getElementById("btn-intervention")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    engine._triggerIntervention(true);
    handleEngineEvents(engine.drainEvents());
  });
  document.getElementById("btn-drop-crimson")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    const kinds = ["hammer_weapon", "sickle_weapon", "propaganda", "intervention", "perk"];
    kinds.forEach((k, i) => {
      engine.pickups.push({ x: 430 + i * 74, y: 240 + (i % 2) * 140, vx: -18, vy: 0, kind: k, r: 20 });
    });
  });

  document.getElementById("btn-transform")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    engine.step({ transform: true, fire: autoFire });
    handleEngineEvents(engine.drainEvents());
  });

  document.getElementById("btn-bomb")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    engine._triggerComradeWingmen();
    handleEngineEvents(engine.drainEvents());
  });
  document.getElementById("btn-combine")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    if (engine.player.bombs < 3) engine.player.bombs = 3;
    engine._triggerRevolutionRobot();
    handleEngineEvents(engine.drainEvents());
  });

  document.getElementById("btn-bot")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    autoBot = !autoBot;
    syncButtons();
  });

  document.getElementById("btn-debug")?.addEventListener("click", () => {
    showDebug = !showDebug;
    syncButtons();
  });

  document.getElementById("btn-god")?.addEventListener("click", () => {
    engine.godMode = !engine.godMode;
    syncButtons();
  });

  document.getElementById("btn-slow")?.addEventListener("click", () => {
    slowMo = !slowMo;
    syncButtons();
  });

  document.getElementById("btn-autofire")?.addEventListener("click", () => {
    autoFire = !autoFire;
    syncButtons();
  });

  document.getElementById("btn-mute")?.addEventListener("click", () => {
    audio.setMuted(!audio.muted);
    syncButtons();
  });

  document.getElementById("btn-restart")?.addEventListener("click", () => {
    audio.unlock();
    enterLiveBattleForTest();
    restartLevel();
  });

  function syncButtons() {
    document.getElementById("btn-bot")?.classList.toggle("on", autoBot);
    document.getElementById("btn-debug")?.classList.toggle("on", showDebug);
    document.getElementById("btn-god")?.classList.toggle("on", engine.godMode);
    document.getElementById("btn-slow")?.classList.toggle("on", slowMo);
    document.getElementById("btn-autofire")?.classList.toggle("on", autoFire);
    document.getElementById("btn-modal-autofire")?.classList.toggle("on", autoFire);
    const ma = document.getElementById("btn-modal-autofire");
    if (ma) ma.textContent = `Auto-Fire: ${autoFire ? "ON" : "OFF"}`;
    const rb = document.getElementById("btn-rumble");
    if (rb) {
      rb.classList.toggle("on", gamepad.rumbleEnabled);
      rb.textContent = `Rumble: ${gamepad.rumbleEnabled ? "ON" : "OFF"}`;
    }
    const vb = document.getElementById("btn-voices");
    if (vb) {
      vb.classList.toggle("on", audio.voicesEnabled);
      vb.textContent = `Voices: ${audio.voicesEnabled ? "ON" : "OFF"}`;
    }
    const mb = document.getElementById("btn-music");
    if (mb) {
      mb.classList.toggle("on", audio.musicEnabled);
      mb.textContent = `Music: ${audio.musicEnabled ? "ON" : "OFF"}`;
    }
    document.querySelectorAll("[data-swap-stage]").forEach((b) => {
      const spec = String(b.dataset.swapStage).toLowerCase();
      const active = spec === "4b"
        ? (engine.stageIndex === 4 && engine.ngPlusBranch === "counter")
        : spec === "4a" || spec === "4"
          ? (engine.stageIndex === 4 && engine.ngPlusBranch !== "counter")
          : Number(spec) === engine.stageIndex;
      b.classList.toggle("on", active);
    });
    const topTitle = document.getElementById("top-title");
    if (topTitle) {
      const stageTag = engine.stageIndex === 4
        ? (engine.ngPlusBranch === "counter" ? "STAGE 04B" : "STAGE 04A")
        : engine.stage.code;
      topTitle.textContent = `DEFENDING UTOPIA — ${stageTag} · ${DIFFICULTIES[selectedDifficulty]?.badge || "EASY"}`;
    }
    const diffCfg = DIFFICULTIES[selectedDifficulty] || DIFFICULTIES.easy;
    const homeDiffBtn = document.getElementById("btn-home-difficulty");
    const homeDiffState = document.getElementById("home-difficulty-state");
    if (homeDiffState) {
      homeDiffState.textContent = diffCfg.label;
      homeDiffState.dataset.diff = diffCfg.id;
    }
    if (homeDiffBtn) {
      homeDiffBtn.title = `Difficulty: ${diffCfg.label} (${diffCfg.summary}) — click or press Left/Right to change`;
    }
    const hangarDiffBtn = document.getElementById("btn-hangar-difficulty");
    if (hangarDiffBtn) {
      hangarDiffBtn.textContent = `Difficulty: ${diffCfg.label}`;
      hangarDiffBtn.dataset.diff = diffCfg.id;
      hangarDiffBtn.title = `${diffCfg.label}: ${diffCfg.summary} — click to switch`;
    }
    const sb = document.getElementById("btn-story-toggle");
    if (sb) {
      sb.classList.toggle("on", storyEnabled);
      sb.textContent = `🎬 Anime Scenes: ${storyEnabled ? "ON" : "OFF"}`;
    }
    document.getElementById("btn-mute")?.classList.toggle("on", audio.muted);
    document.getElementById("btn-drawer")?.classList.toggle("on", drawer?.classList.contains("open"));
    document.querySelectorAll("[data-swap-leader]").forEach((b) => {
      b.classList.toggle("on", b.dataset.swapLeader === engine.leaderId);
    });
    document.querySelectorAll("[data-set-pwr]").forEach((b) => {
      b.classList.toggle("on", Number(b.dataset.setPwr) === engine.player.power);
    });
    // Sync New Game+ unlock state across Home Menu & Pilot Hangar (hide secret heroes completely until unlocked!)
    const ngChip = document.getElementById("chip-ngplus");
    if (ngChip) {
      ngChip.textContent = ngPlusUnlocked
        ? "★ NG+: Chapter 4 + Rosa & Camus"
        : "★ NG+: Secret Chapter & Mystery Heroes";
    }
    const ngBtn = document.getElementById("btn-home-ngplus");
    if (ngBtn) {
      ngBtn.classList.toggle("locked-ng", !ngPlusUnlocked);
      ngBtn.classList.toggle("ngplus-ready", ngPlusUnlocked);
      const ngLbl = document.getElementById("ngplus-label");
      const ngSub = document.getElementById("ngplus-sub");
      if (ngLbl) ngLbl.textContent = ngPlusUnlocked ? "New Game+" : "New Game+";
      if (ngSub) {
        ngSub.textContent = ngPlusUnlocked
          ? "Ch. 4 + Rosa & Camus ★"
          : "Clear once to unlock";
      }
    }
    const hSub = document.getElementById("hangar-sub");
    if (hSub) {
      hSub.textContent = `${LEADERS[selectedLeader]?.name || "Karl Marx"} · ${ngPlusUnlocked ? "5/5" : "3/5"}`;
    }
    const hKb = document.getElementById("home-kb-state");
    if (hKb) hKb.textContent = kbLayoutId === "boomer" ? "Arrows" : "WASD";
    const hMus = document.getElementById("home-music-state");
    if (hMus) hMus.textContent = audio.musicEnabled && !audio.muted ? "On" : "Off";
    const hVox = document.getElementById("home-voices-state");
    if (hVox) hVox.textContent = audio.voicesEnabled && !audio.muted ? "On" : "Off";
    syncTitleMusicPill();
    const spotProfiles = {
      marx: {
        name: "KARL MARX",
        ship: "DAS KAPITAL MK-II",
        quote: "“History calls us to the stars — launch the Vanguard!”",
        curtain: "Spinning Hammer & Sickles",
        voice: "German & English",
        weapons: "Crescent Fan (Sickle) · Forge Piledriver (Hammer)",
        portrait: "portrait_marx.webp",
        mech: "marx_robot_r2.png",
        glow: "rgba(239, 68, 68, 0.30)",
      },
      lenin: {
        name: "VLADIMIR LENIN",
        ship: "ISKRA-17 MK-II",
        quote: "“Decisive precision breaks every blockade!”",
        curtain: "Red Army Soldier Phalanx",
        voice: "Russian & English",
        weapons: "Scythe Wave (Sickle) · Rail Lance (Hammer)",
        portrait: "portrait_lenin.webp",
        mech: "lenin_robot_r2.png",
        glow: "rgba(248, 113, 113, 0.28)",
      },
      mao: {
        name: "MAO ZEDONG",
        ship: "LONG MARCH-49 MK-II",
        quote: "“A single spark ignites the orbital prairie!”",
        curtain: "Microdrone Lotus Swarm",
        voice: "Chinese & English",
        weapons: "Swarm Reaper (Sickle) · Dialectic Sniper (Hammer)",
        portrait: "portrait_mao.webp",
        mech: "mao_robot_r2.png",
        glow: "rgba(52, 211, 153, 0.28)",
      },
      rosa: {
        name: "ROSA LUXEMBURG",
        ship: "SPARTAKUS-19 MK-II · NG+",
        quote: "“Freedom is always the freedom of those who dare!”",
        curtain: "Spartakus Roses & Stars",
        voice: "German, Polish & English",
        weapons: "Rose Gale (Sickle) · Spartakus Lance (Hammer)",
        portrait: "portrait_rosa.webp",
        mech: "rosa_robot.png",
        glow: "rgba(244, 63, 94, 0.32)",
      },
      camus: {
        name: "ALBERT CAMUS",
        ship: "SISYPHUS-42 MK-II · NG+",
        quote: "“In the midst of winter, an invincible summer awaits.”",
        curtain: "Blazing Suns & Boulders",
        voice: "French (1953 Archive) & English",
        weapons: "Mediterranean Arc (Sickle) · Absurd Boulder (Hammer)",
        portrait: "portrait_camus.webp",
        mech: "camus_robot.png",
        glow: "rgba(56, 189, 248, 0.30)",
      },
      trotsky: {
        name: "LEON TROTSKY",
        ship: "PERMANENT-40 MK-II · NG+ · COUNTER-REVOLUTION ONLY",
        quote: "“Learn to work and to fight, and to love the comrades who stand beside you.”",
        curtain: "Red Stars of the Fourth International",
        voice: "Russian & English (1937 Archive)",
        weapons: "Armoured Train (Sickle) · Red Army Cannon (Hammer)",
        portrait: "portrait_trotsky.webp",
        mech: "trotsky_robot.png",
        glow: "rgba(220, 38, 38, 0.34)",
      },
    };
    const sp = spotProfiles[selectedLeader] || spotProfiles.marx;
    const assetBase = document.querySelector('meta[name="asset-base"]')?.content || "assets";
    const spotP = document.getElementById("spot-portrait");
    const spotM = document.getElementById("spot-mech");
    if (spotP) spotP.src = `${assetBase}/${sp.portrait}`;
    if (spotM) spotM.src = `${assetBase}/${sp.mech}`;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt("spot-name", sp.name);
    setTxt("spot-ship", sp.ship);
    setTxt("spot-quote", sp.quote);
    setTxt("spot-curtain", sp.curtain);
    setTxt("spot-voice", sp.voice);
    setTxt("spot-weapons", sp.weapons);
    const hv = document.getElementById("hangar-vignette");
    if (hv) hv.style.setProperty("--spot-glow", sp.glow);
    const hangarOverlayEl = document.getElementById("hangar-overlay");
    if (hangarOverlayEl) hangarOverlayEl.style.setProperty("--spot-glow", sp.glow);

    const secretMeta = {
      rosa: {
        num: 4,
        name: "4. ROSA LUXEMBURG",
        ship: `SPARTAKUS-19 MK-II <span class="ng-tag">NG+</span>`,
        desc: "Spartakus Roses &amp; Stars",
      },
      camus: {
        num: 5,
        name: "5. ALBERT CAMUS",
        ship: `SISYPHUS-42 MK-II <span class="ng-tag">NG+</span>`,
        desc: "Blazing Suns &amp; Boulders",
      },
      trotsky: {
        num: 6,
        name: "6. LEON TROTSKY",
        ship: `PERMANENT-40 MK-II <span class="ng-tag">NG+</span>`,
        desc: "Counter-Revolution only",
      },
    };
    document.querySelectorAll("[data-pick-leader]").forEach((card) => {
      const lid = card.dataset.pickLeader;
      const isLocked = Boolean(LEADERS[lid]?.unlockable && !ngPlusUnlocked);
      card.classList.toggle("locked", isLocked);
      card.classList.toggle("active", lid === selectedLeader);
      if (secretMeta[lid]) {
        const sm = secretMeta[lid];
        const nm = card.querySelector(".pilot-name");
        const sh = card.querySelector(".pilot-ship");
        const ds = card.querySelector(".pilot-desc");
        if (isLocked) {
          if (nm) nm.textContent = `${sm.num}. CLASSIFIED`;
          if (sh) sh.textContent = "NG+ SECRET UNIT";
          if (ds) ds.textContent = "Unlock in New Game+";
        } else {
          if (nm) nm.textContent = sm.name;
          if (sh) sh.innerHTML = sm.ship;
          if (ds) ds.innerHTML = sm.desc;
        }
      }
    });
    const ngTestBtn = document.getElementById("btn-unlock-ngplus");
    if (ngTestBtn) ngTestBtn.classList.toggle("on", ngPlusUnlocked);

    const kb = activeKb();
    document.querySelectorAll("[data-kb-layout]").forEach((b) => {
      b.classList.toggle("on", b.dataset.kbLayout === kbLayoutId);
      b.classList.toggle("active", b.dataset.kbLayout === kbLayoutId);
    });
    for (const [field, txt] of Object.entries(kb.table)) {
      const cell = document.getElementById(`kbd-cell-${field}`);
      if (cell) cell.textContent = txt;
    }
    if (statusEl) {
      const l = LEADERS[engine.leaderId];
      const hint = gamepad.lastUsedDevice === "gamepad"
        ? "X Fire · LT Burst · B Iron Curtain · Y Hammer↔Sickle · A Tap=Wingmen / Hold=REVOLUTION ROBOT"
        : `[${kb.label}] ${kb.shortHint}`;
      statusEl.textContent = `${engine.stage.code} • ${l.name} • PWR LV.${engine.player.power} • ${hint}`;
    }
  }

  let padShown = null;
  function updateGamepadTesterUI(padState) {
    // Called every frame: touch the page only while the tester is open or when the controller changed
    const now = `${padState.connected}|${padState.label}`;
    if (!controlsOpen && now === padShown) return;
    padShown = now;
    if (padBadge) {
      padBadge.classList.toggle("connected", padState.connected);
      padBadge.textContent = padState.connected
        ? `🎮 ${padState.label}`
        : "⌨ Keyboard · Connect Controller";
    }
    if (titleHint) {
      titleHint.textContent = padState.connected
        ? `🎮 ${padState.label} ready · D-Pad / Stick to select · [A] to confirm`
        : "↑ ↓ to choose · Enter to confirm";
    }
    const ctrlSub = document.getElementById("controls-sub");
    if (ctrlSub) {
      ctrlSub.textContent = padState.connected ? `${padState.label} ↗` : "Setup ↗";
    }
    if (!controlsOpen) return;
    if (modalPadStatus) {
      modalPadStatus.classList.toggle("connected", padState.connected);
      modalPadStatus.textContent = padState.connected
        ? `🎮 Connected: ${padState.snapshot.id}`
        : "No controller detected yet — press any button on your controller to wake it up!";
    }
    const snap = padState.snapshot;
    const stickEl = document.getElementById("pad-stick");
    if (stickEl) {
      const sx = 110 + (snap ? snap.lx * 14 : 0);
      const sy = 122 + (snap ? snap.ly * 14 : 0);
      stickEl.setAttribute("cx", sx.toFixed(1));
      stickEl.setAttribute("cy", sy.toFixed(1));
      stickEl.classList.toggle("lit", Boolean(snap && Math.hypot(snap.lx, snap.ly) > 0.22));
    }
    const map = ["a", "b", "x", "y", "lb", "rb", "lt", "rt", "start", "select", "up", "down", "left", "right"];
    for (const k of map) {
      document.getElementById(`pad-${k}`)?.classList.toggle("lit", Boolean(snap?.buttons?.[k]));
    }
  }

  function buildGameInput(pad, touchIn) {
    const kFireEdge = pendingKeyFireEdge;
    const kBurstEdge = pendingKeyBurstEdge;
    pendingKeyFireEdge = false;
    pendingKeyBurstEdge = false;

    const kb = activeKb();
    const kFire = kb.fire.some((c) => keys.has(c));
    const kFocus = kb.focus.some((c) => keys.has(c));
    const kShield = keys.has(kb.shield);
    const kTransform = keys.has(kb.transform);
    const kComrade = keys.has(kb.comrade);
    const kBurst = keys.has(kb.burst);

    if (autoBot) {
      const botIn = engine.computeAutoDodgeInput();
      botIn.transform = kTransform || pad.transform || touchIn.transform;
      botIn.bomb = kComrade || pad.bomb || touchIn.bomb;
      botIn.shield = kShield || pad.shield || touchIn.shield;
      botIn.rapidBurst = kBurstEdge || pad.rapidBurstEdge || touchIn.rapidBurst;
      return botIn;
    }
    const kX = (keys.has(kb.move.right) ? 1 : 0) - (keys.has(kb.move.left) ? 1 : 0);
    const kY = (keys.has(kb.move.down) ? 1 : 0) - (keys.has(kb.move.up) ? 1 : 0);
    let moveX = Math.abs(pad.moveX) > 0.01 ? pad.moveX : kX;
    let moveY = Math.abs(pad.moveY) > 0.01 ? pad.moveY : kY;
    if (kX !== 0 && kY !== 0 && Math.abs(pad.moveX) <= 0.01) {
      moveX *= 0.7071;
      moveY *= 0.7071;
    }
    return {
      moveX,
      moveY,
      touchDx: touchIn.touchDx,
      touchDy: touchIn.touchDy,
      focus: kFocus || pad.focus || touchIn.focus,
      fire: autoFire || kFire || pad.fire || touchIn.fire,
      fireEdge: kFireEdge || pad.fireEdge || touchIn.fireEdge,
      shield: kShield || pad.shield || touchIn.shield,
      shieldEdge: pad.shieldEdge,
      rapidBurst: kBurst || pad.rapidBurstEdge || touchIn.rapidBurst,
      rapidBurstEdge: kBurstEdge || pad.rapidBurstEdge || touchIn.rapidBurst,
      transform: kTransform || pad.transform || touchIn.transform,
      bomb: kComrade || pad.bomb || touchIn.bomb,
    };
  }

  let lastTs = performance.now();
  let accum = 0;
  let lastPowerShown = engine.player.power;
  let lastDeviceShown = gamepad.lastUsedDevice;
  let lastConnectedShown = false;

  // One error in one frame used to end the game: the next frame was only asked for at the end of a good one. Now it is
  // asked for first and a frame that fails is left out; after 2 s of nothing but errors a line offers a fresh start.
  let badFrames = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    try { drawFrame(now); badFrames = 0; }
    catch (err) {
      if (++badFrames === 1 || badFrames === 120) console.error("frame", err);
      renderer.ctx.reset?.();
      if (badFrames >= 120) {
        const c = renderer.ctx;
        c.fillStyle = "#0b0716"; c.fillRect(0, 0, 1280, 720); c.fillStyle = "#fff"; c.font = "32px sans-serif"; c.textAlign = "center";
        c.fillText("The game got stuck. Tap here or press Enter to reopen it.", 640, 360);
        if (badFrames === 120) {
          const again = (e) => { if (badFrames >= 120 && (e.type === "click" || e.key === "Enter")) location.reload(); };
          renderer.canvas.addEventListener("click", again); window.addEventListener("keydown", again);
        }
      }
    }
  }
  function drawFrame(now) {
    const rawDt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const pad = gamepad.poll(now);
    if (pad.anyInput) {
      lastGamepadActivityAt = now;
      audio.unlock();
      if (!started && !activeCutscene && audio.musicEnabled && !audio.muted && !audio.isBgmPlaying()) {
        audio.setTrack("title");
      }
    }
    syncScreenWakeLock(now);
    updateGamepadTesterUI(pad);
    if (pad.connected !== lastConnectedShown || gamepad.lastUsedDevice !== lastDeviceShown) {
      lastConnectedShown = pad.connected;
      lastDeviceShown = gamepad.lastUsedDevice;
      syncButtons();
    }

    // Controller UI Navigation across Modal / Cutscene / Title / Pause
    let uiConsumedFrame = false;
    if (controlsOpen) {
      if (pad.cancelEdge || pad.pauseEdge) { closeControlsModal(); uiConsumedFrame = true; }
    } else if (songsOpen) {
      if (pad.cancelEdge || pad.pauseEdge) { closeSongs(); uiConsumedFrame = true; }
      else if (pad.navY !== 0) moveSongCursor(0, pad.navY);
      else if (pad.navX !== 0) moveSongCursor(pad.navX, 0);
      else if (pad.confirmEdge) { songCells[songCursor]?.click(); uiConsumedFrame = true; }
    } else if (branchOpen && repickBranch) {
      const n = repickLeaders().length;
      if (pad.navX !== 0) { repickCursor = (repickCursor + (pad.navX > 0 ? 1 : n - 1)) % n; syncRepick(); audio.playUiTick(false); }
      else if (pad.confirmEdge) { repickPilot(repickLeaders()[repickCursor]); uiConsumedFrame = true; }
      else if (pad.cancelEdge) { closeRepick(); uiConsumedFrame = true; }
    } else if (branchOpen) {
      if (pad.navX !== 0 || pad.navY !== 0) {
        branchCursor = (branchCursor + 1) % 2;
        syncBranchHighlight();
        audio.playUiTick(false);
      } else if (pad.confirmEdge) {
        chooseNgPlusBranch(branchCursor === 1 ? "counter" : "revolution");
        uiConsumedFrame = true;
      }
    } else if (activeCutscene) {
      if (pad.pauseEdge || pad.confirmEdge || pad.cancelEdge) { finishCutscene(); uiConsumedFrame = true; }
    } else if (!started) {
      if (hangarOpen) {
        if (pad.navX !== 0) {
          const order = unlockedLeaders();
          const idx = Math.max(0, order.indexOf(selectedLeader));
          selectLeader(order[(idx + (pad.navX > 0 ? 1 : order.length - 1)) % order.length]);
        }
        if (pad.confirmEdge) { launchGame(); uiConsumedFrame = true; }
        if (pad.cancelEdge) { closeHangarToHome(); uiConsumedFrame = true; }
      } else {
        const homeBtns = getHomeButtons();
        if (pad.navX !== 0 && homeBtns[homeCursor]?.id === "btn-home-difficulty") {
          cycleDifficulty(pad.navX > 0 ? 1 : -1);
        } else if (pad.navX !== 0 || pad.navY !== 0) {
          const delta = (pad.navY !== 0 ? pad.navY : pad.navX) > 0 ? 1 : -1;
          homeCursor = (homeCursor + delta + homeBtns.length * 4) % homeBtns.length;
          syncHomeHighlight();
          audio.playUiTick(false);
        } else if (pad.confirmEdge) {
          homeBtns[homeCursor]?.click();
          uiConsumedFrame = true;
        }
        if (pad.drawerEdge) { openControlsModal(); uiConsumedFrame = true; }
      }
    } else if (paused) {
      if (pad.pauseEdge || pad.cancelEdge) {
        setPaused(false);
        uiConsumedFrame = true;
      } else if (pad.navY !== 0) {
        movePauseCursor(pad.navY > 0 ? 1 : -1);
      } else if (pad.navX !== 0) {
        adjustPauseRow(pad.navX > 0 ? 1 : -1);
      } else if (pad.confirmEdge) {
        pauseRows()[pauseCursor]?.click();
        uiConsumedFrame = true;
      }
    } else if (tutorial.active) {
      if (pad.pauseEdge) {
        exitTutorialToHome();
      } else if (pad.drawerEdge) {
        tutorial.skipStep();
        syncTutorialUI(pad);
        audio.playUiTick(false);
      } else if (tutorial.phase === "complete" && pad.confirmEdge) {
        tutorial.stop();
        tutorialPanel?.classList.add("hidden");
        started = false;
        openHangar(false);
      }
    } else {
      if (pad.pauseEdge) setPaused(true);
      if (pad.drawerEdge) {
        drawer?.classList.toggle("open");
        syncButtons();
      }
    }

    // Last life gone: let the explosion play, then offer the restart choices
    if (engine.mode !== "game_over" || !started || autoBot) gameOverAt = 0;
    else if (!gameOverAt) gameOverAt = now;
    else if (!paused && !activeCutscene && !controlsOpen && now - gameOverAt > 2200) setPaused(true);

    // Sync mobile UI visibility, full-bleed menu framing & bomb badge
    skipBtn?.classList.toggle("hidden", !activeCutscene);
    const onHomeScreen = !started && !hangarOpen && !activeCutscene && !controlsOpen;
    const onMenuScreen = !started && !activeCutscene && !controlsOpen;
    document.body.classList.toggle("on-home", onMenuScreen);
    if (onHomeScreen) {
      renderTitleFx(now / 1000, pad);
      syncTitleMusicPill();
    }
    const inBattle = started && !paused && !activeCutscene && !controlsOpen;
    document.body.classList.toggle("in-battle", inBattle);
    const bStr = "◆".repeat(Math.max(0, engine.player.bombs)) || "0";
    const tb1 = document.getElementById("touch-bomb-cnt");
    const tb2 = document.getElementById("deck-bomb-cnt");
    if (tb1 && tb1.textContent !== bStr) tb1.textContent = bStr;
    if (tb2 && tb2.textContent !== bStr) tb2.textContent = bStr;

    // Update & Render
    if (activeCutscene) {
      const line = activeCutscene.data.lines[activeCutscene.lineIndex];
      const prevChars = Math.floor(activeCutscene.charCount);
      activeCutscene.elapsed += rawDt;
      activeCutscene.lineElapsed = (activeCutscene.lineElapsed ?? 0) + rawDt;
      activeCutscene.charCount = Math.min(line.text.length, activeCutscene.charCount + rawDt * 42);
      if (!audio.voicesEnabled && Math.floor(activeCutscene.charCount) > prevChars && Math.floor(activeCutscene.charCount) % 2 === 0) {
        const spk = line.speaker.portrait.replace("portrait_", "");
        audio.playVoiceBlip(spk);
      }
      const textDone = activeCutscene.charCount >= line.text.length;
      const readyToAdvance = activeCutscene.fallbackTimerOnly || !audio.voicesEnabled || audio.muted
        ? (textDone && activeCutscene.lineElapsed >= activeCutscene.minSlideSec)
        : (textDone && activeCutscene.voiceFinished);
      // Hard safety cap (24s per slide) so long narrator lines finish cleanly while never freezing!
      if (readyToAdvance || activeCutscene.lineElapsed > 24.0) {
        activeCutscene.postVoiceWait += rawDt;
        if (activeCutscene.postVoiceWait >= 0.55 || activeCutscene.lineElapsed > 24.0) {
          nextCutsceneSlide();
        }
      }
      if (activeCutscene) {
        renderer.renderCutscene(activeCutscene, gamepad.lastUsedDevice);
      } else {
        renderer.render(engine, { showDebug, focusHeld: false });
      }
    } else {
      if (started && !paused && !controlsOpen && !branchOpen && !uiConsumedFrame) {
        accum += rawDt * (slowMo ? 0.45 : 1.0);
        // Consume one-shot gamepad edge flags on first sub-tick only so frame hiccups never double-trigger!
        let stepPad = pad;
        while (accum >= FIXED_DT) {
          const touchIn = touch.consumeStepInput();
          if (tutorial.active) {
            const tEvents = tutorial.step(buildGameInput(stepPad, touchIn), FIXED_DT);
            handleEngineEvents(tEvents);
          } else {
            engine.step(buildGameInput(stepPad, touchIn), FIXED_DT);
            handleEngineEvents(engine.drainEvents());
          }
          stepPad = { ...pad, fireEdge: false, shieldEdge: false, rapidBurstEdge: false, transformEdge: false, bombEdge: false };
          if (activeCutscene) {
            accum = 0;
            break;
          }
          accum -= FIXED_DT;
        }
        if (tutorial.active) {
          syncTutorialUI(pad);
        } else {
          updateMusicTrack();
        }
        if (engine.player.power !== lastPowerShown) {
          lastPowerShown = engine.player.power;
          syncButtons();
        }
      } else if (!started) {
        engine.scrollX += 46 * rawDt;
      }

      const focusHeld = activeKb().focus.some((c) => keys.has(c)) || pad.focus || touch.focusHeld;
      if (activeCutscene) {
        renderer.renderCutscene(activeCutscene, gamepad.lastUsedDevice);
      } else {
        renderer.render(engine, { showDebug, focusHeld });
      }
    }
  }

  // Full-level & full-campaign offline-safe preloader (prioritizes Intro + Stage 1, then caches Stages 2-3!)
  const stagePreloadPromises = {};
  function startFullCampaignPreload() {
    // Heroes who have lines but are not selectable yet (Trotsky) are not downloaded
    const allVoiceIds = collectAllVoiceLines()
      .filter((l) => !(l.speakerId in HERO_LINES) || ALL_LEADERS.includes(l.speakerId))
      .map((l) => l.voiceId);
    const s1Voices = allVoiceIds.filter((id) =>
      id.startsWith("intro_") || id.startsWith("cry_") || id.includes("s1_") || id.startsWith("rad_pwr_")
    );
    const s2Voices = allVoiceIds.filter((id) => id.includes("s2_"));
    const s3Voices = allVoiceIds.filter((id) => id.includes("s3_"));
    const s123Set = new Set([...s1Voices, ...s2Voices, ...s3Voices]);
    const s4Voices = allVoiceIds.filter((id) => !s123Set.has(id));

    const stats = {
      imgDone: 0, imgTotal: 68,
      s1Done: 0, s1Total: s1Voices.length + 4,
      s2Done: 0, s2Total: s2Voices.length + 2,
      s3Done: 0, s3Total: s3Voices.length + 2,
      s4Done: 0, s4Total: s4Voices.length + 2 + ALL_BATTLE_SONGS.length,
      s1Ready: false, allReady: false,
    };

    const renderPreloadUI = () => {
      if (!preloadStatusEl) return;
      const done = stats.imgDone + stats.s1Done + stats.s2Done + stats.s3Done + stats.s4Done;
      const total = Math.max(1, stats.imgTotal + stats.s1Total + stats.s2Total + stats.s3Total + stats.s4Total);
      const pct = Math.min(100, Math.round((done / total) * 100));
      if (preloadBarFill) preloadBarFill.style.width = `${pct}%`;
      if (preloadTextEl) {
        if (stats.allReady) {
          preloadStatusEl.classList.add("ready");
          preloadTextEl.textContent = `✓ Offline ready (${total} files cached)`;
        } else if (stats.s1Ready) {
          preloadTextEl.textContent = `✓ Stage 1 ready · caching full campaign ${pct}%`;
        } else {
          preloadTextEl.textContent = `Preloading Stage 1… ${pct}%`;
        }
      }
    };
    renderPreloadUI();

    const pImgs = renderer.loadAssets((d, t) => {
      stats.imgDone = d; stats.imgTotal = t;
      renderPreloadUI();
    });
    const pS1Audio = audio.preloadBatch(
      { voiceIds: s1Voices, trackNames: ["title", "stage1", "stage1b", "boss"] },
      (d, t) => { stats.s1Done = d; stats.s1Total = t; renderPreloadUI(); }
    );
    stagePreloadPromises[1] = Promise.all([pImgs, pS1Audio]).then(() => {
      stats.s1Ready = true;
      renderPreloadUI();
    });
    stagePreloadPromises[2] = stagePreloadPromises[1].then(() =>
      audio.preloadBatch(
        { voiceIds: s2Voices, trackNames: ["stage2", "stage2b"] },
        (d, t) => { stats.s2Done = d; stats.s2Total = t; renderPreloadUI(); }
      )
    );
    stagePreloadPromises[3] = stagePreloadPromises[2].then(() =>
      audio.preloadBatch(
        { voiceIds: s3Voices, trackNames: ["stage3", "stage3b"] },
        (d, t) => { stats.s3Done = d; stats.s3Total = t; renderPreloadUI(); }
      )
    );
    stagePreloadPromises[4] = stagePreloadPromises[3].then(() =>
      audio.preloadBatch(
        { voiceIds: s4Voices, trackNames: ["victory", "finale", ...ALL_BATTLE_SONGS] },
        (d, t) => { stats.s4Done = d; stats.s4Total = t; renderPreloadUI(); }
      )
    ).then(() => {
      stats.allReady = true;
      renderPreloadUI();
    });
  }

  // Screen Wake Lock (prevents OS screensaver / hypridle from kicking in during gamepad play & cutscenes!)
  let wakeLockSentinel = null;
  let wakeLockPending = false;
  let lastGamepadActivityAt = -Infinity;

  async function requestScreenWakeLock() {
    if (wakeLockSentinel || wakeLockPending) return;
    if (typeof navigator === "undefined" || !navigator.wakeLock || document.hidden) return;
    wakeLockPending = true;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinel = sentinel;
      sentinel.addEventListener("release", () => {
        if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
      });
    } catch {
      // Ignore if browser blocks or lacks Wake Lock support
    } finally {
      wakeLockPending = false;
    }
  }

  function releaseScreenWakeLock() {
    if (!wakeLockSentinel) return;
    const s = wakeLockSentinel;
    wakeLockSentinel = null;
    try { s.release().catch(() => {}); } catch {}
  }

  function syncScreenWakeLock(nowMs) {
    const padActive = (nowMs - lastGamepadActivityAt) < 120000; // keep awake up to 2 min after last controller activity
    const wantsAwake = !document.hidden && ((started && !paused) || Boolean(activeCutscene) || padActive);
    if (wantsAwake) {
      if (!wakeLockSentinel && !wakeLockPending) requestScreenWakeLock();
    } else if (wakeLockSentinel) {
      releaseScreenWakeLock();
    }
  }

  // Cinematic Home Screen light-motion FX (sunrise beams, orbital stardust, twinkling stars, slipstream glints) + gentle parallax
  const titleBgImg = document.getElementById("title-bg-img");
  const titleFxCanvas = document.getElementById("title-fx-canvas");
  const titleFxCtx = titleFxCanvas?.getContext("2d") || null;
  const titleBgmPill = document.getElementById("title-bgm-pill");
  const titleBgmLabel = document.getElementById("title-bgm-label");

  const titleParallax = { tx: 0, ty: 0, x: 0, y: 0 };
  if (startOverlay) {
    startOverlay.addEventListener("pointermove", (ev) => {
      const r = startOverlay.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = ((ev.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((ev.clientY - r.top) / r.height) * 2 - 1;
      titleParallax.tx = -nx * 14;
      titleParallax.ty = -ny * 9;
    });
    startOverlay.addEventListener("pointerleave", () => {
      titleParallax.tx = 0;
      titleParallax.ty = 0;
    });
  }

  const titleStars = Array.from({ length: 42 }, (_, i) => {
    const s = Math.sin(i * 127.1 + 31.7) * 43758.5453;
    const f1 = s - Math.floor(s);
    const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
    const f2 = s2 - Math.floor(s2);
    const s3 = Math.sin(i * 419.2 + 73.1) * 43758.5453;
    const f3 = s3 - Math.floor(s3);
    return {
      x: 0.04 + f1 * 0.52,
      y: 0.05 + f2 * 0.72,
      r: 0.7 + f3 * 1.5,
      phase: f1 * Math.PI * 2,
      speed: 1.1 + f2 * 2.2,
      warm: f3 > 0.65,
    };
  });
  const titleMotes = Array.from({ length: 34 }, (_, i) => {
    const f1 = ((i * 73) % 100) / 100;
    const f2 = ((i * 37 + 19) % 100) / 100;
    const f3 = ((i * 53 + 7) % 100) / 100;
    return {
      x: f1,
      y: f2,
      r: 1.1 + f3 * 2.8,
      vx: -0.008 - f3 * 0.014,
      vy: -0.010 - f2 * 0.018,
      alpha: 0.18 + f3 * 0.42,
      phase: f1 * Math.PI * 2,
      tint: i % 3 === 0 ? "cyan" : "gold",
    };
  });
  const titleStreaks = Array.from({ length: 7 }, (_, i) => ({
    lane: 0.56 + (i / 7) * 0.38,
    phase: i * 1.43,
    speed: 0.22 + (i % 3) * 0.08,
    len: 70 + (i % 4) * 32,
  }));

  function renderTitleFx(timeSec, pad) {
    if (!titleFxCtx || !titleFxCanvas) return;
    const W = titleFxCanvas.width;
    const H = titleFxCanvas.height;

    // Gentle gamepad-stick parallax when controller is moved on Home Screen
    if (pad && pad.connected && Math.hypot(pad.moveX || 0, pad.moveY || 0) > 0.15) {
      titleParallax.tx = -(pad.moveX || 0) * 14;
      titleParallax.ty = -(pad.moveY || 0) * 9;
    }
    titleParallax.x += (titleParallax.tx - titleParallax.x) * 0.07;
    titleParallax.y += (titleParallax.ty - titleParallax.y) * 0.07;
    if (titleBgImg) {
      titleBgImg.style.setProperty("--px", `${titleParallax.x.toFixed(1)}px`);
      titleBgImg.style.setProperty("--py", `${titleParallax.y.toFixed(1)}px`);
    }

    titleFxCtx.clearRect(0, 0, W, H);

    // 1. Warm pulsing orbital sunrise halo & subtle rotating anime sunbeams anchored on the sunrise orb
    const sunX = W * 0.655 + titleParallax.x * 0.6;
    const sunY = H * 0.305 + titleParallax.y * 0.6;
    const pulse = 0.88 + 0.12 * Math.sin(timeSec * 0.95);
    const halo = titleFxCtx.createRadialGradient(sunX, sunY, 8, sunX, sunY, W * 0.34);
    halo.addColorStop(0, `rgba(255, 245, 200, ${(0.32 * pulse).toFixed(3)})`);
    halo.addColorStop(0.28, `rgba(255, 198, 102, ${(0.16 * pulse).toFixed(3)})`);
    halo.addColorStop(0.65, `rgba(232, 102, 74, ${(0.05 * pulse).toFixed(3)})`);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    titleFxCtx.fillStyle = halo;
    titleFxCtx.fillRect(0, 0, W, H);

    titleFxCtx.save();
    titleFxCtx.translate(sunX, sunY);
    for (let i = 0; i < 6; i++) {
      const baseAng = -2.25 + i * 0.62 + Math.sin(timeSec * 0.28 + i * 1.1) * 0.08;
      const rayAlpha = (0.045 + 0.025 * Math.sin(timeSec * 0.7 + i * 1.9)) * pulse;
      const spread = 0.07 + (i % 2) * 0.035;
      const dist = W * 0.55;
      const g = titleFxCtx.createLinearGradient(0, 0, Math.cos(baseAng) * dist, Math.sin(baseAng) * dist);
      g.addColorStop(0, `rgba(255, 232, 165, ${rayAlpha.toFixed(3)})`);
      g.addColorStop(0.6, `rgba(255, 188, 110, ${(rayAlpha * 0.32).toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 188, 110, 0)");
      titleFxCtx.fillStyle = g;
      titleFxCtx.beginPath();
      titleFxCtx.moveTo(0, 0);
      titleFxCtx.lineTo(Math.cos(baseAng - spread) * dist, Math.sin(baseAng - spread) * dist);
      titleFxCtx.lineTo(Math.cos(baseAng + spread) * dist, Math.sin(baseAng + spread) * dist);
      titleFxCtx.closePath();
      titleFxCtx.fill();
    }
    titleFxCtx.restore();

    // 2. Twinkling deep-space stars on the dark twilight left sky
    for (const st of titleStars) {
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * st.speed + st.phase));
      const sx = st.x * W + titleParallax.x * 0.25;
      const sy = st.y * H + titleParallax.y * 0.25;
      titleFxCtx.fillStyle = st.warm
        ? `rgba(255, 232, 185, ${(tw * 0.72).toFixed(3)})`
        : `rgba(205, 234, 255, ${(tw * 0.75).toFixed(3)})`;
      titleFxCtx.beginPath();
      titleFxCtx.arc(sx, sy, st.r, 0, Math.PI * 2);
      titleFxCtx.fill();
      if (st.r > 1.75 && tw > 0.78) {
        titleFxCtx.strokeStyle = `rgba(255, 245, 220, ${(tw * 0.35).toFixed(3)})`;
        titleFxCtx.lineWidth = 1;
        const arm = 5.5 * tw;
        titleFxCtx.beginPath();
        titleFxCtx.moveTo(sx - arm, sy);
        titleFxCtx.lineTo(sx + arm, sy);
        titleFxCtx.moveTo(sx, sy - arm);
        titleFxCtx.lineTo(sx, sy + arm);
        titleFxCtx.stroke();
      }
    }

    // 3. Soft shimmering cyan-gold orbital slipstream energy glints along the mecha flight path
    titleFxCtx.lineCap = "round";
    for (const sk of titleStreaks) {
      const p = ((timeSec * sk.speed + sk.phase) % 1.45) - 0.2;
      if (p < 0 || p > 1.15) continue;
      const env = Math.sin(Math.min(1, Math.max(0, p / 1.15)) * Math.PI);
      const x1 = W * sk.lane + (1 - p) * W * 0.14;
      const y1 = H * (0.88 - p * 0.82);
      const x2 = x1 + sk.len * 0.34;
      const y2 = y1 - sk.len;
      const sg = titleFxCtx.createLinearGradient(x1, y1, x2, y2);
      sg.addColorStop(0, "rgba(120, 244, 255, 0)");
      sg.addColorStop(0.5, `rgba(170, 246, 255, ${(0.28 * env).toFixed(3)})`);
      sg.addColorStop(1, "rgba(255, 228, 148, 0)");
      titleFxCtx.strokeStyle = sg;
      titleFxCtx.lineWidth = 1.6;
      titleFxCtx.beginPath();
      titleFxCtx.moveTo(x1, y1);
      titleFxCtx.lineTo(x2, y2);
      titleFxCtx.stroke();
    }

    // 4. Floating golden stardust & warm sunrise bokeh particles
    for (const m of titleMotes) {
      const mx = (((m.x + timeSec * m.vx) % 1) + 1) % 1 * W + titleParallax.x * 0.5;
      const my = (((m.y + timeSec * m.vy) % 1) + 1) % 1 * H + titleParallax.y * 0.5;
      const glow = m.alpha * (0.65 + 0.35 * Math.sin(timeSec * 1.4 + m.phase));
      const mg = titleFxCtx.createRadialGradient(mx, my, 0, mx, my, m.r * 3.4);
      if (m.tint === "cyan") {
        mg.addColorStop(0, `rgba(165, 243, 252, ${glow.toFixed(3)})`);
        mg.addColorStop(1, "rgba(56, 242, 255, 0)");
      } else {
        mg.addColorStop(0, `rgba(255, 224, 130, ${glow.toFixed(3)})`);
        mg.addColorStop(1, "rgba(243, 180, 62, 0)");
      }
      titleFxCtx.fillStyle = mg;
      titleFxCtx.beginPath();
      titleFxCtx.arc(mx, my, m.r * 3.4, 0, Math.PI * 2);
      titleFxCtx.fill();
    }
  }

  function syncTitleMusicPill() {
    if (!titleBgmPill || !titleBgmLabel) return;
    if (audio.muted || !audio.musicEnabled) {
      titleBgmPill.classList.remove("playing", "waiting");
      titleBgmPill.classList.add("muted-bgm");
      titleBgmLabel.textContent = "Defend Utopia (OP) · Muted";
    } else if (audio.isBgmPlaying()) {
      titleBgmPill.classList.remove("waiting", "muted-bgm");
      titleBgmPill.classList.add("playing");
      titleBgmLabel.textContent = "Defend Utopia (OP) · Now Playing";
    } else if (audio._autoplayBlocked) {
      titleBgmPill.classList.remove("playing", "muted-bgm");
      titleBgmPill.classList.add("waiting");
      titleBgmLabel.textContent = "Defend Utopia (OP) · Click to Start Audio";
    } else {
      titleBgmPill.classList.remove("waiting", "muted-bgm");
      titleBgmPill.classList.add("playing");
      titleBgmLabel.textContent = "Defend Utopia (OP)";
    }
  }

  // Play title theme automatically by default (starts immediately whenever browser/Electron permits autoplay;
  // if a cold browser tab blocks unmuted autoplay, starts instantaneously on the very first click/key/tap/pad!)
  function ensureTitleMusicStarted() {
    if (started || activeCutscene || !audio.musicEnabled || audio.muted) return;
    audio.unlock();
    audio.setTrack("title");
    syncTitleMusicPill();
  }
  const onFirstGesture = (ev) => {
    // Don't hijack explicit Music/Mute toggle clicks on pointerdown
    const tgt = ev?.target?.closest?.("#btn-home-music, #btn-music, #btn-mute");
    if (tgt) return;
    if (!started && !activeCutscene && audio.musicEnabled && !audio.muted && !audio.isBgmPlaying()) {
      ensureTitleMusicStarted();
    }
    if (audio.isBgmPlaying()) {
      ["pointerdown", "pointerup", "click", "keydown", "touchstart"].forEach((name) => {
        window.removeEventListener(name, onFirstGesture);
      });
    }
  };
  ["pointerdown", "pointerup", "click", "keydown", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, onFirstGesture, { passive: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      releaseScreenWakeLock();
    } else {
      syncScreenWakeLock(performance.now());
      if (!started && !activeCutscene && audio.musicEnabled && !audio.muted && !audio.isBgmPlaying()) {
        audio.setTrack("title");
      }
    }
  });

  syncButtons();
  refreshContinue();
  audio.setTrack("title");
  syncTitleMusicPill();
  startFullCampaignPreload();
  requestAnimationFrame(frame);

  // Expose live runtime handle for inspection & automated visual verification
  window.__du = {
    engine,
    renderer,
    audio,
    tutorial,
    startTutorialMode,
    setKbLayout,
    getKbLayout: () => kbLayoutId,
    setDifficulty,
    getDifficulty: () => selectedDifficulty,
    unlockNgPlus,
    openHangar,
    openBranchChoice,
    chooseNgPlusBranch,
    startGame(leaderId = "marx", stageIdx = 1, asNgPlus = stageIdx === 4) {
      campaignActive = false;
      clearAllHeldInputs();
      activeCutscene = null;
      audio.stopVoice();
      paused = false;
      started = true;
      hangarOpen = false;
      branchOpen = false;
      selectedLeader = leaderId;
      selectedStage = stageIdx;
      if (asNgPlus) unlockNgPlus();
      startOverlay?.classList.add("hidden");
      hangarOverlay?.classList.add("hidden");
      branchOverlay?.classList.add("hidden");
      pauseOverlay?.classList.add("hidden");
      engine.reset(leaderId, 1917, stageIdx, null, Boolean(asNgPlus));
      syncButtons();
    },
    startCutscene,
    finishCutscene,
  };
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", bootGame);
}
