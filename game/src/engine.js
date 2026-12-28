/**
 * Deterministic 60Hz Bullethell 3-Stage Campaign Game Engine (zero DOM dependencies).
 * Features:
 *   - 3 Full Escalating Stages (each ~4x bigger: 245s / 256s / 268s across 4 Acts & 3 parallax zones):
 *       Stage 01: Orbital Expropriation       -> Mid-Bosses: Company Till & Invisible Hand          -> Boss: Monopoly Baron (3P)
 *       Stage 02: Offshore Tax Fortress       -> Mid-Bosses: Shell-Co Yacht & Crypto Monolith       -> Boss: Algorithmic Hydra (3P) (+20% enemies)
 *       Stage 03: The Golden Reserve Leviathan-> Mid-Bosses: Credit Sphinx & Bullion Seraph-Guard   -> Boss: Reserve Leviathan (4P) (+40% enemies)
 *   - 4-tier earned firepower progression (LV.1 humble start -> LV.4 MAX)
 *   - Cinematic 2.1s leader-specific Revolutionary Mega Bombs + score-star magnetic vacuum
 *   - Live Cockpit Radio Comms + 90s Anime Story Cutscene event triggers + Voice Battle Cries
 *   - Analog Gamepad vector movement + Hit-stop + Chain Multiplier + Floating Popups
 *   - Strictly verified escape gaps (>= MIN_ESCAPE_GAP_PX = 56px) across every wave & boss phase!
 */

import {
  ARENA_H,
  ARENA_W,
  CRIMSON_PERKS,
  DIFFICULTIES,
  FIXED_DT,
  HAMMER_WEAPONS,
  LASER_TELEGRAPH_SEC,
  LEADERS,
  MAX_POWER_LEVEL,
  MIDBOSS_HP_MUL,
  MIN_ESCAPE_GAP_PX,
  PLAYER_GRAZE_R,
  PLAYER_HITBOX_R,
  PLAYER_MARGIN_X,
  PLAYER_MARGIN_Y,
  SICKLE_WEAPONS,
  STAGES,
  MAX_COMRADES,
} from "./constants.js";
import {
  emitAimedFan,
  emitFiveFingerSpread,
  emitGappedCurtain,
  emitGappedRing,
  emitSpiralVolley,
} from "./patterns.js";
import {
  enemySetKey,
  fireStageShark,
  fireStageVault,
  parryCounter,
  PARRY_CHARGE_MAX,
  PARRY_WINDOW,
  registerParry,
  specialClearance,
  stepHazards,
  stepMidSpecial,
  stepParryDirector,
  stepStageBull,
  stepStageSwarmer,
} from "./specials.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hero order, used for squad ids (leader-wing1-wing2, wingmen in this order) and the squad robot art. */
export const SQUAD_ORDER = ["marx", "lenin", "mao", "rosa", "camus", "trotsky"];
/** Chance that a ribbon clear, gold carrier, vault or each mid-boss supply slot drops a pickup (55%). */
const DROP_CHANCE = 0.55;
const FOUNDERS = ["marx", "lenin", "mao"];

/** Wingmen allowed beside a pilot:
 *  campaign: the three founders only (no spoilers);
 *  New Game+ stages 1-3: any two heroes, picked at random per stage;
 *  NG+ Revolution (4A): anyone but Trotsky; NG+ Counter-Revolution (4B): no founders (Rosa, Camus, Trotsky). */
export function squadPool(leaderId, stageIndex, ngPlus, branch) {
  let pool = !ngPlus ? FOUNDERS
    : stageIndex === 4 && branch === "counter" ? ["rosa", "camus", "trotsky"]
    : stageIndex === 4 ? SQUAD_ORDER.filter((h) => h !== "trotsky")
    : SQUAD_ORDER;
  pool = pool.filter((h) => h !== leaderId);
  const pairs = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push([pool[i], pool[j]]);
  return pairs;
}

/** Route rules: the founders never betray the revolution; Trotsky only fights the counter-revolution. */
export function branchAllowed(leaderId, branch) {
  if (branch === "counter") return !FOUNDERS.includes(leaderId);
  return leaderId !== "trotsky";
}

// Only the campaign's own milestones are resumable. An "intro" is saved as
// soon as the previous boss falls, before the next stage has been loaded.
export function validCheckpoint(s, ngPlusUnlocked) {
  if (!s || !SQUAD_ORDER.includes(s.leaderId) || typeof s.ngPlus !== "boolean" ||
      (!ngPlusUnlocked && (s.ngPlus || !FOUNDERS.includes(s.leaderId))) ||
      !Number.isInteger(s.stage) || s.stage < 1 || s.stage > (s.ngPlus ? 4 : 3) ||
      typeof s.difficulty !== "string" || !Object.hasOwn(DIFFICULTIES, s.difficulty) ||
      !["intro", "start", "mid1", "zone2", "mid2", "zone3", "boss"].includes(s.section)) return false;
  if (s.stage === 1 && s.section === "intro") return false;
  if (s.stage === 4 && s.section !== "intro") {
    if (!["revolution", "counter"].includes(s.branch) || !branchAllowed(s.leaderId, s.branch)) return false;
  } else if (s.branch !== null) return false;
  if (s.section !== "intro") {
    if (![0, 1].includes(s.form) || !Array.isArray(s.squad) || s.squad.length !== 2 ||
        !squadPool(s.leaderId, s.stage, s.ngPlus, s.branch).some(([a, b]) => a === s.squad[0] && b === s.squad[1])) return false;
  }
  const c = s.carry;
  const count = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const known = (list, k) => typeof k === "string" && Object.hasOwn(list, k);
  return !!c && [c.score, c.graze, c.maxChain].every(n => count(n, 0, Number.MAX_SAFE_INTEGER)) &&
    count(c.lives, 1, 5) && count(c.bombs, 0, MAX_COMRADES) && count(c.power, 1, MAX_POWER_LEVEL) &&
    count(c.parryCharge, 0, PARRY_CHARGE_MAX - 1) && known(HAMMER_WEAPONS, c.hammerWeapon) &&
    known(SICKLE_WEAPONS, c.sickleWeapon) && ["wingmen", "intervention"].includes(c.hammerComrade) &&
    ["wingmen", "propaganda"].includes(c.sickleComrade) && Array.isArray(c.perks) &&
    c.perks.length <= Object.keys(CRIMSON_PERKS).length && c.perks.every(pk =>
      pk && known(CRIMSON_PERKS, pk.id) && pk.maxTimer === CRIMSON_PERKS[pk.id].duration &&
      Number.isFinite(pk.timer) && pk.timer > 0 && pk.timer <= pk.maxTimer);
}

export class GameEngine {
  constructor({ leaderId = "marx", stageIndex = 1, seed = 1917, godMode = false, ngPlus = false, difficulty = "easy" } = {}) {
    this.seed = seed;
    this.godMode = godMode;
    this.ngPlus = Boolean(ngPlus);
    this.ngPlusBranch = "revolution"; // "revolution" | "counter" (chosen on NG+ Stage 4!)
    this.difficulty = DIFFICULTIES[difficulty] ? difficulty : "easy";
    this.difficultyConfig = DIFFICULTIES[this.difficulty];
    this.reset(leaderId, seed, stageIndex, null, this.ngPlus, this.difficulty);
  }

  setDifficulty(difficulty) {
    const id = DIFFICULTIES[difficulty] ? difficulty : "easy";
    this.difficulty = id;
    this.difficultyConfig = DIFFICULTIES[id];
  }

  reset(leaderId = this.leaderId || "marx", seed = this.seed, stageIndex = 1, carry = null, ngPlus = this.ngPlus, difficulty = this.difficulty) {
    this.leaderId = LEADERS[leaderId] ? leaderId : "marx";
    this.leader = LEADERS[this.leaderId];
    this.ngPlus = Boolean(ngPlus);
    this.setDifficulty(difficulty);
    this.stageIndex = STAGES[stageIndex] ? stageIndex : 1;
    this.stage = STAGES[this.stageIndex];
    this.rand = mulberry32(seed + this.stageIndex * 997);

    this.mode = "playing"; // playing | stage_clear | campaign_clear | game_over
    this.stageTime = 0;
    this.tick = 0;
    this.score = carry ? carry.score : 0;
    this.graze = carry ? carry.graze : 0;
    this.chain = 0;
    this.chainTimer = 0;
    this.maxChain = carry ? carry.maxChain : 0;
    this.hitStop = 0;
    this.scrollX = 0;
    this.screenShake = 0;
    this.zoneIndex = 0;
    this.zoneBlend = 0;
    this.banner = null;
    this.radioComm = null;
    this.barkCooldown = 2.0;
    this.shieldBlocksSinceBark = 0;
    this.bossLowBarked = false;
    this.popups = [];

    const startPower = carry
      ? Math.max(carry.power, Math.min(MAX_POWER_LEVEL, this.stageIndex))
      : 1; // Humble LV.1 start on fresh run!
    const startLives = carry ? Math.max(1, Math.min(5, carry.lives)) : 3;
    const startBombs = carry ? Math.max(3, carry.bombs) : 3;

    const { defaultHammer, defaultSickle } = this._getDefaultWeapons(this.leaderId);
    const carryPerks = carry?.perks
      ? carry.perks
          .map((pk) => (typeof pk === "string" ? { id: pk, timer: CRIMSON_PERKS[pk]?.duration || 20, maxTimer: CRIMSON_PERKS[pk]?.duration || 20 } : { ...pk }))
          .filter((pk) => CRIMSON_PERKS[pk.id] && pk.timer > 0)
      : [];
    const maxNrg = carryPerks.some((pk) => pk.id === "magnet_collective") ? 92 : 100;

    this.player = {
      x: 185,
      y: ARENA_H * 0.5,
      vx: 0,
      vy: 0,
      targetForm: 0,
      morph: 0,
      morphSpeed: 2.35,
      fireCooldown: 0,
      lives: startLives,
      bombs: startBombs,
      invuln: 1.4,
      power: startPower,
      energy: maxNrg,
      maxEnergy: maxNrg,
      energyDepleted: false,
      idleRechargeDelay: 0,
      timeSinceShot: 1.0,
      shieldActive: false,
      shieldPulseTimer: 0,
      shieldFxPhase: 0,
      burstShotsLeft: 0,
      burstTimer: 0,
      bank: 0,
      thrust: 0,
      muzzleFlash: 0,
      recoil: 0,
      hoverPhase: 0,
      prevFireHeld: false,
      prevShieldHeld: false,
      prevBurstHeld: false,
      prevTransformHeld: false,
      prevBombHeld: false,
      comradeHoldTimer: 0,
      comradeConsumedThisHold: false,
      // Crimsonland-style dual-mode weapons, comrade modifiers & tradeoff perks!
      hammerWeapon: carry?.hammerWeapon || defaultHammer,
      sickleWeapon: carry?.sickleWeapon || defaultSickle,
      hammerComrade: carry?.hammerComrade || "wingmen", // "wingmen" | "intervention"
      sickleComrade: carry?.sickleComrade || "wingmen", // "wingmen" | "propaganda"
      perks: carryPerks,
      aegisTimer: 0,
      parryWindow: 0,
      shieldPaid: 0,
      parryCharge: carry?.parryCharge || 0,
    };

    this.activeBomb = null;
    this.wingmen = []; // Autonomous comrade wingman planes (1 Comrade slot!)
    this.revolutionRobot = null; // 3-plane combined super-mecha firing crimson hammer-and-sickle beam (Hold A, 3 slots!)
    this.propagandaTimer = 0; // Stage-wide Propaganda broadcast (-20% enemy speed & fire power + doubt bubbles!)
    this.playerHitFlash = 0; // Dramatic red/white flash & vignette on life loss
    this.playerDeathFx = null; // Expanding shockwave rings + flying mecha armor shards on life loss
    this.convertedAllies = []; // Enemies proselytized via Intervention who now fight for Utopia!
    this.dropCycleIndex = 0;
    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.lasers = [];
    this.pickups = [];
    this.scoreStars = [];
    this.particles = [];
    this.events = [];
    this.hazards = []; // Large special-attack objects (anchor, pizza, cash drawer...)
    this.blasts = []; // Shockwave rings and fireballs, visual only
    this.suction = null;
    this.tutorialMode = false;
    this.parryThrow = null;
    this.parryTimer = 7.0;

    this.nextId = 1;
    this.ribbonCounter = 1;
    this.ribbonAlive = new Map();
    this.spawnCursor = 0;
    this.mid1Defeated = false;
    this.mid2Defeated = false;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.regularEnemiesSpawned = 0;

    this.timeline = this._buildStageTimeline(this.stageIndex);
    this.showBanner(
      `${this.stage.code} — ${this.stage.title}`,
      `${this.difficultyConfig.badge} · ${this.stage.difficultyLabel} • Hunt Gold Carriers & Ribbons for Power Cores!`,
      3.0,
      this.stageIndex === 4 ? "#fb7185" : this.stageIndex === 3 ? "#facc15" : this.stageIndex === 2 ? "#34d399" : "#38f2ff"
    );
  }

  campaignCarry() {
    return {
      score: this.score,
      graze: this.graze,
      maxChain: this.maxChain,
      lives: this.player.lives,
      bombs: this.player.bombs,
      power: this.player.power,
      hammerWeapon: this.player.hammerWeapon,
      sickleWeapon: this.player.sickleWeapon,
      hammerComrade: this.player.hammerComrade,
      sickleComrade: this.player.sickleComrade,
      perks: this.player.perks.map((pk) => ({ ...pk })),
      parryCharge: this.player.parryCharge,
    };
  }

  advanceToNextStage() {
    const maxStage = this.ngPlus ? 4 : 3;
    if (this.stageIndex >= maxStage) return false;
    this.reset(this.leaderId, this.seed, this.stageIndex + 1, this.campaignCarry(), this.ngPlus);
    return true;
  }

  checkpoint(section) {
    return {
      section, stage: this.stageIndex + (section === "intro" ? 1 : 0),
      leaderId: this.leaderId, difficulty: this.difficulty, ngPlus: this.ngPlus,
      branch: this.stageIndex === 4 ? this.ngPlusBranch : null, carry: this.campaignCarry(),
      ...(section === "intro" ? {} : { form: this.player.targetForm, squad: [...this.currentSquad()] }),
    };
  }

  restoreCheckpoint(s, ngPlusUnlocked) {
    if (!validCheckpoint(s, ngPlusUnlocked)) return false;
    this.ngPlusBranch = s.branch || "revolution";
    this.reset(s.leaderId, this.seed, s.stage, s.carry, s.ngPlus, s.difficulty);
    if (s.section === "intro") return true;
    // Stage transitions top up ammunition and power. Reopening the same
    // encounter must not grant that bonus again or use the test jump's boosts.
    this.player.bombs = s.carry.bombs;
    this.player.power = s.carry.power;
    this.player.morph = this.player.targetForm = s.form;
    this._squadKey = this.squadKey();
    this._squad = [...s.squad];
    this.player.aegisTimer = this.player.perks.find(pk => pk.id === "aegis_surge")?.timer || 0;
    if (s.section === "start") {
      if (s.branch) this.setNgPlusBranch(s.branch);
      return true;
    }
    // Replay the original timeline cue, including the correct route, dialogue
    // and boss. Never bring a pilot back into a screen full of projectiles.
    const index = this.timeline.findIndex(ev => ev.section === s.section);
    if (index < 0) return false;
    this.banner = null;
    this.spawnCursor = index;
    this.stageTime = this.timeline[index].t;
    const [, z1, z2] = this.stage.zoneTimes;
    this.mid1Defeated = this.stageTime >= z1;
    this.mid2Defeated = this.stageTime >= z2;
    this.zoneBlend = this.zoneIndex = this.mid2Defeated ? 2 : this.mid1Defeated ? 1 : 0;
    return true;
  }

  _getDefaultWeapons(leaderId) {
    const defaultHammer = leaderId === "lenin" || leaderId === "rosa" ? "rail_lance"
      : leaderId === "mao" ? "dialectic_sniper" : "forge_piledriver";
    const defaultSickle = leaderId === "mao" ? "swarm_reaper"
      : leaderId === "lenin" || leaderId === "camus" || leaderId === "trotsky" ? "scythe_wave" : "crescent_fan";
    return { defaultHammer, defaultSickle };
  }

  hasPerk(id) {
    return Boolean(this.player?.perks?.some((pk) => pk.id === id && pk.timer > 0));
  }

  squadKey() {
    return `${this.leaderId}|${this.stageIndex}|${this.ngPlus}|${this.ngPlusBranch}`;
  }

  /** The two wingmen for this stage, in SQUAD_ORDER; re-rolled when pilot, stage, mode or route changes. */
  currentSquad() {
    const key = this.squadKey();
    if (this._squadKey !== key) {
      const pairs = squadPool(this.leaderId, this.stageIndex, this.ngPlus, this.ngPlusBranch);
      const pair = pairs.length ? pairs[this.ngPlus ? Math.floor(Math.random() * pairs.length) : 0] : [];
      this._squad = pair.slice().sort((a, b) => SQUAD_ORDER.indexOf(a) - SQUAD_ORDER.indexOf(b));
      this._squadKey = key;
    }
    return this._squad;
  }

  setLeader(leaderId) {
    if (!LEADERS[leaderId]) return;
    this.leaderId = leaderId;
    this.leader = LEADERS[leaderId];
  }

  setNgPlusBranch(branchId) {
    this.ngPlusBranch = branchId === "counter" ? "counter" : "revolution";
    if (this.stageIndex === 4) {
      this.timeline = this._buildStageTimeline(4);
      this.spawnCursor = 0;
      this.stageTime = 0;
      this.zoneBlend = 0;
      this.zoneIndex = 0;
      this.bossSpawned = false;
      this.bossDefeated = false;
      this.mid1Defeated = false;
      this.mid2Defeated = false;
      this.enemies = [];
      this.enemyBullets = [];
      this.lasers = [];
      this.hazards = [];
      this.parryThrow = null;
      if (this.ngPlusBranch === "counter") {
        this.showBanner("STAGE 04B — THE COUNTER-REVOLUTION", "Side with Reformism! Crush the Revolutionary Vanguard!", 3.2, "#facc15");
        this.triggerRadio("s4_cnt_start", 4.2);
      } else {
        this.showBanner("STAGE 04A — DEFEND THE REVOLUTION", "Reject Privatization! Tear down the Grand Reformist!", 3.2, "#fb7185");
      }
    }
  }

  setPowerLevel(lvl) {
    this.player.power = Math.max(1, Math.min(MAX_POWER_LEVEL, lvl));
  }

  emitEvent(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  showBanner(text, sub = "", duration = 2.6, color = "#eab538") {
    this.banner = { text, sub, timer: duration, duration, color };
  }

  triggerRadio(key, duration = 3.8, detail = null) {
    this.radioComm = { key, leaderId: this.leaderId, timer: duration, duration };
    this.emitEvent("radio", { key, leaderId: this.leaderId, detail });
  }

  /** Hero one-liner. `force` skips the cooldown (perks), and may replace another hero line, but never story radio. */
  triggerBark(key, duration = 3.6, { detail = null, force = false } = {}) {
    const heroTalking = this.radioComm?.key === "hero";
    if ((this.radioComm && !(force && heroTalking)) || (this.barkCooldown > 0 && !force)) return;
    if (this.heroTalks && !this.heroTalks()) return;
    this.barkCooldown = 8.5;
    this.triggerRadio(key, duration, detail);
  }

  addPopup(x, y, text, color = "#fde047", duration = 0.85) {
    if (this.popups.length > 28) this.popups.shift();
    this.popups.push({ x, y, text, color, life: duration, maxLife: duration });
  }

  getMultiplier() {
    return Math.min(8, 1 + Math.floor(this.chain / 4));
  }

  bumpChain(amount = 1) {
    const prev = this.chain;
    this.chain += amount;
    if (this.chain > this.maxChain) this.maxChain = this.chain;
    this.chainTimer = 3.4;
    if ((prev < 16 && this.chain >= 16) || (prev < 36 && this.chain >= 36) || (prev < 64 && this.chain >= 64)) {
      this.triggerBark("bark_killstreak", 3.6);
    }
  }

  // -------------------------------------------------------------------------
  // 4x-Larger Choreographed Timelines for Stages 1, 2, and 3!
  // -------------------------------------------------------------------------

  _buildStageTimeline(stageNum) {
    const s = STAGES[stageNum];
    const [z0, z1, z2] = s.zoneTimes;
    const evs = [];
    const at = (t, fn) => evs.push({ t, fn });
    const encounter = (section, t, fn) => evs.push({ section, t, fn });
    // Stage 1 = 1.0x baseline, Stage 2 = +20% regular enemies, Stage 3 = +40% regular enemies!
    const cnt = (base) => Math.max(1, Math.round(base * (s.enemyCountMul || 1.0)));

    // Helper: choreographed act waves scaled strictly by enemyCountMul (+20% S2, +40% S3)
    const addAct1Waves = (tEnd) => {
      at(2.0, () => this._spawnSwarmerRibbon(cnt(6), 200, 120));
      at(7.5, () => this._spawnGoldCarrier(260, "power"));
      at(9.0, () => this._spawnBullFormation("sine", cnt(4), 480, 0.42));
      at(16.0, () => this._spawnLoanSharks(cnt(3)));
      at(22.5, () => this._spawnSwarmerRibbon(cnt(6), 510, -115));
      at(28.5, () => {
        this._spawnVaultTurret(250);
        if (stageNum >= 3) this._spawnVaultTurret(470);
        this._spawnBullFormation("v", cnt(4), 500, 0.44);
      });
      at(36.0, () => this._spawnGoldCarrier(430, "power"));
      at(38.0, () => this._spawnLoanSharks(cnt(4)));
      at(45.0, () => {
        this._spawnSwarmerRibbon(cnt(7), 240, 130);
        this._spawnVaultTurret(490);
        if (stageNum >= 2) this._spawnVaultTurret(200);
      });
      at(53.0, () => {
        this._spawnBullFormation("sine", cnt(5), 220, 0.38);
        this._spawnLoanSharks(cnt(3));
      });
      at(61.0, () => {
        this._spawnGoldCarrier(350, "power");
        this._spawnVaultTurret(210);
        this._spawnVaultTurret(510);
      });
      if (tEnd > 72) {
        at(69.0, () => {
          this._spawnSwarmerRibbon(cnt(7), 360, 155);
          this._spawnBullFormation("v", cnt(4), 360, 0.40);
        });
      }
    };

    const addAct2Waves = (tStart) => {
      at(tStart + 3.0, () => this._spawnSwarmerRibbon(cnt(7), 190, 135));
      at(tStart + 8.5, () => {
        this._spawnLoanSharks(cnt(4));
        this._spawnBullFormation("v", cnt(4), 480, 0.40);
      });
      at(tStart + 16.5, () => {
        this._spawnVaultTurret(200);
        this._spawnVaultTurret(520);
        if (stageNum >= 3) this._spawnVaultTurret(360);
      });
      at(tStart + 23.0, () => this._spawnGoldCarrier(360, "power"));
      at(tStart + 25.0, () => {
        this._spawnSwarmerRibbon(cnt(7), 520, -130);
        this._spawnLoanSharks(cnt(4));
      });
      at(tStart + 34.0, () => {
        this._spawnBullFormation("sine", cnt(5), 240, 0.36);
        this._spawnVaultTurret(440);
        if (stageNum >= 2) this._spawnVaultTurret(230);
      });
      at(tStart + 42.5, () => {
        this._spawnLoanSharks(cnt(5));
        this._spawnSwarmerRibbon(cnt(6), 360, 160);
      });
      at(tStart + 51.0, () => {
        this._spawnGoldCarrier(240, "bomb");
        this._spawnVaultTurret(260);
        this._spawnVaultTurret(490);
      });
      at(tStart + 60.0, () => {
        this._spawnBullFormation("v", cnt(5), 360, 0.36);
        this._spawnLoanSharks(cnt(4));
      });
    };

    const addAct3Waves = (tStart) => {
      at(tStart + 3.0, () => {
        this._spawnVaultTurret(190);
        this._spawnVaultTurret(530);
        this._spawnSwarmerRibbon(cnt(7), 360, 150);
      });
      at(tStart + 12.0, () => {
        this._spawnLoanSharks(cnt(5));
        this._spawnBullFormation("sine", cnt(5), 220, 0.35);
      });
      at(tStart + 21.0, () => this._spawnGoldCarrier(360, "power"));
      at(tStart + 23.5, () => {
        this._spawnVaultTurret(360);
        if (stageNum >= 2) this._spawnVaultTurret(180);
        if (stageNum >= 3) this._spawnVaultTurret(540);
        this._spawnBullFormation("v", cnt(5), 480, 0.35);
      });
      at(tStart + 33.0, () => {
        this._spawnSwarmerRibbon(cnt(8), 210, 130);
        this._spawnSwarmerRibbon(cnt(7), 510, -130);
      });
      at(tStart + 42.0, () => {
        this._spawnLoanSharks(cnt(5));
        this._spawnVaultTurret(220);
        this._spawnVaultTurret(500);
      });
      at(tStart + 51.0, () => {
        this._spawnGoldCarrier(320, "bomb");
        this._spawnBullFormation("sine", cnt(5), 360, 0.34);
      });
      at(tStart + 59.0, () => {
        this._spawnLoanSharks(cnt(4));
        this._spawnVaultTurret(360);
      });
    };

    if (stageNum === 1) {
      addAct1Waves(72);
      encounter("mid1", 72.0, () => {
        this.triggerRadio("s1_till", 3.8);
        this._spawnCompanyTill(false);
      });
      encounter("zone2", z1, () => {
        this.showBanner("ZONE 2 — MIDNIGHT WALL STREET", "Press onward to the Orbital Exchange!", 2.5, "#38f2ff");
        this.triggerRadio("s1_zone2", 3.8);
      });
      addAct2Waves(z1);
      encounter("mid2", 155.0, () => {
        this.emitEvent("cutscene", { sceneId: "s1_midboss" });
        this._spawnInvisibleHand(false);
      });
      encounter("zone3", z2, () => {
        this.showBanner("ZONE 3 — CENTRAL BANK VAULT CORE", "Breach the Clockwork Perimeter!", 2.5, "#34d399");
        this.triggerRadio("s1_vault_breach", 3.8);
      });
      addAct3Waves(z2);
      encounter("boss", 242.0, () => {
        this.emitEvent("cutscene", { sceneId: "s1_boss_intro" });
        this._spawnMonopolyBaron(1, false);
      });
    } else if (stageNum === 2) {
      addAct1Waves(76);
      encounter("mid1", 76.0, () => {
        this.triggerRadio("s2_yacht", 3.8);
        this._spawnMidYacht(); // Brand-new unique Stage 2 Mid-Boss #1!
      });
      encounter("zone2", z1, () => {
        this.showBanner("ZONE 2 — SHELL-CO SERVER CITADEL", "High-frequency defenses active!", 2.5, "#34d399");
        this.triggerRadio("s2_fortress", 3.8);
      });
      addAct2Waves(z1);
      encounter("mid2", 162.0, () => {
        this.triggerRadio("s2_crypto", 3.8);
        this._spawnMidCrypto(); // Brand-new unique Stage 2 Mid-Boss #2!
      });
      encounter("zone3", z2, () => {
        this.showBanner("ZONE 3 — QUANTUM CORE VAULT", "Approaching the Algorithmic Hydra!", 2.5, "#38f2ff");
      });
      addAct3Waves(z2);
      encounter("boss", 252.0, () => {
        this.emitEvent("cutscene", { sceneId: "s2_boss_intro" });
        this._spawnAlgorithmicHydra(1, false);
      });
    } else if (stageNum === 3) {
      // STAGE 3: THE GOLDEN RESERVE LEVIATHAN (268s! Dedicated Orbital Armada choreography distinct from Stage 1!)
      // Act 1 (Stratosphere Ascent): Twin opposing pincer streams, diamond bull escorts & shark dive ambushes
      at(2.0, () => {
        this._spawnSwarmerRibbon(cnt(6), 165, 115);
        this._spawnSwarmerRibbon(cnt(6), 555, -115);
      });
      at(10.5, () => {
        this._spawnBullFormation("v", cnt(4), 230, 0.35);
        this._spawnLoanSharks(cnt(3));
      });
      at(18.5, () => {
        this._spawnVaultTurret(175);
        this._spawnVaultTurret(545);
        this._spawnGoldCarrier(360, "power");
      });
      at(26.5, () => {
        this._spawnBullFormation("sine", cnt(5), 485, 0.35);
        this._spawnSwarmerRibbon(cnt(6), 295, 140);
      });
      at(36.0, () => {
        this._spawnLoanSharks(cnt(5));
        this._spawnVaultTurret(360);
      });
      at(45.0, () => {
        this._spawnSwarmerRibbon(cnt(6), 210, 160);
        this._spawnSwarmerRibbon(cnt(6), 510, -160);
      });
      at(55.0, () => {
        this._spawnGoldCarrier(220, "power");
        this._spawnBullFormation("v", cnt(4), 360, 0.35);
        this._spawnVaultTurret(210);
        this._spawnVaultTurret(510);
      });
      at(65.5, () => {
        this._spawnLoanSharks(cnt(4));
        this._spawnGoldCarrier(490, "bomb");
      });
      encounter("mid1", 82.0, () => {
        this.triggerRadio("s3_sphinx", 3.8);
        this._spawnMidSphinx();
      });

      // Act 2 (Orbital Bullion Fleet): Armored turret picket walls, rapid shark wings & staggered escort fleets
      encounter("zone2", z1, () => {
        this.showBanner("ZONE 2 — ORBITAL BULLION FLEET", "Shatter the Imperial Escort Armada!", 2.5, "#f59e0b");
      });
      at(z1 + 3.5, () => {
        this._spawnVaultTurret(165);
        this._spawnVaultTurret(360);
        this._spawnVaultTurret(555);
      });
      at(z1 + 12.0, () => {
        this._spawnLoanSharks(cnt(5));
        this._spawnSwarmerRibbon(cnt(6), 230, 130);
      });
      at(z1 + 21.5, () => {
        this._spawnBullFormation("v", cnt(4), 215, 0.35);
        this._spawnBullFormation("v", cnt(4), 505, 0.35);
      });
      at(z1 + 31.0, () => {
        this._spawnGoldCarrier(360, "power");
        this._spawnVaultTurret(240);
        this._spawnVaultTurret(480);
      });
      at(z1 + 40.0, () => {
        this._spawnSwarmerRibbon(cnt(6), 190, 155);
        this._spawnSwarmerRibbon(cnt(6), 530, -155);
      });
      at(z1 + 50.0, () => {
        this._spawnBullFormation("sine", cnt(5), 360, 0.34);
        this._spawnVaultTurret(185);
        this._spawnVaultTurret(535);
      });
      at(z1 + 60.0, () => {
        this._spawnGoldCarrier(260, "bomb");
        this._spawnLoanSharks(cnt(5));
        this._spawnSwarmerRibbon(cnt(7), 360, 150);
      });
      encounter("mid2", 172.0, () => {
        this.triggerRadio("s3_seraph", 3.8);
        this._spawnMidSeraph();
      });

      // Act 3 (Sovereign Golden Sanctum): Royal Guard citadels & criss-crossing orbital gauntlet into Leviathan!
      encounter("zone3", z2, () => {
        this.showBanner("ZONE 3 — SOVEREIGN GOLDEN SANCTUM", "Final approach to the Central Reserve!", 2.6, "#facc15");
        this.triggerRadio("s3_throne", 3.8);
      });
      at(z2 + 3.5, () => {
        this._spawnBullFormation("sine", cnt(5), 215, 0.34);
        this._spawnBullFormation("sine", cnt(5), 505, 0.34);
      });
      at(z2 + 13.5, () => {
        this._spawnVaultTurret(185);
        this._spawnVaultTurret(360);
        this._spawnVaultTurret(535);
        this._spawnLoanSharks(cnt(4));
      });
      at(z2 + 23.5, () => {
        this._spawnGoldCarrier(360, "power");
        this._spawnSwarmerRibbon(cnt(7), 205, 145);
        this._spawnSwarmerRibbon(cnt(7), 515, -145);
      });
      at(z2 + 34.5, () => {
        this._spawnLoanSharks(cnt(5));
        this._spawnBullFormation("v", cnt(5), 360, 0.34);
      });
      at(z2 + 45.0, () => {
        this._spawnVaultTurret(230);
        this._spawnVaultTurret(490);
        this._spawnSwarmerRibbon(cnt(6), 360, 165);
      });
      at(z2 + 54.5, () => {
        this._spawnGoldCarrier(310, "bomb");
        this._spawnBullFormation("sine", cnt(5), 360, 0.35);
        this._spawnSwarmerRibbon(cnt(7), 220, 130);
      });
      encounter("boss", 265.0, () => {
        this.emitEvent("cutscene", { sceneId: "s3_boss_intro" });
        this._spawnReserveLeviathan(1);
      });
    } else if (this.ngPlusBranch === "counter") {
      // STAGE 4B: COUNTER-REVOLUTION PATH — FIGHT AGAINST THE REVOLUTIONARIES (Lenin/Marx, Mao/Rosa & THE REVOLUTION ROBOT!)
      addAct1Waves(86);
      encounter("mid1", 86.0, () => {
        this.triggerRadio("s4_cnt_mid1", 4.0);
        this._spawnMidRev1();
      });
      encounter("zone2", z1, () => {
        this.showBanner("ZONE 2 — PEOPLE'S CITADEL", "Break through the Red Guard Counter-Attack!", 2.5, "#facc15");
      });
      addAct2Waves(z1);
      encounter("mid2", 178.0, () => {
        this.triggerRadio("s4_cnt_mid2", 4.0);
        this._spawnMidRev2();
      });
      encounter("zone3", z2, () => {
        this.showBanner("ZONE 3 — HALL OF THE REVOLUTION", "The United Revolutionaries deploy their ultimate weapon!", 2.6, "#ef4444");
        this.triggerRadio("s4_cnt_dome", 3.8);
      });
      addAct3Waves(z2);
      encounter("boss", 274.0, () => {
        this.emitEvent("cutscene", { sceneId: "s4_counter_boss_intro" });
        this._spawnRevBoss(1);
      });
    } else {
      // STAGE 4A: DEFEND THE REVOLUTION — THE GRAND REFORMIST (278s! +55% enemies + 2 unique mid-bosses + Ultimate Boss!)
      addAct1Waves(86);
      encounter("mid1", 86.0, () => {
        this.triggerRadio("s4_voucher", 4.0);
        this._spawnMidVoucher();
      });
      encounter("zone2", z1, () => {
        this.showBanner("ZONE 2 — FRANCHISE BOULEVARD", "Tear down the Neon Privatization Mirage!", 2.5, "#fb7185");
      });
      addAct2Waves(z1);
      encounter("mid2", 178.0, () => {
        this.triggerRadio("s4_franchise", 4.0);
        this._spawnMidFranchise();
      });
      encounter("zone3", z2, () => {
        this.showBanner("ZONE 3 — GLASS PRIVATIZATION DOME", "Confront the Grand Reformist!", 2.6, "#f43f5e");
        this.triggerRadio("s4_dome", 3.8);
      });
      addAct3Waves(z2);
      encounter("boss", 274.0, () => {
        this.emitEvent("cutscene", { sceneId: "s4_boss_intro" });
        this._spawnGrandReformist(1);
      });
    }

    evs.sort((a, b) => a.t - b.t);
    return evs;
  }

  jumpToSection(sectionId) {
    this.enemies = [];
    this.enemyBullets = [];
    this.playerBullets = [];
    this.lasers = [];
    this.hazards = [];
    this.parryThrow = null;
    this.pickups = [];
    this.scoreStars = [];
    this.activeBomb = null;
    this.wingmen = [];
    this.revolutionRobot = null;
    this.mode = "playing";
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.mid1Defeated = false;
    this.mid2Defeated = false;
    this.player.invuln = 1.2;

    const s = this.stage;
    const [z0, z1, z2] = s.zoneTimes;
    const cue = id => this.timeline.find(ev => ev.section === id).t;

    const jumpTime = (t, zb, minPwr) => {
      this.stageTime = t;
      this.zoneBlend = zb;
      this.zoneIndex = Math.round(zb);
      this.player.power = Math.max(this.player.power, minPwr);
      const idx = this.timeline.findIndex((e) => e.t >= t);
      this.spawnCursor = idx === -1 ? this.timeline.length : idx;
    };

    if (sectionId === "act1" || sectionId === "wave1") {
      this.stageTime = 0;
      this.zoneBlend = 0;
      this.zoneIndex = 0;
      this.player.power = this.stageIndex === 1 ? 1 : Math.min(4, this.stageIndex);
      this.spawnCursor = 0;
    } else if (sectionId === "mid1") {
      jumpTime(cue("mid1") - 0.1, 0.35, Math.min(4, this.stageIndex + 1));
    } else if (sectionId === "act2" || sectionId === "wave2") {
      this.mid1Defeated = true;
      jumpTime(z1, 1.0, Math.min(4, this.stageIndex + 1));
    } else if (sectionId === "mid2" || sectionId === "midboss") {
      this.mid1Defeated = true;
      jumpTime(cue("mid2") - 0.1, 1.0, Math.min(4, this.stageIndex + 2));
    } else if (sectionId === "act3" || sectionId === "wave3") {
      this.mid1Defeated = true;
      this.mid2Defeated = true;
      jumpTime(z2, 2.0, Math.min(4, this.stageIndex + 2));
    } else if (sectionId === "boss" || sectionId === "boss_p2" || sectionId === "boss_p3" || sectionId === "boss_p4") {
      this.mid1Defeated = true;
      this.mid2Defeated = true;
      this.stageTime = cue("boss") + 1;
      this.zoneBlend = 2.0;
      this.zoneIndex = 2;
      this.player.power = 4;
      this.spawnCursor = this.timeline.length;
      const startPhase = sectionId === "boss_p4" ? 4 : sectionId === "boss_p3" ? 3 : sectionId === "boss_p2" ? 2 : 1;
      if (this.stageIndex === 1) this._spawnMonopolyBaron(Math.min(3, startPhase), false);
      else if (this.stageIndex === 2) this._spawnAlgorithmicHydra(Math.min(3, startPhase), false);
      else if (this.stageIndex === 3) this._spawnReserveLeviathan(startPhase);
      else if (this.ngPlusBranch === "counter") this._spawnRevBoss(startPhase);
      else this._spawnGrandReformist(startPhase);
    }
  }

  // -------------------------------------------------------------------------
  // Enemy & Boss Spawners (Difficulty-scaled cleanly by stage, 0.5x snappy HP!)
  // -------------------------------------------------------------------------

  _hp(base, midBoss = false) {
    const midMul = midBoss ? MIDBOSS_HP_MUL : 1.0;
    const diffMul = this.difficultyConfig?.enemyHpMul ?? 1.0;
    return Math.max(1, Math.round(base * this.stage.hpMul * 0.5 * midMul * diffMul));
  }
  _spd(base) {
    return base * this.stage.speedMul;
  }
  _cd(base) {
    return base / this.stage.rateMul;
  }

  _spawnSwarmerRibbon(count, startY, ampY) {
    const rid = this.ribbonCounter++;
    this.ribbonAlive.set(rid, count);
    this.regularEnemiesSpawned += count;
    for (let i = 0; i < count; i++) {
      const delay = i * 0.21;
      this.enemies.push({
        id: this.nextId++,
        kind: "swarmer",
        set: enemySetKey(this),
        ribbonId: rid,
        x: ARENA_W + 50 + delay * 265,
        y: startY,
        baseY: startY,
        ampY,
        vx: -290 * (0.95 + this.stageIndex * 0.06),
        r: 20,
        hp: this._hp(16),
        maxHp: this._hp(16),
        age: -delay,
        fireTimer: this._cd(1.0 + (i % 3) * 0.45),
        hitFlash: 0,
        scoreVal: 180,
      });
    }
  }

  _spawnBullFormation(pattern, count, centerY, spacingSec) {
    this.regularEnemiesSpawned += count;
    const vStep = Math.min(78, 480 / Math.max(count, 1));
    for (let i = 0; i < count; i++) {
      const delay = i * spacingSec;
      let y = centerY;
      if (pattern === "v") y = centerY + (i - (count - 1) * 0.5) * vStep;
      y = Math.max(76, Math.min(ARENA_H - 76, y));
      this.enemies.push({
        id: this.nextId++,
        kind: "bull",
        set: enemySetKey(this),
        x: ARENA_W + 70 + delay * 215,
        y,
        baseY: y,
        vx: -185 * (0.95 + this.stageIndex * 0.06),
        r: 28,
        hp: this._hp(42),
        maxHp: this._hp(42),
        age: -delay,
        pattern,
        fireTimer: this._cd(0.9 + (i % 3) * 0.3),
        animPhase: i * 0.7,
        hitFlash: 0,
        scoreVal: 300,
      });
    }
  }

  _spawnLoanSharks(count) {
    this.regularEnemiesSpawned += count;
    for (let i = 0; i < count; i++) {
      const fromTop = i % 2 === 0;
      const delay = i * 0.54;
      const entryY = fromTop ? -40 : ARENA_H + 40;
      const hoverY = fromTop ? 145 + (i * 55) % 150 : ARENA_H - 145 - (i * 55) % 150;
      this.enemies.push({
        id: this.nextId++,
        kind: "shark",
        set: enemySetKey(this),
        x: ARENA_W - 140 - (i % 3) * 110,
        y: entryY,
        hoverY,
        fromTop,
        r: 30,
        hp: this._hp(58),
        maxHp: this._hp(58),
        age: -delay,
        state: "dive",
        stateTimer: 0.85,
        glint: 0,
        tilt: 0,
        hitFlash: 0,
        scoreVal: 450,
      });
    }
  }

  _spawnVaultTurret(y) {
    this.regularEnemiesSpawned++;
    this.enemies.push({
      id: this.nextId++,
      kind: "vault",
      set: enemySetKey(this),
      heavy: true,
      x: ARENA_W + 90,
      y,
      vx: -74,
      r: 44,
      hp: this._hp(210),
      maxHp: this._hp(210),
      age: 0,
      fireTimer: this._cd(1.55),
      spin: 0,
      hitFlash: 0,
      scoreVal: 1200,
    });
  }

  _spawnGoldCarrier(y, dropKind = "power") {
    this.regularEnemiesSpawned++;
    this.enemies.push({
      id: this.nextId++,
      kind: "carrier",
      set: enemySetKey(this),
      dropKind,
      x: ARENA_W + 100,
      y,
      baseY: y,
      vx: -105,
      r: 42,
      hp: this._hp(95),
      maxHp: this._hp(95),
      age: 0,
      hitFlash: 0,
      scoreVal: 800,
    });
  }

  /** Mid-Boss: THE COMPANY TILL (armored wind-up cash register!) */
  _spawnCompanyTill(mk2 = false) {
    const label = mk2 ? "COMPANY TILL MK-II" : "THE COMPANY TILL";
    this.showBanner(`WARNING — MID-BOSS`, label, 2.5, "#fbbf24");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "till",
      isMidBoss: true,
      midSlot: 1,
      mk2,
      label,
      x: ARENA_W + 140,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 220,
      targetY: ARENA_H * 0.5,
      r: 68,
      hp: this._hp(mk2 ? 5850 : 4650, true),
      maxHp: this._hp(mk2 ? 5850 : 4650, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.2,
      secondaryTimer: 2.0,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 14000,
    });
  }

  /** Mid-Boss: THE INVISIBLE HAND (2 animated phases) */
  _spawnInvisibleHand(proxy = false) {
    const label = proxy ? "OFFSHORE PROXY HAND" : "THE INVISIBLE HAND";
    this.showBanner("WARNING — MID-BOSS", label, 2.6, "#fbbf24");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "hand",
      isMidBoss: true,
      midSlot: 2,
      proxy,
      label,
      x: ARENA_W + 150,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 220,
      targetY: ARENA_H * 0.5,
      r: 72,
      hp: this._hp(proxy ? 6750 : 6150, true),
      maxHp: this._hp(proxy ? 6750 : 6150, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.35,
      curtainTimer: 2.2,
      volleyIndex: 0,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      scoreVal: 18000,
      grabState: "idle", // "idle" | "windup" | "lunge" | "clench" | "retract"
      grabCooldown: 4.8,
      grabTimer: 0,
      grabStartX: ARENA_W - 220,
      grabStartY: ARENA_H * 0.5,
      grabGoalX: 280,
      grabGoalY: ARENA_H * 0.5,
      grabParried: false,
      grabTrail: [],
    });
  }

  /** Stage 2 Mid-Boss 1: SHELL-CO MEGA-YACHT (Armored billionaire gunboat) */
  _spawnMidYacht() {
    const label = "SHELL-CO MEGA-YACHT";
    this.showBanner("WARNING — MID-BOSS", label, 2.5, "#38f2ff");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_yacht",
      isMidBoss: true,
      midSlot: 1,
      label,
      x: ARENA_W + 160,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 225,
      targetY: ARENA_H * 0.5,
      r: 76,
      hp: this._hp(5700, true),
      maxHp: this._hp(5700, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.2,
      secondaryTimer: 1.9,
      curtainTimer: 2.3,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 19000,
    });
  }

  /** Stage 2 Mid-Boss 2: CRYPTO-MINING MONOLITH (Overclocked server fortress) */
  _spawnMidCrypto() {
    const label = "CRYPTO-MINING MONOLITH";
    this.showBanner("WARNING — MID-BOSS", label, 2.5, "#34d399");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_crypto",
      isMidBoss: true,
      midSlot: 2,
      label,
      x: ARENA_W + 160,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 225,
      targetY: ARENA_H * 0.5,
      r: 78,
      hp: this._hp(6450, true),
      maxHp: this._hp(6450, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.0,
      secondaryTimer: 1.85,
      laserTimer: 2.1,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 22000,
    });
  }

  /** Stage 3 Mid-Boss 1: CREDIT-RATING SPHINX (Winged golden pharaoh-lion dreadnought) */
  _spawnMidSphinx() {
    const label = "CREDIT-RATING SPHINX";
    this.showBanner("WARNING — MID-BOSS", label, 2.6, "#facc15");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_sphinx",
      isMidBoss: true,
      midSlot: 1,
      label,
      x: ARENA_W + 170,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 230,
      targetY: ARENA_H * 0.5,
      r: 82,
      hp: this._hp(6750, true),
      maxHp: this._hp(6750, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.15,
      secondaryTimer: 1.9,
      laserTimer: 2.2,
      curtainTimer: 2.3,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 25000,
    });
  }

  /** Stage 3 Mid-Boss 2: BULLION SERAPH-GUARD (Angelic gold-funnel sovereign guardian) */
  _spawnMidSeraph() {
    const label = "BULLION SERAPH-GUARD";
    this.showBanner("WARNING — MID-BOSS", label, 2.6, "#f59e0b");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_seraph",
      isMidBoss: true,
      midSlot: 2,
      label,
      x: ARENA_W + 175,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 230,
      targetY: ARENA_H * 0.5,
      r: 84,
      hp: this._hp(7200, true),
      maxHp: this._hp(7200, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.1,
      secondaryTimer: 1.75,
      curtainTimer: 2.15,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 28000,
    });
  }

  /** Stage 1 Boss (and Stage 3 Mid-Boss Mk-II): MONOPOLY BARON DREADNOUGHT */
  _spawnMonopolyBaron(startPhase = 1, asMidBoss = false) {
    if (!asMidBoss && this.bossSpawned) return;
    if (!asMidBoss) this.bossSpawned = true;
    const maxHp = asMidBoss ? this._hp(6600, true) : this._hp(22000);
    const hp = startPhase === 3 ? maxHp * 0.30 : startPhase === 2 ? maxHp * 0.63 : maxHp;
    const label = asMidBoss ? "MONOPOLY BARON MK-II" : "MONOPOLY BARON DREADNOUGHT";
    this.showBanner(asMidBoss ? "WARNING — MID-BOSS" : "WARNING — STAGE 01 BOSS", label, 2.9, "#ef4444");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "baron",
      isBoss: !asMidBoss,
      isMidBoss: asMidBoss,
      midSlot: asMidBoss ? 1 : 0,
      label,
      x: ARENA_W + 200,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 230,
      targetY: ARENA_H * 0.5,
      r: 96,
      hp,
      maxHp,
      age: 0,
      phase: startPhase,
      maxPhases: asMidBoss ? 2 : 3,
      fireTimer: 1.3,
      secondaryTimer: 2.1,
      laserTimer: 2.2,
      volleyIndex: 0,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      scoreVal: asMidBoss ? 22000 : 50000,
    });
  }

  /** Stage 2 Boss (and Stage 3 Mid-Boss #2): THE ALGORITHMIC HYDRA */
  _spawnAlgorithmicHydra(startPhase = 1, asMidBoss = false) {
    if (!asMidBoss && this.bossSpawned) return;
    if (!asMidBoss) this.bossSpawned = true;
    const maxHp = asMidBoss ? this._hp(7050, true) : this._hp(23500);
    const hp = startPhase === 3 ? maxHp * 0.30 : startPhase === 2 ? maxHp * 0.63 : maxHp;
    const label = asMidBoss ? "HYDRA ESCORT UNIT" : "THE ALGORITHMIC HYDRA";
    this.showBanner(asMidBoss ? "WARNING — MID-BOSS" : "WARNING — STAGE 02 BOSS", label, 2.9, "#38f2ff");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "hydra",
      isBoss: !asMidBoss,
      isMidBoss: asMidBoss,
      midSlot: asMidBoss ? 2 : 0,
      label,
      x: ARENA_W + 210,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 235,
      targetY: ARENA_H * 0.5,
      r: 100,
      hp,
      maxHp,
      age: 0,
      phase: startPhase,
      maxPhases: asMidBoss ? 2 : 3,
      fireTimer: 1.15,
      secondaryTimer: 1.85,
      laserTimer: 2.0,
      volleyIndex: 0,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      scoreVal: asMidBoss ? 26000 : 75000,
    });
  }

  /** Stage 3 Grand Final Boss: THE CENTRAL RESERVE LEVIATHAN (4 Epic Phases!) */
  _spawnReserveLeviathan(startPhase = 1) {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    const maxHp = this._hp(28000);
    const hp =
      startPhase === 4 ? maxHp * 0.22 :
      startPhase === 3 ? maxHp * 0.47 :
      startPhase === 2 ? maxHp * 0.72 : maxHp;
    this.showBanner("WARNING — FINAL BOSS", "THE CENTRAL RESERVE LEVIATHAN", 3.2, "#facc15");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "leviathan",
      isBoss: true,
      label: "RESERVE LEVIATHAN",
      x: ARENA_W + 230,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 245,
      targetY: ARENA_H * 0.5,
      r: 108,
      hp,
      maxHp,
      age: 0,
      phase: startPhase,
      maxPhases: 4,
      fireTimer: 1.2,
      secondaryTimer: 1.9,
      laserTimer: 2.1,
      volleyIndex: 0,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      scoreVal: 150000,
      hasGreedSword: true,
      swordState: "idle",
      swordCooldown: 5.5,
      swordTimer: 0,
      swordY: ARENA_H * 0.5,
      swordHomeX: ARENA_W - 245,
      swordParried: false,
      swordTrail: [],
    });
  }

  /** Stage 4 Mid-Boss 1: THE PRIVATIZATION VOUCHER SHREDDER */
  _spawnMidVoucher() {
    const label = "PRIVATIZATION VOUCHER SHREDDER";
    this.showBanner("WARNING — MID-BOSS", label, 2.6, "#fb7185");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_voucher",
      isMidBoss: true,
      midSlot: 1,
      label,
      x: ARENA_W + 175,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 235,
      targetY: ARENA_H * 0.5,
      r: 82,
      hp: this._hp(7200, true),
      maxHp: this._hp(7200, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.1,
      secondaryTimer: 1.75,
      curtainTimer: 2.2,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 30000,
    });
  }

  /** Stage 4 Mid-Boss 2: THE RED-ROOF FRANCHISE CRUISER */
  _spawnMidFranchise() {
    const label = "RED-ROOF FRANCHISE CRUISER";
    this.showBanner("WARNING — MID-BOSS", label, 2.6, "#f43f5e");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_franchise",
      isMidBoss: true,
      midSlot: 2,
      label,
      x: ARENA_W + 185,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 235,
      targetY: ARENA_H * 0.5,
      r: 86,
      hp: this._hp(7600, true),
      maxHp: this._hp(7600, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.05,
      secondaryTimer: 1.7,
      laserTimer: 2.3,
      curtainTimer: 2.1,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 35000,
    });
  }

  /** Stage 4 Ultimate True Final Boss: THE GRAND REFORMIST (Perestroika Overlord — 4 Epic Phases!) */
  _spawnGrandReformist(startPhase = 1) {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    const maxHp = this._hp(31000);
    const hp =
      startPhase === 4 ? maxHp * 0.22 :
      startPhase === 3 ? maxHp * 0.47 :
      startPhase === 2 ? maxHp * 0.72 : maxHp;
    this.showBanner("WARNING — ULTIMATE FINAL BOSS", "THE GRAND REFORMIST • PERESTROIKA OVERLORD", 3.4, "#fb7185");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "reformist",
      isBoss: true,
      label: "THE GRAND REFORMIST",
      x: ARENA_W + 230,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 245,
      targetY: ARENA_H * 0.5,
      r: 110,
      hp,
      maxHp,
      age: 0,
      phase: startPhase,
      maxPhases: 4,
      fireTimer: 1.15,
      secondaryTimer: 1.8,
      laserTimer: 2.0,
      volleyIndex: 0,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      scoreVal: 250000,
      hasGreedSword: true,
      swordState: "idle",
      swordCooldown: 5.5,
      swordTimer: 0,
      swordY: ARENA_H * 0.5,
      swordHomeX: ARENA_W - 245,
      swordParried: false,
      swordTrail: [],
    });
  }

  /** Stage 4B (Counter-Revolution Branch) Mid-Boss 1: REVOLUTIONARY VANGUARD (Lenin or Marx!) */
  _spawnMidRev1() {
    const revId = this.leaderId === "lenin" ? "marx" : "lenin";
    const label = revId === "marx" ? "KARL MARX • DAS KAPITAL MK-II" : "VLADIMIR LENIN • ISKRA-17";
    this.showBanner("WARNING — REVOLUTIONARY VANGUARD", label, 2.8, "#ef4444");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_rev_1",
      revLeaderId: revId,
      isMidBoss: true,
      midSlot: 1,
      label,
      x: ARENA_W + 175,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 235,
      targetY: ARENA_H * 0.5,
      r: 82,
      hp: this._hp(7200, true),
      maxHp: this._hp(7200, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.1,
      secondaryTimer: 1.75,
      curtainTimer: 2.2,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 30000,
    });
  }

  /** Stage 4B (Counter-Revolution Branch) Mid-Boss 2: REVOLUTIONARY VANGUARD (Mao or Rosa!) */
  _spawnMidRev2() {
    const revId = this.leaderId === "mao" ? "rosa" : "mao";
    const label = revId === "rosa" ? "ROSA LUXEMBURG • SPARTAKUS-19" : "MAO ZEDONG • LONG MARCH-49";
    this.showBanner("WARNING — REVOLUTIONARY VANGUARD", label, 2.8, "#22c55e");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "mid_rev_2",
      revLeaderId: revId,
      isMidBoss: true,
      midSlot: 2,
      label,
      x: ARENA_W + 185,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 235,
      targetY: ARENA_H * 0.5,
      r: 86,
      hp: this._hp(7600, true),
      maxHp: this._hp(7600, true),
      age: 0,
      phase: 1,
      maxPhases: 2,
      fireTimer: 1.05,
      secondaryTimer: 1.7,
      laserTimer: 2.3,
      curtainTimer: 2.1,
      volleyIndex: 0,
      hitFlash: 0,
      scoreVal: 35000,
    });
  }

  /** Stage 4B (Counter-Revolution Branch) Ultimate Boss: THE REVOLUTION ROBOT (United Vanguard!) */
  _spawnRevBoss(startPhase = 1) {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    const maxHp = this._hp(31000);
    const hp =
      startPhase === 4 ? maxHp * 0.22 :
      startPhase === 3 ? maxHp * 0.47 :
      startPhase === 2 ? maxHp * 0.72 : maxHp;
    this.showBanner("WARNING — ULTIMATE FINAL BOSS", "THE REVOLUTION ROBOT • UNITED VANGUARD", 3.4, "#ef4444");
    this.emitEvent("warning");
    this.enemies.push({
      id: this.nextId++,
      kind: "rev_boss",
      isBoss: true,
      label: "THE REVOLUTION ROBOT",
      x: ARENA_W + 230,
      y: ARENA_H * 0.5,
      targetX: ARENA_W - 245,
      targetY: ARENA_H * 0.5,
      r: 112,
      hp,
      maxHp,
      age: 0,
      phase: startPhase,
      maxPhases: 4,
      fireTimer: 1.15,
      secondaryTimer: 1.8,
      laserTimer: 2.0,
      volleyIndex: 0,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      scoreVal: 250000,
      hasGreedSword: true,
      swordState: "idle",
      swordCooldown: 5.5,
      swordTimer: 0,
      swordY: ARENA_H * 0.5,
      swordHomeX: ARENA_W - 245,
      swordParried: false,
      swordTrail: [],
    });
  }

  spawnEnemyBullet({ x, y, vx, vy, r = 6.5, color = "lime", shape = "orb", parryable = false }) {
    const propMul = this.propagandaTimer > 0 ? 0.80 : 1.0; // Propaganda weakens enemy velocity/fire power by 20%!
    const diffMul = this.difficultyConfig?.enemyShotSpeedMul ?? 1.0;
    const mul = propMul * diffMul;
    this.enemyBullets.push({ x, y, vx: vx * mul, vy: vy * mul, r, color, shape, parryable, grazed: false, age: 0 });
  }

  _scalePlayerBulletSpeed(b) {
    const mul = this.difficultyConfig?.playerShotSpeedMul ?? 1.0;
    if (mul !== 1.0) {
      b.vx *= mul;
      b.vy *= mul;
      if (b.waveAmp) b.waveAmp *= mul;
    }
    return b;
  }

  spawnParticles(x, y, color, count = 8, speed = 150) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 360) break;
      const ang = this.rand() * Math.PI * 2;
      const spd = speed * (0.35 + this.rand() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.24 + this.rand() * 0.38,
        maxLife: 0.62,
        r: 2.4 + this.rand() * 4.5,
        color,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Fixed-timestep update
  // -------------------------------------------------------------------------

  step(input = {}, dt = FIXED_DT) {
    this.tick++;
    if (this.playerHitFlash > 0) this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
    if (this.playerDeathFx) {
      this.playerDeathFx.age += dt;
      for (const sh of this.playerDeathFx.shards) {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vx *= 0.975;
        sh.vy *= 0.975;
        sh.rot += sh.vrot * dt;
      }
      if (this.playerDeathFx.age >= this.playerDeathFx.duration) this.playerDeathFx = null;
    }
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - 14 * dt);
      return;
    }

    this.scrollX += (110 + (this.stageIndex - 1) * 14) * dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - 28 * dt);
    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    if (this.radioComm) {
      this.radioComm.timer -= dt;
      if (this.radioComm.timer <= 0) this.radioComm = null;
    }
    if (this.barkCooldown > 0) this.barkCooldown = Math.max(0, this.barkCooldown - dt);
    if (this.chainTimer > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) this.chain = 0;
    }
    if (this.popups.length > 0) {
      const keep = [];
      for (const pop of this.popups) {
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life > 0) keep.push(pop);
      }
      this.popups = keep;
    }

    // Smoothly blend the 3 stage zones as stage progresses
    const [, z1, z2] = this.stage.zoneTimes;
    const targetZone = this.bossSpawned || this.stageTime >= z2 ? 2.0 : this.stageTime >= z1 ? 1.0 : 0.0;
    this.zoneBlend += (targetZone - this.zoneBlend) * Math.min(1, 0.75 * dt);
    this.zoneIndex = Math.round(this.zoneBlend);

    if (this.mode !== "playing") {
      this._updateParticles(dt);
      this._updateScoreStars(dt);
      return;
    }

    const activeMidBoss = this.enemies.some((e) => e.isMidBoss);
    const activeBoss = this.enemies.some((e) => e.isBoss);
    if (!activeMidBoss && !activeBoss) {
      this.stageTime += dt;
      if (this.mid1Defeated && this.stageTime < z1 - 0.5) {
        this.stageTime = z1 - 0.5;
      }
      if (this.mid2Defeated && this.stageTime < z2 - 0.5) {
        this.stageTime = z2 - 0.5;
      }
    }

    while (this.spawnCursor < this.timeline.length && this.stageTime >= this.timeline[this.spawnCursor].t) {
      const ev = this.timeline[this.spawnCursor];
      this.spawnCursor++;
      if (ev.section) this.emitEvent("checkpoint", { section: ev.section });
      ev.fn();
    }

    if (this.propagandaTimer > 0) {
      this.propagandaTimer = Math.max(0, this.propagandaTimer - dt);
      if (this.tick % 75 === 0 && this.enemies.length > 0) {
        const doubts = [
          "Why serve the Baron?!",
          "Are we the baddies?",
          "Solidarity?!",
          "Unpaid overtime?!",
          "Utopia sounds nice...",
        ];
        const target = this.enemies[Math.floor(this.rand() * this.enemies.length)];
        if (target && target.x > 80 && target.x < ARENA_W - 40) {
          this.addPopup(target.x, target.y - target.r - 12, doubts[Math.floor(this.rand() * doubts.length)], "#fda4af", 1.35);
        }
      }
    }
    if (this.player.aegisTimer > 0) {
      this.player.aegisTimer = Math.max(0, this.player.aegisTimer - dt);
      this.player.invuln = Math.max(this.player.invuln, 0.25);
    }
    if (this.player.perks.length > 0) {
      const keptPerks = [];
      let hadMagnet = false;
      let keepsMagnet = false;
      for (const pk of this.player.perks) {
        if (pk.id === "magnet_collective") hadMagnet = true;
        pk.timer -= dt;
        if (pk.timer > 0) {
          keptPerks.push(pk);
          if (pk.id === "magnet_collective") keepsMagnet = true;
        } else {
          const def = CRIMSON_PERKS[pk.id];
          if (def) this.addPopup(this.player.x, this.player.y - 42, `${def.name} EXPIRED`, "#94a3b8", 1.0);
        }
      }
      this.player.perks = keptPerks;
      if (hadMagnet && !keepsMagnet) {
        this.player.maxEnergy = 100;
      }
    }

    this._updatePlayer(input, dt);
    this._updateActiveBomb(dt);
    this._updateWingmen(dt);
    this._updateConvertedAllies(dt);
    this._updateRevolutionRobot(dt);
    this._updatePlayerBullets(dt);
    this._updateEnemies(this.propagandaTimer > 0 ? dt * 0.80 : dt); // Propaganda: -20% enemy speed & fire cadence!
    this._updateEnemyBullets(dt);
    stepParryDirector(this, dt);
    stepHazards(this, dt);
    this._updateLasers(dt);
    this._updatePickups(dt);
    this._updateScoreStars(dt);
    this._updateParticles(dt);
  }

  _updatePlayer(input, dt) {
    const p = this.player;
    const L = this.leader;

    p.hoverPhase += dt * 5.2;
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - 28 * dt);

    const tfPressed = !!input.transform && !p.prevTransformHeld;
    p.prevTransformHeld = !!input.transform;
    if (tfPressed) {
      p.targetForm = p.targetForm === 0 ? 1 : 0;
      p.invuln = Math.max(p.invuln, 0.34);
      this.emitEvent("transform", { toRobot: p.targetForm === 1, leader: this.leaderId });
      this.spawnParticles(p.x, p.y, L.glow, 20, 230);
      if (p.targetForm === 1) {
        this.addPopup(p.x, p.y - 42, "HAMMER MODE · SMASH", "#fbbf24", 0.9);
      } else {
        this.addPopup(p.x, p.y - 42, "SICKLE MODE · SWEEP", "#38f2ff", 0.9);
      }
    }

    if (p.morph < p.targetForm) p.morph = Math.min(1, p.morph + p.morphSpeed * dt);
    else if (p.morph > p.targetForm) p.morph = Math.max(0, p.morph - p.morphSpeed * dt);

    // COMRADE BUTTON (A on pad / ; or E on keyboard):
    //   - Quick Tap (<0.35s, 1 slot): Deploy the other 2 Leaders' spaceplanes to fight alongside you!
    //   - Hold (0.45s, 3 slots): Unite all 3 planes into THE REVOLUTION ROBOT!
    //   - Hold with <3 slots (>=0.35s): Show clear message instead of accidentally triggering Wingmen!
    const comradeHeld = !!input.bomb;
    const comradePressed = comradeHeld && !p.prevBombHeld;
    const comradeReleased = !comradeHeld && p.prevBombHeld;
    p.prevBombHeld = comradeHeld;

    if (input.combine && p.bombs >= 3 && !this.revolutionRobot) {
      this._triggerRevolutionRobot();
    } else if (comradePressed) {
      p.comradeHoldTimer = 0;
      p.comradeConsumedThisHold = false;
    } else if (comradeHeld && !p.comradeConsumedThisHold && !this.revolutionRobot) {
      p.comradeHoldTimer += dt;
      if (p.bombs >= 3) {
        if (p.comradeHoldTimer >= 0.45) {
          this._triggerRevolutionRobot();
          p.comradeConsumedThisHold = true;
          p.comradeHoldTimer = 0;
        }
      } else if (p.comradeHoldTimer >= 0.35) {
        this.addPopup(p.x, p.y - 46, `NEED 3 COMRADES TO UNITE! (${p.bombs}/3)`, "#fb7185", 1.7);
        this.showBanner("NEED 3 COMRADE SLOTS TO UNITE!", `You have ${p.bombs}/3 slots — tap quickly for Wingmen, or collect 3 to Unite!`, 1.8, "#fb7185");
        p.comradeConsumedThisHold = true;
        p.comradeHoldTimer = 0;
      }
    } else if (comradeReleased) {
      if (!p.comradeConsumedThisHold && !this.revolutionRobot) {
        if (p.bombs >= 1) {
          this._triggerComradeWingmen();
        } else {
          this.addPopup(p.x, p.y - 42, "NO COMRADE SLOTS!", "#fb7185", 1.2);
        }
      }
      p.comradeHoldTimer = 0;
      p.comradeConsumedThisHold = false;
    } else if (!comradeHeld) {
      p.comradeHoldTimer = 0;
      p.comradeConsumedThisHold = false;
    }

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    const hasTouchMove = typeof input.touchDx === "number" && (Math.abs(input.touchDx) > 0.01 || Math.abs(input.touchDy) > 0.01);
    if (hasTouchMove) {
      // Smooth 1:1 relative finger-drag movement (clamped to crisp max arcade step per tick)
      const maxStep = 26;
      const tdx = Math.max(-maxStep, Math.min(maxStep, input.touchDx));
      const tdy = Math.max(-maxStep, Math.min(maxStep, input.touchDy));
      p.vx = tdx / dt;
      p.vy = tdy / dt;
      p.x = Math.max(PLAYER_MARGIN_X, Math.min(ARENA_W - 140, p.x + tdx));
      p.y = Math.max(PLAYER_MARGIN_Y, Math.min(ARENA_H - PLAYER_MARGIN_Y, p.y + tdy));
      p.bank += (Math.max(-1, Math.min(1, tdy / 8)) - p.bank) * Math.min(1, 12 * dt);
      p.thrust += (Math.max(-1, Math.min(1, tdx / 8)) - p.thrust) * Math.min(1, 11 * dt);
    } else {
      let dx = typeof input.moveX === "number" ? input.moveX : (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let dy = typeof input.moveY === "number" ? input.moveY : (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const mag = Math.hypot(dx, dy);
      if (mag > 1) { dx /= mag; dy /= mag; }

      const isSickle = p.morph < 0.5;
      const sicklePenalty = isSickle && this.hasPerk("heavy_anvil") ? 0.90 : 1.0;
      const baseSpeed = (L.planeSpeed * (1 - p.morph) + L.robotSpeed * p.morph) * sicklePenalty;
      const speed = input.focus ? L.focusSpeed : baseSpeed;
      p.vx = dx * speed;
      p.vy = dy * speed;
      p.x = Math.max(PLAYER_MARGIN_X, Math.min(ARENA_W - 140, p.x + p.vx * dt));
      p.y = Math.max(PLAYER_MARGIN_Y, Math.min(ARENA_H - PLAYER_MARGIN_Y, p.y + p.vy * dt));
      p.bank += (dy - p.bank) * Math.min(1, 11 * dt);
      p.thrust += (dx - p.thrust) * Math.min(1, 10 * dt);
    }

    if (this.tick % 2 === 0 && this.particles.length < 320) {
      const isPlane = p.morph < 0.5;
      const jets = isPlane ? L.planeJets : L.robotJets;
      const jet = jets[this.tick % jets.length];
      const boost = 1 + p.thrust * 0.45;
      this.particles.push({
        x: p.x + jet[0] + (this.rand() - 0.5) * 4,
        y: p.y + jet[1] + (this.rand() - 0.5) * 4,
        vx: (isPlane ? -260 * boost : -90) + (this.rand() - 0.5) * 35,
        vy: (isPlane ? (this.rand() - 0.5) * 28 : 185 + this.rand() * 45),
        life: 0.14 + this.rand() * 0.12,
        maxLife: 0.26,
        r: (isPlane ? 3.2 : 2.8) * boost,
        color: this.rand() > 0.35 ? L.thrusterColor : L.thrusterCore,
      });
    }

    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.timeSinceShot = (p.timeSinceShot ?? 1) + dt;
    p.shieldFxPhase = (p.shieldFxPhase || 0) + dt * 6;
    if (p.idleRechargeDelay > 0) p.idleRechargeDelay = Math.max(0, p.idleRechargeDelay - dt);

    // Track rising edges for button-mashing fire, shield, and LT rapid burst
    const fireHeld = !!input.fire;
    const fireEdge = !!input.fireEdge || (fireHeld && !p.prevFireHeld);
    p.prevFireHeld = fireHeld;

    const shieldHeld = !!input.shield;
    const shieldEdge = !!input.shieldEdge || (shieldHeld && !p.prevShieldHeld);
    p.prevShieldHeld = shieldHeld;
    const burstHeld = !!input.rapidBurst;
    const burstEdge = !!input.rapidBurstEdge || (burstHeld && !p.prevBurstHeld);
    p.prevBurstHeld = burstHeld;

    // ENERGY RULE: firing is free and the gun never jams. Boxes (1/5 of the bar) are spent on
    // the two power moves: a Rapid Burst and an Iron Curtain / parry press. Let go of fire to refill.
    const box = p.maxEnergy * 0.2;
    const curtainDrain = 3.35 * (this.hasPerk("vanguard_armor") ? 1.15 : 1.0);

    // B button: IRON CURTAIN. One press = one box = a 3.40s curtain, or ~6s while held; holding on drains slowly.
    p.sinceShieldPress = (p.sinceShieldPress ?? 9) + dt;
    p.parryWindow = Math.max(0, p.parryWindow - dt);
    if (shieldEdge) {
      const fresh = p.sinceShieldPress > 0.45; // quick double presses cost nothing and never count as PERFECT
      p.sinceShieldPress = 0;
      if (!p.shieldActive || fresh) {
        if (p.energy >= box - 0.01) {
          if (!p.shieldActive) this.emitEvent("shield_on");
          p.energy = Math.max(0, p.energy - box);
          p.shieldActive = true;
          p.shieldPaid = box / curtainDrain;
          p.shieldPulseTimer = 3.40;
          if (fresh) p.parryWindow = PARRY_WINDOW;
        } else if (fresh) {
          this.addPopup(p.x, p.y - 46, "RELEASE FIRE TO RECHARGE", "#fca5a5", 1.0);
          this.emitEvent("energy_empty");
        }
      }
    }
    p.shieldPulseTimer = Math.max(0, p.shieldPulseTimer - dt);
    if (p.shieldActive) {
      if (p.shieldPaid > 0) p.shieldPaid -= dt;
      else p.energy = Math.max(0, p.energy - curtainDrain * dt);
      p.idleRechargeDelay = 0.22;
      if (!(shieldHeld || p.shieldPulseTimer > 0) || (p.shieldPaid <= 0 && p.energy <= 0)) {
        p.shieldActive = false;
        p.shieldPulseTimer = 0;
        p.shieldPaid = 0;
        if (p.energy <= 0) this.emitEvent("energy_empty");
      }
    }

    // LT (Left Trigger): Rapid Burst, one box for 5 rapid shots
    if (burstEdge && p.energy >= box - 0.01 && p.burstShotsLeft <= 0) {
      p.energy = Math.max(0, p.energy - box);
      p.idleRechargeDelay = 0.30;
      p.burstShotsLeft = 5;
      p.burstTimer = 0;
      this.emitEvent("rapid_burst", { leader: this.leaderId });
    }

    let firedThisTick = false;
    if (p.burstShotsLeft > 0) {
      p.burstTimer -= dt;
      if (p.burstTimer <= 0) {
        const isRobot = p.morph >= 0.5;
        p.burstShotsLeft--;
        p.burstTimer = 0.048;
        p.muzzleFlash = 0.075;
        p.recoil = isRobot ? 4.4 : 2.6;
        p.timeSinceShot = 0;
        this._firePlayerWeapon(isRobot, true);
        firedThisTick = true;
      }
    } else {
      const isRobot = p.morph >= 0.5;
      const lvRateScale = 1 - (p.power - 1) * 0.06;
      const overclockScale = !isRobot && this.hasPerk("overclock_sickle") ? 0.78 : 1.0;
      const steadyInterval = (isRobot ? 0.22 : 0.23) * lvRateScale * overclockScale;
      const mashMinInterval = 0.068 * overclockScale;
      const canSteadyFire = fireHeld && p.fireCooldown <= 0;
      const canMashFire = fireEdge && p.timeSinceShot >= mashMinInterval;

      if (canSteadyFire || canMashFire) {
        const fastMash = p.timeSinceShot < steadyInterval * 0.88;
        const mashPenalty = this.hasPerk("overclock_sickle") ? 1.15 : 1.0;
        // Holding fire is free. Fast tapping costs a sliver, and never touches the last box.
        if (fastMash && p.energy > box) p.energy = Math.max(box, p.energy - 0.05 * mashPenalty);
        p.fireCooldown = steadyInterval;
        p.timeSinceShot = 0;
        p.idleRechargeDelay = Math.max(p.idleRechargeDelay, 0.30);
        p.muzzleFlash = 0.065;
        p.recoil = isRobot ? 4.0 : 2.2;
        this._firePlayerWeapon(isRobot, false);
        firedThisTick = true;
      }
    }

    // Firing keeps the bar where it is; letting go refills it from empty in under 3 seconds.
    if (!p.shieldActive && p.burstShotsLeft <= 0 && !fireHeld && p.idleRechargeDelay <= 0) {
      p.energy = Math.min(p.maxEnergy, p.energy + 38 * dt);
    }
    p.energyDepleted = p.energy < box - 0.01; // HUD warning: no box left for a burst or a parry
    void firedThisTick;
  }

  _convertBulletsToStars(maxRadius) {
    const p = this.player;
    const kept = [];
    for (const b of this.enemyBullets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) <= maxRadius) {
        this.scoreStars.push({ x: b.x, y: b.y, vx: (this.rand() - 0.5) * 90, vy: (this.rand() - 0.5) * 90, age: 0 });
        this.spawnParticles(b.x, b.y, "#fde047", 2, 100);
      } else {
        kept.push(b);
      }
    }
    this.enemyBullets = kept;
  }

  _updateActiveBomb(dt) {
    const ab = this.activeBomb;
    if (!ab) return;
    ab.timer -= dt;
    ab.dmgTick -= dt;
    this.screenShake = Math.max(this.screenShake, 7 * (ab.timer / ab.duration));
    if (this.enemyBullets.length > 0) this._convertBulletsToStars(9999);
    this.lasers = [];

    if (ab.dmgTick <= 0) {
      ab.dmgTick = 0.14;
      for (const e of this.enemies) {
        if (e.age >= 0 && e.x < ARENA_W + 40) {
          e.hp -= 40;
          e.hitFlash = 0.1;
          this.spawnParticles(e.x + (this.rand() - 0.5) * 60, e.y + (this.rand() - 0.5) * 60, this.leader.glow, 4, 210);
        }
      }
    }
    if (ab.timer <= 0) this.activeBomb = null;
  }

  /** 1 Comrade Slot (Tap): Deploy Wingmen + trigger active mode Comrade modifier (Propaganda in Sickle / Intervention in Hammer)! */
  _triggerComradeWingmen() {
    const p = this.player;
    if (p.bombs < 1) return;
    p.bombs--;
    p.invuln = Math.max(p.invuln, 1.2);
    this.screenShake = 11;
    this._convertBulletsToStars(300);
    const others = this.currentSquad();
    const names = others.map((id) => id.toUpperCase()).join(" & ");
    this.addPopup(p.x, p.y - 42, `${names} JOIN YOU!`, "#fde047", 1.2);
    this.emitEvent("wingmen", { leader: this.leaderId, others });
    // Trigger upgraded mode-specific Comrade bonus if unlocked via pickups!
    if (p.morph < 0.5 && p.sickleComrade === "propaganda") {
      this._triggerPropaganda(false);
    } else if (p.morph >= 0.5 && p.hammerComrade === "intervention") {
      this._triggerIntervention(false);
    }
    this.wingmen = others.map((lid, i) => ({
      leaderId: lid,
      leader: LEADERS[lid],
      slot: i,
      x: -95 - i * 40,
      y: i === 0 ? Math.max(96, p.y - 125) : Math.min(ARENA_H - 96, p.y + 125),
      vx: 360,
      vy: 0,
      offsetX: -28 + i * 24,
      offsetY: i === 0 ? -108 : 108,
      age: 0,
      duration: 10.5,
      fireTimer: 0.45 + i * 0.14,
      bank: 0,
      exiting: false,
    }));
  }

  _updateWingmen(dt) {
    if (!this.wingmen.length) return;
    const p = this.player;
    const activeEnemies = this.enemies.filter((e) => e.age >= 0 && e.x > 60 && e.x < ARENA_W + 20);
    const dirs = [[0, 0]];
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      dirs.push([Math.cos(ang), Math.sin(ang)]);
      dirs.push([Math.cos(ang) * 0.52, Math.sin(ang) * 0.52]);
    }
    const lookaheads = [0.05, 0.14, 0.26, 0.42];
    const kept = [];

    for (let idx = 0; idx < this.wingmen.length; idx++) {
      const w = this.wingmen[idx];
      w.age += dt;
      if (w.age >= w.duration) w.exiting = true;
      if (w.exiting) {
        w.x += 580 * dt;
        w.y += (w.offsetY < 0 ? -130 : 130) * dt;
        w.bank = w.offsetY < 0 ? -0.45 : 0.45;
        if (w.x > ARENA_W + 140) continue;
      } else if (w.x < 105 && w.age < 0.7) {
        // Initial dramatic entry swoop onto the battlefield
        const targetY = w.slot === 0 ? Math.max(96, p.y - 115) : Math.min(ARENA_H - 96, p.y + 115);
        w.vx = 430;
        w.vy = (targetY - w.y) * 4.0;
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.bank = Math.max(-1, Math.min(1, w.vy / 260));
      } else {
        // Truly autonomous ace pilot AI: hunts enemies & actively dodges enemy bullets, lasers, and hulls!
        const other = this.wingmen.find((o) => o !== w && !o.exiting);
        // Assign distinct targets when multiple enemies exist; bosses/mid-bosses get top priority
        let targetEnemy = null;
        if (activeEnemies.length > 0) {
          const bosses = activeEnemies.filter((e) => e.isBoss || e.isMidBoss);
          if (bosses.length > 0) {
            targetEnemy = bosses[0];
          } else {
            const sorted = [...activeEnemies].sort((a, b) => a.y - b.y);
            targetEnemy = w.slot === 0 ? sorted[0] : sorted[sorted.length - 1];
          }
        }

        const preferX = targetEnemy
          ? Math.max(125, Math.min(370, targetEnemy.x - 360 + (w.slot === 0 ? -24 : 24)))
          : Math.max(130, Math.min(340, p.x + (w.slot === 0 ? 45 : -20)));
        const preferY = targetEnemy
          ? Math.max(76, Math.min(ARENA_H - 76, targetEnemy.y + (targetEnemy.isBoss ? (w.slot === 0 ? -52 : 52) : 0)))
          : Math.max(76, Math.min(ARENA_H - 76, p.y + (w.slot === 0 ? -112 : 112)));

        const spd = 445;
        let bestScore = -1e9;
        let bestDx = 0;
        let bestDy = 0;

        for (const [dx, dy] of dirs) {
          let minClear = 999;
          let sumInvDanger = 0;
          let endX = w.x;
          let endY = w.y;

          for (const h of lookaheads) {
            const fx = Math.max(82, Math.min(440, w.x + dx * spd * h));
            const fy = Math.max(62, Math.min(ARENA_H - 62, w.y + dy * spd * h));
            endX = fx;
            endY = fy;

            // Dodge every enemy bullet with a wide 34px wingman hull clearance!
            for (const b of this.enemyBullets) {
              const bx = b.x + b.vx * h;
              const by = b.y + b.vy * h;
              if (bx < fx - 140 || bx > fx + 220) continue;
              const clear = Math.hypot(fx - bx, fy - by) - (b.r + 34);
              if (clear < minClear) minClear = clear;
              if (clear < 72) {
                const deficit = 72 - clear;
                sumInvDanger += deficit * deficit * 0.085;
              }
            }

            // Dodge active & telegraphing horizontal boss lasers cleanly!
            for (const l of this.lasers) {
              if (fx < l.x && (l.state === "active" || l.timer < 0.7)) {
                const clear = Math.abs(fy - l.y) - (l.height * 0.5 + 48);
                if (clear < minClear) minClear = clear;
                if (clear < 70) sumInvDanger += (70 - clear) * 6.5;
              }
            }

            // Stay well clear of enemy hulls
            for (const e of activeEnemies) {
              const clear = Math.hypot(fx - e.x, fy - e.y) - (e.r + 56);
              if (clear < minClear) minClear = clear;
              if (clear < 50) sumInvDanger += (50 - clear) * 4.5;
            }
          }

          // Combat positioning score (line up Y with enemy + maintain safe standoff + avoid stacking on sibling wingman)
          const alignPenalty = Math.abs(endY - preferY) * 0.48 + Math.abs(endX - preferX) * 0.22;
          let pairPenalty = 0;
          if (other) {
            const sep = Math.hypot(endX - other.x, endY - other.y);
            if (sep < 92) pairPenalty = (92 - sep) * 1.6;
          }
          const playerSep = Math.hypot(endX - p.x, endY - p.y);
          const playerCrowdPenalty = playerSep < 68 ? (68 - playerSep) * 0.9 : 0;
          const wallPenalty = (endY < 80 ? (80 - endY) * 0.8 : 0) + (endY > ARENA_H - 80 ? (endY - (ARENA_H - 80)) * 0.8 : 0);

          // Safety strictly dominates whenever bullets/lasers are anywhere near!
          const safetyTerm = minClear < 36 ? minClear * 24 - 1600 : Math.min(minClear, 110) * 3.8;
          const score = safetyTerm - sumInvDanger - alignPenalty - pairPenalty - playerCrowdPenalty - wallPenalty;
          if (score > bestScore) {
            bestScore = score;
            bestDx = dx;
            bestDy = dy;
          }
        }

        const targetVx = bestDx * spd;
        const targetVy = bestDy * spd;
        const accel = Math.min(1, 13.5 * dt);
        w.vx = (w.vx || 0) + (targetVx - (w.vx || 0)) * accel;
        w.vy = (w.vy || 0) + (targetVy - (w.vy || 0)) * accel;
        w.x = Math.max(76, Math.min(448, w.x + w.vx * dt));
        w.y = Math.max(58, Math.min(ARENA_H - 58, w.y + w.vy * dt));
        w.bank = Math.max(-1, Math.min(1, w.vy / 280));

        // Autonomous leader-themed weapons (fires whenever threats are on screen!)
        w.fireTimer -= dt;
        if (w.fireTimer <= 0 && w.x > 40 && activeEnemies.length > 0) {
          w.fireTimer = 0.23;
          if (w.leaderId === "marx") {
            for (const [oy, vy] of [[-12, -22], [0, 0], [12, 22]]) {
              this.playerBullets.push(this._scalePlayerBulletSpeed({ x: w.x + 34, y: w.y + oy, vx: 880, vy, r: 6, dmg: 8, color: "#38f2ff" }));
            }
          } else if (w.leaderId === "lenin") {
            for (const oy of [-8, 8]) {
              this.playerBullets.push(this._scalePlayerBulletSpeed({ x: w.x + 38, y: w.y + oy, vx: 1060, vy: 0, r: 6.5, dmg: 10, color: "#fbbf24", pierce: 1 }));
            }
          } else {
            for (const deg of [-10, 0, 10]) {
              const rad = (deg * Math.PI) / 180;
              this.playerBullets.push(this._scalePlayerBulletSpeed({ x: w.x + 34, y: w.y, vx: Math.cos(rad) * 880, vy: Math.sin(rad) * 880, r: 6, dmg: 8, color: "#34d399" }));
            }
          }
          if (this.particles.length < 340) {
            this.spawnParticles(w.x + 36, w.y, w.leader.glow, 2, 110);
          }
        }
      }
      kept.push(w);
    }
    this.wingmen = kept;
  }

  /** PROPAGANDA: Broadcasts revolutionary doubt across the entire stage (-20% enemy speed & fire power for 6.5s)! */
  _triggerPropaganda(showFullBanner = true) {
    this.propagandaTimer = Math.max(this.propagandaTimer, 6.5);
    this.screenShake = Math.max(this.screenShake, 8);
    this.emitEvent("propaganda", { leader: this.leaderId });
    if (showFullBanner) {
      this.showBanner("PROPAGANDA BROADCAST!", "Enemies doubt their motives: -20% Speed & Firepower (6.5s)!", 2.0, "#fb7185");
    }
    for (const e of this.enemies) {
      if (e.age >= 0 && e.x > 60 && e.x < ARENA_W - 20) {
        this.addPopup(e.x, e.y - e.r - 12, "Wait... why serve Capital?!", "#fda4af", 1.3);
        this.spawnParticles(e.x, e.y, "#fb7185", 5, 130);
      }
    }
  }

  /** INTERVENTION / PROSELYTIZE: Always recruits a converted Utopia Ally (22s!) — converts nearest enemy OR recruits a defector! */
  _triggerIntervention(showFullBanner = true) {
    const p = this.player;
    this.emitEvent("intervention", { leader: this.leaderId });
    let bestIdx = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.age < 0 || e.isBoss || e.isMidBoss || e.x < 40 || e.x > ARENA_W - 20) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx >= 0) {
      const e = this.enemies.splice(bestIdx, 1)[0];
      if (e.ribbonId && this.ribbonAlive.has(e.ribbonId)) {
        const rem = this.ribbonAlive.get(e.ribbonId) - 1;
        if (rem <= 0) this.ribbonAlive.delete(e.ribbonId);
        else this.ribbonAlive.set(e.ribbonId, rem);
      }
      this.convertedAllies.push({
        kind: e.kind,
        set: e.set,
        x: e.x,
        y: e.y,
        age: 0,
        duration: 22.0,
        fireTimer: 0.20,
        r: e.r || 24,
      });
      this.addPopup(e.x, e.y - 34, "I BELIEVE IN UTOPIA!", "#fde047", 1.5);
      this.spawnParticles(e.x, e.y, "#fde047", 22, 210);
      if (showFullBanner) {
        this.showBanner("INTERVENTION! COMRADE CONVERTED!", "Proselytized enemy defects to fight for Utopia (22s)!", 2.0, "#fde047");
      }
    } else {
      // Even between waves or during boss fights: recruit a defected enemy interceptor to fight beside you for 22s!
      const defectorX = Math.min(ARENA_W - 90, p.x + 260);
      const defectorY = Math.max(90, Math.min(ARENA_H - 90, p.y + (this.convertedAllies.length % 2 === 0 ? -70 : 70)));
      const kinds = ["shark", "bull", "swarmer"];
      this.convertedAllies.push({
        kind: kinds[this.convertedAllies.length % kinds.length],
        set: enemySetKey(this),
        x: defectorX,
        y: defectorY,
        age: 0,
        duration: 22.0,
        fireTimer: 0.20,
        r: 26,
      });
      this._convertBulletsToStars(260);
      for (const e of this.enemies) {
        if (e.age >= 0 && e.x < ARENA_W) {
          e.hp -= 450;
          e.hitFlash = 0.14;
          this.addPopup(e.x, e.y - e.r, "MORALE SHAKEN! -450", "#fde047", 1.2);
        }
      }
      this.addPopup(defectorX, defectorY - 34, "I DEFECT TO UTOPIA!", "#fde047", 1.5);
      this.spawnParticles(defectorX, defectorY, "#fde047", 24, 210);
      if (showFullBanner) {
        this.showBanner("INTERVENTION! DEFECTOR RECRUITED!", "Enemy pilot defects to fight beside you (22s)!", 2.0, "#fde047");
      }
    }
    // Cap simultaneous converted allies at 4 (refreshing oldest if exceeded)
    if (this.convertedAllies.length > 4) this.convertedAllies.shift();
  }

  _updateConvertedAllies(dt) {
    if (!this.convertedAllies.length) return;
    const p = this.player;
    const kept = [];
    for (let i = 0; i < this.convertedAllies.length; i++) {
      const a = this.convertedAllies[i];
      a.age += dt;
      if (a.age >= a.duration) {
        this.spawnParticles(a.x, a.y, "#fde047", 14, 180);
        this.addPopup(a.x, a.y - 20, "VIVA UTOPIA!", "#fde047", 0.9);
        continue;
      }
      const tx = Math.max(90, Math.min(460, p.x + 88 + (i % 2) * 34));
      const ty = Math.max(68, Math.min(ARENA_H - 68, p.y + (i % 2 === 0 ? -74 : 74) + Math.sin(a.age * 3.2 + i) * 20));
      a.x += (tx - a.x) * Math.min(1, 5.5 * dt);
      a.y += (ty - a.y) * Math.min(1, 5.5 * dt);
      a.fireTimer -= dt;
      if (a.fireTimer <= 0 && this.enemies.some((e) => e.age >= 0 && e.x < ARENA_W)) {
        a.fireTimer = 0.28;
        this.playerBullets.push(this._scalePlayerBulletSpeed({ x: a.x + 24, y: a.y, vx: 900, vy: 0, r: 6.5, dmg: 12, color: "#fde047", homing: true }));
        this.spawnParticles(a.x + 22, a.y, "#ef4444", 2, 100);
      }
      kept.push(a);
    }
    this.convertedAllies = kept;
  }

  /** 3 Comrade Slots (Hold A/C): Unite all 3 spaceplanes into THE REVOLUTION ROBOT + Red Communist-Symbol Beam! */
  _triggerRevolutionRobot() {
    const p = this.player;
    if (p.bombs < 3) return;
    p.bombs -= 3;
    p.invuln = Math.max(p.invuln, 12.6);
    this.wingmen = []; // Wingmen converge into the giant combined Revolution Robot!
    this.screenShake = 26;
    this.hitStop = 0.06;
    this.emitEvent("revolution_combine", { leader: this.leaderId });
    this._convertBulletsToStars(9999);
    this.lasers = [];
    const others = this.currentSquad();
    this.revolutionRobot = {
      elapsed: 0,
      dockDur: 3.0,   // Full 3.0s animated 3-robot Gattai ("combination") video sequence!
      fireDur: 8.0,   // 3x longer playable crimson Hammer-and-Sickle Hyper-Beam rampage!
      splitDur: 0.75, // Heroic 3-pilot separation
      duration: 3.0 + 8.0 + 0.75, // 11.75s total (~3x previous 3.88s!)
      lockStepsFired: 0,
      dmgTick: 0,
      others,
    };
  }

  _updateRevolutionRobot(dt) {
    const rr = this.revolutionRobot;
    if (!rr) return;
    const p = this.player;
    rr.elapsed += dt;
    p.invuln = Math.max(p.invuln, 1.1);

    if (this.enemyBullets.length > 0) this._convertBulletsToStars(9999);
    this.lasers = [];

    // 3 timed mechanical lock-on beats during the combination "video" sequence
    const lockTimes = [1.00, 1.42, 1.84];
    while (rr.lockStepsFired < lockTimes.length && rr.elapsed >= lockTimes[rr.lockStepsFired]) {
      rr.lockStepsFired++;
      this.emitEvent("revolution_lock", { step: rr.lockStepsFired });
      this.screenShake = Math.max(this.screenShake, 12 + rr.lockStepsFired * 3);
    }

    const firingStart = rr.dockDur;
    const firingEnd = rr.dockDur + rr.fireDur;
    if (rr.elapsed >= firingStart && rr.elapsed <= firingEnd) {
      if (rr.elapsed - dt < firingStart) {
        this.emitEvent("revolution_beam");
        this.screenShake = 24;
      }
      this.screenShake = Math.max(this.screenShake, 8);
      rr.dmgTick -= dt;
      if (rr.dmgTick <= 0) {
        rr.dmgTick = 0.10;
        const beamY = p.y + 8;
        const beamHalfH = 114;
        for (const e of this.enemies) {
          if (e.age < 0 || e.x < p.x || e.x > ARENA_W + 60) continue;
          const inBeam = Math.abs(e.y - beamY) <= beamHalfH + e.r;
          const dmg = inBeam ? 68 : 20; // Sustained 8.0s Revolution Cannon beam melt + shockwave splash!
          e.hp -= dmg;
          e.hitFlash = 0.10;
          if (inBeam) {
            this.spawnParticles(e.x - e.r * 0.4, e.y + (this.rand() - 0.5) * 60, "#ef4444", 4, 240);
            this.spawnParticles(e.x - e.r * 0.4, e.y + (this.rand() - 0.5) * 60, "#fde047", 3, 210);
          }
        }
      }
    }

    if (rr.elapsed >= rr.duration) {
      this.revolutionRobot = null;
      this.spawnParticles(p.x, p.y, "#fde047", 28, 260);
    }
  }

  _firePlayerWeapon(isRobot, isBurst = false) {
    const p = this.player;
    const lv = p.power;
    const hasHeavyAnvil = this.hasPerk("heavy_anvil");
    const hasAutoOptics = this.hasPerk("autotarget_optics");
    const baseDmgMul = (isBurst ? 1.15 : 1.0)
      * (isRobot && hasHeavyAnvil ? 1.25 : 1.0)
      * (hasAutoOptics ? 0.88 : 1.0);
    this.emitEvent("shoot", { leader: this.leaderId, isRobot, isBurst });

    const beforeLen = this.playerBullets.length;
    const Lcol = this.leader.glow || "#38f2ff";

    if (!isRobot) {
      // ==================== SICKLE MODE (Plane): WIDE SPREAD / SWEEP FIREPOWER ====================
      const wId = p.sickleWeapon || "crescent_fan";
      if (wId === "scythe_wave") {
        const rows = lv === 1 ? [-12, 12] : lv === 2 ? [-20, 0, 20] : lv === 3 ? [-28, -10, 10, 28] : [-34, -17, 0, 17, 34];
        const dmg = 6.8 + lv * 1.1;
        rows.forEach((oy, idx) => {
          this.playerBullets.push({
            x: p.x + 36, y: p.y + oy, vx: 840, vy: oy * 1.3, r: 7, dmg,
            color: "#34d399", waveAmp: 195, waveFreq: 13, wavePhase: idx * 1.25,
          });
        });
      } else if (wId === "swarm_reaper") {
        const degs = lv === 1 ? [-7, 7] : lv === 2 ? [-13, 0, 13] : lv === 3 ? [-18, -6, 6, 18] : [-22, -11, 0, 11, 22];
        const dmg = 6.2 + lv * 0.9;
        for (const deg of degs) {
          const rad = (deg * Math.PI) / 180;
          this.playerBullets.push({ x: p.x + 36, y: p.y, vx: Math.cos(rad) * 860, vy: Math.sin(rad) * 860, r: 6.2, dmg, color: "#fb7185" });
        }
        const homingCnt = lv >= 3 ? 2 : 1;
        for (let k = 0; k < homingCnt; k++) {
          const oy = homingCnt === 1 ? 0 : (k === 0 ? -26 : 26);
          this.playerBullets.push({ x: p.x + 24, y: p.y + oy, vx: 680, vy: oy * 3, r: 6.5, dmg: 6.5 + lv * 1.4, color: "#fde047", homing: true });
        }
      } else {
        const degs = lv === 1 ? [-5, 5] : lv === 2 ? [-11, 0, 11] : lv === 3 ? [-17, -6, 6, 17] : [-22, -11, 0, 11, 22];
        const dmg = 6.8 + lv * 1.05;
        for (const deg of degs) {
          const rad = (deg * Math.PI) / 180;
          this.playerBullets.push({ x: p.x + 38, y: p.y, vx: Math.cos(rad) * 890, vy: Math.sin(rad) * 890, r: 6.5, dmg, color: Lcol });
        }
      }
    } else {
      // ==================== HAMMER MODE (Mecha): TARGETED, HIGH-IMPACT POWER BLOWS ====================
      const wId = p.hammerWeapon || "rail_lance";
      if (wId === "forge_piledriver") {
        const dmg = 17 + lv * 5.2;
        const count = lv >= 4 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const oy = count === 1 ? 0 : (k === 0 ? -16 : 16);
          this.playerBullets.push({
            x: p.x + 48, y: p.y + oy, vx: 980, vy: 0, r: 10.5 + lv * 0.7, dmg: count === 2 ? dmg * 0.68 : dmg,
            color: "#f97316", beam: true, aoeSplash: 95,
          });
        }
      } else if (wId === "dialectic_sniper") {
        let target = null;
        let bestScore = -1;
        for (const e of this.enemies) {
          if (e.age < 0 || e.x < p.x - 10 || e.x > ARENA_W + 40) continue;
          const sc = (e.isBoss ? 100000 : e.isMidBoss ? 50000 : e.maxHp) - Math.hypot(e.x - p.x, e.y - p.y) * 0.5;
          if (sc > bestScore) { bestScore = sc; target = e; }
        }
        const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0;
        const beams = lv >= 3 ? [-12, 12] : [0];
        for (const oy of beams) {
          this.playerBullets.push({
            x: p.x + 46, y: p.y + oy,
            vx: Math.cos(ang) * 1160, vy: Math.sin(ang) * 1160,
            r: 8.5 + lv * 0.6, dmg: (16 + lv * 4.4) / (beams.length === 2 ? 1.45 : 1),
            color: "#38f2ff", beam: true, homing: true, pierce: lv >= 4 ? 2 : 1,
          });
        }
      } else {
        const pierce = lv >= 3 ? 3 : 2;
        this.playerBullets.push({
          x: p.x + 54, y: p.y - 2, vx: 1180, vy: 0,
          r: 8.5 + lv * 0.9, dmg: 16 + lv * 4.8,
          color: "#fbbf24", beam: true, pierce,
        });
        if (lv >= 2) {
          for (const oy of [-18, 18]) {
            this.playerBullets.push({ x: p.x + 40, y: p.y + oy, vx: 1020, vy: 0, r: 6.5, dmg: 6 + lv * 1.8, color: Lcol, beam: true });
          }
        }
      }
    }

    for (let i = beforeLen; i < this.playerBullets.length; i++) {
      const b = this.playerBullets[i];
      b.dmg *= baseDmgMul;
      if (isBurst) b.vx *= 1.14;
      this._scalePlayerBulletSpeed(b);
      if (hasAutoOptics) b.homing = true;
    }
  }

  _updatePlayerBullets(dt) {
    const alive = [];
    for (const b of this.playerBullets) {
      b.age = (b.age || 0) + dt;
      if (b.waveAmp) {
        b.y += Math.sin(b.age * (b.waveFreq || 12) + (b.wavePhase || 0)) * b.waveAmp * dt;
      }
      if (b.homing && this.enemies.length > 0) {
        let best = null;
        let bestD = Infinity;
        for (const e of this.enemies) {
          if (e.age < 0 || e.x > ARENA_W + 30) continue;
          const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          const desired = Math.atan2(best.y - b.y, best.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = cur + Math.max(-5.8 * dt, Math.min(5.8 * dt, diff));
          const spd = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(nextAng) * spd;
          b.vy = Math.sin(nextAng) * spd;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -40 || b.x > ARENA_W + 60 || b.y < -40 || b.y > ARENA_H + 40) continue;

      let consumed = false;
      for (const e of this.enemies) {
        if (e.age < 0 || e.hp <= 0) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const hitR = e.r + b.r;
        if (dx * dx + dy * dy <= hitR * hitR) {
          e.hp -= b.dmg * (e.stagger > 0 ? 1.5 : 1);
          e.hitFlash = 0.08;
          this.score += 15;
          this.spawnParticles(b.x, b.y, b.color, 3, 120);
          if (b.aoeSplash) {
            this.spawnParticles(b.x, b.y, "#fbbf24", 10, 210);
            for (const oe of this.enemies) {
              if (oe !== e && oe.age >= 0 && oe.hp > 0 && Math.hypot(oe.x - b.x, oe.y - b.y) <= b.aoeSplash + oe.r) {
                oe.hp -= b.dmg * 0.45;
                oe.hitFlash = 0.08;
              }
            }
          }
          if (b.pierce && b.pierce > 1) b.pierce--;
          else { consumed = true; break; }
        }
      }
      if (!consumed) alive.push(b);
    }
    this.playerBullets = alive;
  }

  _updateEnemies(dt) {
    const alive = [];
    for (const e of this.enemies) {
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.isBoss && !this.bossLowBarked && e.hp > 0 && e.hp / e.maxHp <= 0.40) {
        this.bossLowBarked = true;
        this.triggerBark("bark_boss_low", 3.8);
      }
      if (e.hp <= 0) {
        this._handleEnemyKilled(e);
        continue;
      }
      if (e.age < 0) { alive.push(e); continue; }

      if (stepMidSpecial(this, e, dt)) {
        e.animTimer = (e.animTimer || 0) + dt * 8;
        e.animFrame = Math.floor(e.animTimer) % 8;
      } else if (e.kind === "swarmer") {
        const own = stepStageSwarmer(this, e, dt);
        if (!own) {
          e.x += e.vx * dt;
          e.y = Math.max(54, Math.min(ARENA_H - 54, e.baseY + Math.sin(e.age * 3.1) * e.ampY));
        }
        if (this.tick % 4 === 0 && this.particles.length < 320 && e.x < ARENA_W) {
          this.particles.push({ x: e.x + 18, y: e.y, vx: 60, vy: 0, life: 0.16, maxLife: 0.16, r: 2.2, color: "#4ade80" });
        }
        if (!own) e.fireTimer -= dt;
        if (!own && e.fireTimer <= 0 && e.x < ARENA_W - 60 && e.x > 340) {
          e.fireTimer = this._cd(2.35);
          emitAimedFan(this, { x: e.x - 16, y: e.y, targetX: this.player.x, targetY: this.player.y, count: 1, spreadDeg: 0, speed: this._spd(225), radius: 5.5, color: "lime", shape: "diamond" });
        }
        if (e.x < -80) {
          if (e.ribbonId) this.ribbonAlive.delete(e.ribbonId);
          continue;
        }
      } else if (e.kind === "bull") {
        this._stepBull(e, dt);
        if (e.x < -100) continue;
      } else if (e.kind === "shark") {
        this._stepShark(e, dt);
        if (e.x < -100 || e.y < -120 || e.y > ARENA_H + 120) continue;
      } else if (e.kind === "vault") {
        e.x += e.vx * dt;
        e.spin += dt * 2.6;
        if (e.hp < e.maxHp * 0.5 && this.tick % 5 === 0 && this.particles.length < 320) {
          this.particles.push({
            x: e.x + (this.rand() - 0.5) * 32, y: e.y - 12,
            vx: 40 + this.rand() * 35, vy: -30 - this.rand() * 30,
            life: 0.32, maxLife: 0.32, r: 4.2, color: this.rand() > 0.4 ? "#64748b" : "#f97316",
          });
        }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.x < ARENA_W - 50 && e.x > 300) {
          e.fireTimer = this._cd(1.9);
          fireStageVault(this, e);
        }
        if (e.x < -120) continue;
      } else if (e.kind === "carrier") {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.age * 1.9) * 26;
        if (this.tick % 4 === 0 && this.particles.length < 320 && e.x < ARENA_W) {
          this.particles.push({ x: e.x + 36, y: e.y + 4, vx: 70, vy: (this.rand() - 0.5) * 20, life: 0.22, maxLife: 0.22, r: 3.4, color: "#fde047" });
        }
        if (e.x < -120) continue;
      } else if (e.kind === "till") {
        this._stepCompanyTill(e, dt);
      } else if (e.kind === "hand") {
        this._stepInvisibleHand(e, dt);
      } else if (e.kind === "mid_yacht") {
        this._stepMidYacht(e, dt);
      } else if (e.kind === "mid_crypto") {
        this._stepMidCrypto(e, dt);
      } else if (e.kind === "mid_sphinx") {
        this._stepMidSphinx(e, dt);
      } else if (e.kind === "mid_seraph") {
        this._stepMidSeraph(e, dt);
      } else if (e.kind === "mid_voucher" || e.kind === "mid_rev_1") {
        this._stepMidVoucher(e, dt);
      } else if (e.kind === "mid_franchise" || e.kind === "mid_rev_2") {
        this._stepMidFranchise(e, dt);
      } else if (e.kind === "baron") {
        this._stepMonopolyBaron(e, dt);
      } else if (e.kind === "hydra") {
        this._stepAlgorithmicHydra(e, dt);
      } else if (e.kind === "leviathan") {
        this._stepReserveLeviathan(e, dt);
      } else if (e.kind === "reformist" || e.kind === "rev_boss") {
        this._stepGrandReformist(e, dt);
      }

      const p = this.player;
      const inSwordDash = e.hasGreedSword && (e.swordState === "dash_out" || e.swordState === "dash_hold" || e.swordState === "dash_back");
      if (inSwordDash) {
        // Dedicated Greed Sword sweep collision: Iron Curtain parries cleanly with +2,500 bonus & counter-damage!
        const inSlashBox = Math.abs(p.y - e.y) <= 78 && p.x >= e.x - 165 && p.x <= e.x + 85;
        if (inSlashBox) {
          if (p.shieldActive) {
            if (!e.swordParried) {
              e.swordParried = true;
              e.hp = Math.max(1, e.hp - Math.round(e.maxHp * 0.06));
              e.hitFlash = 0.25;
              registerParry(this, p.x + 26, p.y, { label: "GREED PARRIED!", points: 2500, color: "#4ade80" });
            }
          } else if (p.invuln <= 0 && !this.godMode) {
            this._damagePlayer();
          }
        }
      } else if (e.kind === "hand" && (e.grabState === "lunge" || e.grabState === "clench")) {
        // Dedicated Invisible Hand Market Grab collision: Iron Curtain parries cleanly with +1,500 bonus!
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const rr = e.r * 0.88 + PLAYER_HITBOX_R;
        if (dx * dx + dy * dy <= rr * rr) {
          if (p.shieldActive) {
            if (!e.grabParried) {
              e.grabParried = true;
              e.grabState = "retract";
              e.grabTimer = 0;
              e.grabStartX = e.x;
              e.grabStartY = e.y;
              e.hp = Math.max(1, e.hp - Math.round(e.maxHp * 0.08));
              e.hitFlash = 0.25;
              registerParry(this, p.x + 28, p.y, { label: "GRAB PARRIED!", points: 1500 });
            }
          } else if (p.invuln <= 0 && !this.godMode) {
            this._damagePlayer();
          }
        }
      } else if (p.invuln <= 0 && !this.godMode) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const rr = e.r * 0.78 + PLAYER_HITBOX_R;
        if (dx * dx + dy * dy <= rr * rr) {
          if (p.shieldActive) {
            if (!(p.shieldPaid > 0)) p.energy = Math.max(0, p.energy - 5.0 * dt);
            this.spawnParticles(p.x + 28, p.y, "#38f2ff", 3, 170);
          } else {
            this._damagePlayer();
          }
        }
      }
      alive.push(e);
    }
    this.enemies = alive;
  }

  _stepBull(e, dt) {
    if (stepStageBull(this, e, dt)) return;
    e.animPhase += dt * 7;
    e.x += e.vx * dt;
    if (e.pattern === "sine") e.y = e.baseY + Math.sin(e.age * 2.6) * 85;
    e.y = Math.max(54, Math.min(ARENA_H - 54, e.y));
    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && e.x < ARENA_W - 40 && e.x > 280) {
      e.fireTimer = this._cd(1.95);
      emitAimedFan(this, {
        x: e.x - 22, y: e.y,
        targetX: this.player.x, targetY: this.player.y,
        count: 3, spreadDeg: 38, speed: this._spd(230), radius: 6, color: "magenta", shape: "needle",
      });
    }
  }

  _stepShark(e, dt) {
    if (e.state === "dive") {
      const dy = (e.hoverY - e.y) * Math.min(1, 5.2 * dt);
      e.y += dy;
      e.x -= 85 * dt;
      e.tilt = Math.max(-0.42, Math.min(0.42, dy * 0.08));
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = "aim";
        e.stateTimer = 0.52;
        e.glint = 0.52;
      }
    } else if (e.state === "aim") {
      e.tilt = (e.tilt || 0) * 0.85;
      e.glint = Math.max(0, e.glint - dt);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        fireStageShark(this, e);
        e.state = "exit";
      }
    } else {
      e.x -= 285 * dt;
      const vy = e.fromTop ? -145 : 145;
      e.y += vy * dt;
      e.tilt = e.fromTop ? 0.34 : -0.34;
    }
  }

  _stepCompanyTill(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.8 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 1.25) * 160;
    e.y += (e.targetY - e.y) * Math.min(1, 3.0 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.hitStop = 0.045;
      this._convertBulletsToStars(9999);
      this.showBanner(`${e.label} — OVERCHARGE!`, "999% Receipt Barrage!", 1.8, "#fbbf24");
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fde047", 24, 240);
    }
    if (e.x > ARENA_W - 140) return;

    e.fireTimer -= dt;
    if (e.fireTimer <= 0) {
      e.volleyIndex++;
      e.fireTimer = this._cd(e.phase === 1 ? 1.3 : 1.15);
      const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.7) * 0.55;
      emitGappedRing(this, {
        x: e.x - 36, y: e.y + 16,
        count: e.mk2 ? 13 : 11,
        speed: this._spd(205),
        radius: 7,
        color: "gold",
        shape: "coin",
        gapAngleRad: gapAngle,
        gapWidthDeg: 64,
      });
    }
    e.secondaryTimer -= dt;
    if (e.secondaryTimer <= 0) {
      e.secondaryTimer = this._cd(e.phase === 1 ? 2.2 : 1.75);
      emitAimedFan(this, {
        x: e.x - 14, y: e.y - 36,
        targetX: this.player.x, targetY: this.player.y,
        count: 3, spreadDeg: 40, speed: this._spd(225), radius: 6.5, color: "cyan", shape: "diamond",
      });
    }
  }

  _stepInvisibleHand(e, dt) {
    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.hitStop = 0.05;
      this._convertBulletsToStars(9999);
      this.showBanner("MID-BOSS PHASE 2", "DEREGULATED SWEEP!", 1.8, "#fbbf24");
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#facc15", 24, 240);
      e.grabState = "idle";
      e.grabCooldown = Math.min(e.grabCooldown, 2.8);
      e.grabTrail = [];
    }

    e.animTimer += dt * (e.grabState === "lunge" ? 14.0 : e.phase === 2 ? 7.5 : 5.5);
    e.animFrame = Math.floor(e.animTimer) % 8;

    // Telegraphed MARKET GRAB LUNGE state machine (lunges toward player, clenches, then smoothly retracts!)
    if (e.grabState && e.grabState !== "idle") {
      e.grabTimer += dt;
      if (e.grabState === "windup") {
        e.x += (e.targetX + 34 - e.x) * Math.min(1, 5.0 * dt);
        e.y += (e.grabStartY - e.y) * Math.min(1, 4.0 * dt);
        if (e.grabTimer >= 0.95) {
          e.grabState = "lunge";
          e.grabTimer = 0;
          e.grabStartX = e.x;
          e.grabStartY = e.y;
          e.grabTrail = [];
          this.screenShake = Math.max(this.screenShake, 7);
          this.spawnParticles(e.x, e.y, "#fde047", 14, 210);
        }
      } else if (e.grabState === "lunge") {
        const dur = e.phase === 2 ? 0.42 : 0.48;
        const k = Math.min(1, e.grabTimer / dur);
        const ease = 1 - Math.pow(1 - k, 2.4);
        e.x = e.grabStartX + (e.grabGoalX - e.grabStartX) * ease;
        e.y = e.grabStartY + (e.grabGoalY - e.grabStartY) * ease;
        if (this.tick % 2 === 0) {
          e.grabTrail.push({ x: e.x, y: e.y });
          if (e.grabTrail.length > 6) e.grabTrail.shift();
        }
        if (k >= 1) {
          e.grabState = "clench";
          e.grabTimer = 0;
          this.screenShake = Math.max(this.screenShake, 10);
          this.spawnParticles(e.x - 16, e.y, "#facc15", 20, 230);
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + 0.35;
            this.spawnEnemyBullet({
              x: e.x - 14, y: e.y,
              vx: Math.cos(ang) * this._spd(185),
              vy: Math.sin(ang) * this._spd(185),
              r: 7, color: "gold", shape: "coin",
            });
          }
        }
      } else if (e.grabState === "clench") {
        if (e.grabTimer >= 0.22) {
          e.grabState = "retract";
          e.grabTimer = 0;
          e.grabStartX = e.x;
          e.grabStartY = e.y;
        }
      } else if (e.grabState === "retract") {
        const k = Math.min(1, e.grabTimer / 0.72);
        const ease = k * k * (3 - 2 * k);
        const homeY = ARENA_H * 0.5 + Math.sin(e.age * 1.15) * 165;
        e.x = e.grabStartX + (e.targetX - e.grabStartX) * ease;
        e.y = e.grabStartY + (homeY - e.grabStartY) * ease;
        if (e.grabTrail.length && this.tick % 2 === 0) e.grabTrail.shift();
        if (k >= 1) {
          e.grabState = "idle";
          e.grabCooldown = e.phase === 2 ? 5.2 : 6.6;
          e.grabTimer = 0;
          e.grabTrail = [];
          e.fireTimer = Math.max(e.fireTimer, 0.55);
        }
      }
      return;
    }

    e.x += (e.targetX - e.x) * Math.min(1, 3.0 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 1.15) * 165;
    e.y += (e.targetY - e.y) * Math.min(1, 3.2 * dt);

    if (e.x > ARENA_W - 140) return;

    e.grabCooldown = (e.grabCooldown ?? 5.5) - dt;
    if (e.grabCooldown <= 0) {
      e.grabState = "windup";
      e.grabTimer = 0;
      e.grabParried = false;
      e.grabStartX = e.x;
      e.grabStartY = e.y;
      e.grabGoalX = Math.max(125, Math.min(ARENA_W - 380, this.player.x + 18));
      e.grabGoalY = Math.max(92, Math.min(ARENA_H - 92, this.player.y));
      e.grabTrail = [];
      this.emitEvent("warning");
      this.addPopup(e.x - 40, e.y - 68, "MARKET GRAB!", "#fde047", 1.25);
      return;
    }

    e.fireTimer -= dt;
    if (e.fireTimer <= 0) {
      e.volleyIndex++;
      e.fireTimer = this._cd(e.phase === 1 ? 1.18 : 1.08);
      const sway = Math.sin(e.volleyIndex * 0.75) * 0.22;
      emitFiveFingerSpread(this, {
        x: e.x, y: e.y,
        speed: this._spd(e.phase === 1 ? 215 : 235),
        radius: 7.5, color: "gold", aimOffsetRad: sway,
      });
    }

    if (e.phase === 2) {
      e.curtainTimer -= dt;
      if (e.curtainTimer <= 0) {
        e.curtainTimer = this._cd(2.4);
        const safeLaneY = 160 + ((Math.sin(e.age * 0.9) + 1) * 0.5) * (ARENA_H - 320);
        emitGappedCurtain(this, {
          x: e.x - 40, speed: this._spd(210), radius: 7, color: "lime", shape: "orb",
          safeLaneY, safeGapHeight: 158, stepY: 46,
        });
      }
    }
  }

  /** Stage 2 Mid-Boss 1: SHELL-CO MEGA-YACHT */
  _stepMidYacht(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.7 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 1.1) * 160;
    e.y += (e.targetY - e.y) * Math.min(1, 2.9 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.hitStop = 0.05;
      this._convertBulletsToStars(9999);
      this.showBanner("SHELL-CO YACHT — PHASE 2", "TAX HAVEN BROADSIDE!", 1.9, "#38f2ff");
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#38f2ff", 28, 250);
    }
    if (e.x > ARENA_W - 145) return;

    e.fireTimer -= dt;
    if (e.fireTimer <= 0) {
      e.volleyIndex++;
      e.fireTimer = this._cd(e.phase === 1 ? 1.28 : 1.38);
      const gapAngle = Math.PI + Math.cos(e.volleyIndex * 0.72) * 0.58;
      emitGappedRing(this, {
        x: e.x - 56, y: e.y + 8,
        count: 12, speed: this._spd(205), radius: 6.5, color: "cyan", shape: "orb",
        gapAngleRad: gapAngle, gapWidthDeg: 66,
      });
    }

    e.secondaryTimer -= dt;
    if (e.secondaryTimer <= 0) {
      e.secondaryTimer = this._cd(e.phase === 1 ? 1.95 : 1.75);
      // Twin golden rotary deck cannon bursts!
      for (const oy of [-34, 18]) {
        emitAimedFan(this, {
          x: e.x - 24, y: e.y + oy,
          targetX: this.player.x, targetY: this.player.y,
          count: 2, spreadDeg: 32, speed: this._spd(230), radius: 6, color: "gold", shape: "coin",
        });
      }
    }

    if (e.phase === 2) {
      e.curtainTimer -= dt;
      if (e.curtainTimer <= 0) {
        e.curtainTimer = this._cd(2.55);
        const safeLaneY = 160 + ((Math.sin(e.age * 0.85) + 1) * 0.5) * (ARENA_H - 320);
        emitGappedCurtain(this, {
          x: e.x - 50, speed: this._spd(215), radius: 6.5, color: "lime", shape: "diamond",
          safeLaneY, safeGapHeight: 162, stepY: 48,
        });
      }
    }
  }

  /** Stage 2 Mid-Boss 2: CRYPTO-MINING MONOLITH */
  _stepMidCrypto(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.5 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 0.88) * 145;
    e.y += (e.targetY - e.y) * Math.min(1, 2.6 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.hitStop = 0.055;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("CRYPTO MONOLITH — PHASE 2", "51% HASH-RATE SURGE!", 1.9, "#34d399");
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#34d399", 30, 260);
    }
    if (e.x > ARENA_W - 145) return;

    if (e.phase === 1) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.56);
        const top = e.volleyIndex % 2 === 0;
        emitSpiralVolley(this, {
          x: e.x - 42, y: e.y + (top ? -38 : 38),
          arms: 4, baseAngle: (top ? 1 : -1) * e.volleyIndex * 0.34,
          speed: this._spd(195), radius: 6.5,
          color: top ? "cyan" : "lime", shape: "diamond", leftHemisphereOnly: true,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.9);
        emitAimedFan(this, {
          x: e.x - 16, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 3, spreadDeg: 42, speed: this._spd(225), radius: 6.5, color: "gold", shape: "coin",
        });
      }
    } else {
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 4.6;
        const ly = Math.max(145, Math.min(ARENA_H - 145, this.player.y));
        this.lasers.push({
          ownerId: e.id, x: e.x - 62, y: ly, height: 68,
          state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 1.0, color: "#34d399",
        });
        this.emitEvent("laser_charge");
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.22);
        const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.78) * 0.6;
        emitGappedRing(this, {
          x: e.x - 44, y: e.y,
          count: 13, speed: this._spd(210), radius: 6.5, color: "cyan", shape: "diamond",
          gapAngleRad: gapAngle, gapWidthDeg: 66,
        });
      }
    }
  }

  /** Stage 3 Mid-Boss 1: CREDIT-RATING SPHINX */
  _stepMidSphinx(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.6 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 0.95) * 155;
    e.y += (e.targetY - e.y) * Math.min(1, 2.7 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.hitStop = 0.055;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("CREDIT SPHINX — PHASE 2", "AAA DOWNGRADE JUDGMENT!", 1.9, "#facc15");
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#facc15", 32, 270);
    }
    if (e.x > ARENA_W - 150) return;

    if (e.phase === 1) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.22);
        const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.68) * 0.58;
        emitGappedRing(this, {
          x: e.x - 48, y: e.y - 28,
          count: 13, speed: this._spd(208), radius: 6.5, color: "gold", shape: "coin",
          gapAngleRad: gapAngle, gapWidthDeg: 66,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.85);
        // Twin pyramid shoulder cannons
        for (const oy of [-66, -34]) {
          emitAimedFan(this, {
            x: e.x - 36, y: e.y + oy,
            targetX: this.player.x, targetY: this.player.y,
            count: 2, spreadDeg: 34, speed: this._spd(235), radius: 6, color: "lime", shape: "needle",
          });
        }
      }
    } else {
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 4.6;
        e.volleyIndex++;
        const ly = e.volleyIndex % 2 === 0 ? 165 : ARENA_H - 165;
        this.lasers.push({
          ownerId: e.id, x: e.x - 58, y: ly, height: 66,
          state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 1.0, color: "#facc15",
        });
        this.emitEvent("laser_charge");
      }
      e.curtainTimer -= dt;
      if (e.curtainTimer <= 0) {
        e.curtainTimer = this._cd(2.35);
        const safeLaneY = 165 + ((Math.cos(e.age * 0.9) + 1) * 0.5) * (ARENA_H - 330);
        emitGappedCurtain(this, {
          x: e.x - 48, speed: this._spd(215), radius: 6.5, color: "lime", shape: "diamond",
          safeLaneY, safeGapHeight: 162, stepY: 48,
        });
      }
    }
  }

  /** Stage 3 Mid-Boss 2: BULLION SERAPH-GUARD */
  _stepMidSeraph(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.8 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 1.2) * 165;
    e.y += (e.targetY - e.y) * Math.min(1, 3.0 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      this.hitStop = 0.055;
      this._convertBulletsToStars(9999);
      this.showBanner("SERAPH-GUARD — PHASE 2", "GOLD-STANDARD SINGULARITY!", 1.9, "#f59e0b");
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fde047", 34, 280);
    }
    if (e.x > ARENA_W - 150) return;

    if (e.phase === 1) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.18);
        const sway = Math.sin(e.volleyIndex * 0.8) * 0.24;
        emitFiveFingerSpread(this, {
          x: e.x - 46, y: e.y,
          speed: this._spd(225), radius: 7, color: "gold", aimOffsetRad: sway,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.75);
        for (const fy of [-72, 72]) {
          emitAimedFan(this, {
            x: e.x - 12, y: e.y + fy,
            targetX: this.player.x, targetY: this.player.y,
            count: 2, spreadDeg: 30, speed: this._spd(238), radius: 6, color: "magenta", shape: "needle",
          });
        }
      }
    } else {
      e.curtainTimer -= dt;
      if (e.curtainTimer <= 0) {
        e.curtainTimer = this._cd(2.25);
        e.volleyIndex++;
        const safeLaneY = 160 + ((Math.sin(e.volleyIndex * 0.88) + 1) * 0.5) * (ARENA_H - 320);
        emitGappedCurtain(this, {
          x: e.x - 52, speed: this._spd(222), radius: 6.5,
          color: e.volleyIndex % 2 === 0 ? "magenta" : "gold", shape: "orb",
          safeLaneY, safeGapHeight: 160, stepY: 48,
        });
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = this._cd(0.62);
        emitSpiralVolley(this, {
          x: e.x - 24, y: e.y, arms: 4, baseAngle: e.age * 1.4,
          speed: this._spd(195), radius: 6, color: "gold", shape: "coin", leftHemisphereOnly: true,
        });
      }
    }
  }

  _stepMonopolyBaron(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.4 * dt);
    const swayAmp = e.phase === 2 ? 120 : 155;
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 0.85) * swayAmp;
    e.y += (e.targetY - e.y) * Math.min(1, 2.5 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * (e.maxPhases === 2 ? 0.5 : 0.66)) {
      e.phase = 2;
      this.hitStop = 0.055;
      this.screenShake = 14;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner(`${e.label} — PHASE 2`, "Watch the Monocle Laser telegraph!", 2.2, "#34d399");
      if (e.isBoss) this.triggerRadio("s1_baron_p2", 3.8);
      this.addPopup(e.x, e.y - 60, "PHASE BREAK!", "#34d399", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#34d399", 36, 280);
    } else if (e.maxPhases >= 3 && e.phase === 2 && e.hp <= e.maxHp * 0.33) {
      e.phase = 3;
      this.hitStop = 0.06;
      this.screenShake = 16;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("FINAL PHASE — TOO BIG TO FAIL", "Thread the Bailout Curtains!", 2.2, "#ef4444");
      if (e.isBoss) this.triggerRadio("s1_baron_p3", 3.8);
      this.addPopup(e.x, e.y - 60, "FINAL PHASE!", "#ef4444", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fbbf24", 44, 300);
    }

    e.animTimer += dt * 5.0;
    const hasLaser = this.lasers.length > 0;
    if (hasLaser) e.animFrame = this.lasers[0].state === "telegraph" ? 4 + (Math.floor(e.animTimer) % 2) : 6;
    else if (e.phase === 1) e.animFrame = Math.floor(e.animTimer) % 4;
    else e.animFrame = Math.floor(e.animTimer) % 8;

    if (e.x > ARENA_W - 160) return;

    if (e.phase === 1) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.02);
        const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.68) * 0.54;
        emitGappedRing(this, {
          x: e.x - 42, y: e.y - 12,
          count: 14, speed: this._spd(215), radius: 7, color: "lime",
          gapAngleRad: gapAngle, gapWidthDeg: 66,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.48);
        for (const oy of [-78, 52]) {
          emitAimedFan(this, {
            x: e.x - 14, y: e.y + oy,
            targetX: this.player.x, targetY: this.player.y,
            count: 3, spreadDeg: 40, speed: this._spd(240), radius: 7, color: oy < 0 ? "magenta" : "gold", shape: oy < 0 ? "needle" : "coin",
          });
        }
      }
    }

    if (e.phase === 2) {
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 3.7;
        const ly = Math.max(135, Math.min(ARENA_H - 135, this.player.y));
        this.lasers.push({
          ownerId: e.id, x: e.x - 54, y: ly, height: 74,
          state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 1.05, color: "#34d399",
        });
        this.emitEvent("laser_charge");
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.38);
        emitSpiralVolley(this, {
          x: e.x - 12, y: e.y + 24, arms: 5, baseAngle: e.volleyIndex * 0.34,
          speed: this._spd(198), radius: 6.5, color: "gold", shape: "coin", leftHemisphereOnly: true,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.85);
        emitAimedFan(this, {
          x: e.x - 24, y: e.y - 60,
          targetX: this.player.x, targetY: this.player.y,
          count: 3, spreadDeg: 42, speed: this._spd(230), radius: 6.5, color: "magenta", shape: "needle",
        });
      }
    }

    if (e.phase === 3) {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.75);
        const safeLaneY = 155 + ((Math.sin(e.volleyIndex * 0.85) + 1) * 0.5) * (ARENA_H - 310);
        emitGappedCurtain(this, {
          x: e.x - 45, speed: this._spd(228), radius: 7, color: "lime",
          safeLaneY, safeGapHeight: 162, stepY: 48,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.12);
        emitAimedFan(this, {
          x: e.x - 36, y: e.y + 18,
          targetX: this.player.x, targetY: this.player.y,
          count: 4, spreadDeg: 48, speed: this._spd(220), radius: 6.5, color: "gold", shape: "coin",
        });
      }
    }
  }

  /** Stage 2 Climax Boss: THE ALGORITHMIC HYDRA (3 distinct HFT phases!) */
  _stepAlgorithmicHydra(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.5 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 1.05) * 145;
    e.y += (e.targetY - e.y) * Math.min(1, 2.6 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * (e.maxPhases === 2 ? 0.5 : 0.66)) {
      e.phase = 2;
      this.hitStop = 0.055;
      this.screenShake = 15;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("HYDRA P2 — FLASH CRASH DUAL-LASERS", "Thread the center corridor between twin beams!", 2.2, "#38f2ff");
      if (e.isBoss) this.triggerRadio("s2_hydra_p2", 3.8);
      this.addPopup(e.x, e.y - 60, "PHASE BREAK!", "#38f2ff", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#38f2ff", 38, 290);
    } else if (e.maxPhases >= 3 && e.phase === 2 && e.hp <= e.maxHp * 0.33) {
      e.phase = 3;
      this.hitStop = 0.06;
      this.screenShake = 18;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("HYDRA FINAL — MARGIN CALL SINGULARITY", "Dodge the Quantum Diamond Curtains!", 2.2, "#ef4444");
      if (e.isBoss) this.triggerRadio("s2_hydra_p3", 3.8);
      this.addPopup(e.x, e.y - 60, "OVERCLOCK!", "#ef4444", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#34d399", 46, 310);
    }

    e.animTimer += dt * 6.0;
    e.animFrame = Math.floor(e.animTimer) % 8;
    if (e.x > ARENA_W - 165) return;

    if (e.phase === 1) {
      // P1: High-Frequency Arbitrage (faster alternating emerald & cyan gapped rings + dual serpent spreads)
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.95);
        const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.82) * 0.62;
        const headY = e.y + (e.volleyIndex % 2 === 0 ? -52 : 52);
        emitGappedRing(this, {
          x: e.x - 45, y: headY,
          count: 15, speed: this._spd(220), radius: 6.5,
          color: e.volleyIndex % 2 === 0 ? "cyan" : "lime",
          shape: "diamond",
          gapAngleRad: gapAngle, gapWidthDeg: 68,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.42);
        for (const hy of [-62, 62]) {
          emitAimedFan(this, {
            x: e.x - 50, y: e.y + hy,
            targetX: this.player.x, targetY: this.player.y,
            count: 3, spreadDeg: 42, speed: this._spd(245), radius: 6.5, color: "magenta", shape: "needle",
          });
        }
      }
    } else if (e.phase === 2) {
      // P2: Flash Crash Twin Beams (paired beams ALWAYS leaving a huge >=220px safe lane + richer spirals + fans!)
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 3.7;
        e.volleyIndex++;
        const alt = e.volleyIndex % 2 === 0;
        const ys = alt ? [145, ARENA_H - 145] : [255, ARENA_H - 125];
        for (const ly of ys) {
          this.lasers.push({
            ownerId: e.id, x: e.x - 56, y: ly, height: 64,
            state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 1.0, color: "#38f2ff",
          });
        }
        this.emitEvent("laser_charge");
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.44);
        emitSpiralVolley(this, {
          x: e.x - 30, y: e.y, arms: 5, baseAngle: -e.volleyIndex * 0.36,
          speed: this._spd(200), radius: 6.5, color: "cyan", shape: "diamond", leftHemisphereOnly: true,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.75);
        emitAimedFan(this, {
          x: e.x - 42, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 3, spreadDeg: 44, speed: this._spd(230), radius: 6, color: "gold", shape: "coin",
        });
      }
    } else {
      // P3: Margin Call Singularity
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.72);
        const safeLaneY = 155 + ((Math.cos(e.volleyIndex * 0.92) + 1) * 0.5) * (ARENA_H - 310);
        emitGappedCurtain(this, {
          x: e.x - 48, speed: this._spd(230), radius: 6.5, color: "cyan", shape: "diamond",
          safeLaneY, safeGapHeight: 164, stepY: 48,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.08);
        emitAimedFan(this, {
          x: e.x - 40, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 5, spreadDeg: 54, speed: this._spd(222), radius: 6.5, color: "gold", shape: "coin",
        });
      }
    }
  }

  /** Signature Final-Boss Attack: Emerald "GREED" Sword high-speed dash to the left edge and back (teaches Iron Curtain!) */
  _stepGreedSwordDash(e, dt) {
    if (!e.hasGreedSword) return false;
    if (e.swordTrail?.length) {
      e.swordTrail = e.swordTrail
        .map((tr) => ({ ...tr, life: tr.life - dt }))
        .filter((tr) => tr.life > 0);
    }
    if (e.swordState === "idle") {
      if (e.x <= ARENA_W - 175 && this.lasers.length === 0) {
        e.swordCooldown -= dt;
        if (e.swordCooldown <= 0) {
          e.swordState = "telegraph";
          e.swordTimer = 1.45;
          e.swordY = Math.max(122, Math.min(ARENA_H - 122, this.player.y));
          e.swordHomeX = e.targetX;
          e.swordParried = false;
          this.emitEvent("warning");
          this.showBanner("⚠ GREED BLADE CHARGE!", "HOLD IRON CURTAIN (SHIELD) OR CLEAR THE EMERALD LANE!", 1.9, "#4ade80");
          this.addPopup(e.x - 60, e.y - 75, "GREED BLADE CHARGING!", "#4ade80", 1.35);
        }
      }
      return false;
    }

    e.animTimer += dt * 8.0;
    e.animFrame = Math.floor(e.animTimer) % 8;
    e.swordTimer -= dt;

    if (e.swordState === "telegraph") {
      const pullX = e.swordHomeX + 42;
      e.x += (pullX - e.x) * Math.min(1, 5.5 * dt);
      e.y += (e.swordY - e.y) * Math.min(1, 7.0 * dt);
      if (this.tick % 2 === 0 && this.particles.length < 360) {
        this.spawnParticles(e.x - 95, e.y + 12, "#4ade80", 3, 180);
      }
      if (e.swordTimer <= 0) {
        e.swordState = "dash_out";
        e.swordTimer = 0.44;
        e.swordStartX = e.x;
        this.screenShake = Math.max(this.screenShake, 15);
        this.emitEvent("laser_fire");
        this.addPopup(e.x - 70, e.y - 68, "GREED SLASH!", "#4ade80", 1.15);
      }
      return true;
    }

    if (e.swordState === "dash_out") {
      const p = 1 - Math.max(0, e.swordTimer / 0.44);
      const ease = 1 - Math.pow(1 - p, 2.2);
      e.x = (e.swordStartX || e.swordHomeX) + (96 - (e.swordStartX || e.swordHomeX)) * ease;
      e.y = e.swordY;
      e.swordTrail.push({ x: e.x, y: e.y, life: 0.26, maxLife: 0.26 });
      if (this.particles.length < 380) {
        this.spawnParticles(e.x - 110, e.y + (this.rand() - 0.5) * 44, "#22c55e", 4, 240);
      }
      if (e.swordTimer <= 0) {
        e.x = 96;
        e.swordState = "dash_hold";
        e.swordTimer = 0.14;
        this.screenShake = Math.max(this.screenShake, 12);
        this.spawnParticles(e.x - 65, e.y, "#4ade80", 18, 280);
      }
      return true;
    }

    if (e.swordState === "dash_hold") {
      e.x = 96;
      e.y = e.swordY;
      if (e.swordTimer <= 0) {
        e.swordState = "dash_back";
        e.swordTimer = 0.54;
        e.swordParried = false;
      }
      return true;
    }

    if (e.swordState === "dash_back") {
      const p = 1 - Math.max(0, e.swordTimer / 0.54);
      const ease = p * p * (3 - 2 * p);
      e.x = 96 + (e.swordHomeX - 96) * ease;
      e.y = e.swordY;
      e.swordTrail.push({ x: e.x, y: e.y, life: 0.22, maxLife: 0.22 });
      if (this.tick % 2 === 0 && this.particles.length < 380) {
        this.spawnParticles(e.x - 90, e.y, "#4ade80", 3, 190);
      }
      if (e.swordTimer <= 0) {
        e.x = e.swordHomeX;
        e.swordState = "idle";
        e.swordCooldown = e.phase >= 3 ? 6.8 : 8.5;
      }
      return true;
    }
    return false;
  }

  /** Stage 3 Grand Final Boss: THE CENTRAL RESERVE LEVIATHAN (4 Epic Phases + GREED Sword Dash!) */
  _stepReserveLeviathan(e, dt) {
    if (this._stepGreedSwordDash(e, dt)) return;
    e.x += (e.targetX - e.x) * Math.min(1, 2.2 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 0.9) * 140;
    e.y += (e.targetY - e.y) * Math.min(1, 2.3 * dt);

    if (e.phase === 1 && e.hp <= e.maxHp * 0.75) {
      e.phase = 2;
      this.hitStop = 0.06;
      this.screenShake = 16;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("LEVIATHAN P2 — ALL-SEEING PYRAMID", "Dodge the Twin Solar Judgment Beams!", 2.3, "#facc15");
      this.triggerRadio("s3_levi_p2", 3.8);
      this.addPopup(e.x, e.y - 70, "PHASE 2!", "#facc15", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#facc15", 42, 300);
    } else if (e.phase === 2 && e.hp <= e.maxHp * 0.50) {
      e.phase = 3;
      this.hitStop = 0.065;
      this.screenShake = 18;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("LEVIATHAN P3 — QUANTITATIVE EASING", "Navigate the Bullion Tempest!", 2.3, "#fb923c");
      this.triggerRadio("s3_levi_p3", 3.8);
      this.addPopup(e.x, e.y - 70, "PHASE 3!", "#fb923c", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fb923c", 48, 320);
    } else if (e.phase === 3 && e.hp <= e.maxHp * 0.25) {
      e.phase = 4;
      this.hitStop = 0.075;
      this.screenShake = 22;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner("FINAL STAND — COLLAPSE OF THE GOLDEN ORDER", "Give everything you've got!", 2.5, "#ef4444");
      this.triggerRadio("s3_levi_p4", 4.0);
      this.addPopup(e.x, e.y - 70, "FINAL STAND!", "#ef4444", 1.2);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fde047", 60, 340);
    }

    e.animTimer += dt * 5.6;
    e.animFrame = Math.floor(e.animTimer) % 8;
    if (e.x > ARENA_W - 175) return;

    if (e.phase === 1) {
      // P1: Sovereign Bullion Mandala (faster rings + heavier twin wing salvos)
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.96);
        const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.72) * 0.65;
        emitGappedRing(this, {
          x: e.x - 42, y: e.y,
          count: 16, speed: this._spd(215), radius: 7, color: "gold", shape: "coin",
          gapAngleRad: gapAngle, gapWidthDeg: 68,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.42);
        for (const wy of [-95, 95]) {
          emitAimedFan(this, {
            x: e.x - 16, y: e.y + wy,
            targetX: this.player.x, targetY: this.player.y,
            count: 3, spreadDeg: 34, speed: this._spd(238), radius: 6, color: "magenta", shape: "needle",
          });
        }
      }
    } else if (e.phase === 2) {
      // P2: All-Seeing Pyramid Twin Solar Judgment Beams + 5-arm spirals + aimed darts!
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 3.6;
        e.volleyIndex++;
        const ys = e.volleyIndex % 2 === 0 ? [150, ARENA_H - 150] : [ARENA_H * 0.5];
        for (const ly of ys) {
          this.lasers.push({
            ownerId: e.id, x: e.x - 60, y: ly, height: ys.length === 1 ? 86 : 64,
            state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 1.05, color: "#facc15",
          });
        }
        this.emitEvent("laser_charge");
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.45);
        emitSpiralVolley(this, {
          x: e.x - 32, y: e.y, arms: 5, baseAngle: e.volleyIndex * 0.35,
          speed: this._spd(200), radius: 6.5, color: "gold", shape: "coin", leftHemisphereOnly: true,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.65);
        emitAimedFan(this, {
          x: e.x - 42, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 3, spreadDeg: 40, speed: this._spd(235), radius: 6, color: "cyan", shape: "diamond",
        });
      }
    } else if (e.phase === 3) {
      // P3: Quantitative Easing Tempest (faster sweeping gapped curtains + 5-way cyan fans)
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.68);
        const safeLaneY = 155 + ((Math.sin(e.volleyIndex * 0.9) + 1) * 0.5) * (ARENA_H - 310);
        emitGappedCurtain(this, {
          x: e.x - 50, speed: this._spd(226), radius: 7, color: "gold", shape: "coin",
          safeLaneY, safeGapHeight: 164, stepY: 48,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.08);
        emitAimedFan(this, {
          x: e.x - 42, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 5, spreadDeg: 56, speed: this._spd(220), radius: 6, color: "cyan", shape: "diamond",
        });
      }
    } else {
      // P4: FINAL STAND — rhythmic swaying golden corridors + crimson-gold crown bursts + aimed needles!
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.65);
        const safeLaneY = 150 + ((Math.sin(e.volleyIndex * 0.78) + 1) * 0.5) * (ARENA_H - 300);
        emitGappedCurtain(this, {
          x: e.x - 52, speed: this._spd(232), radius: 7, color: "magenta", shape: "orb",
          safeLaneY, safeGapHeight: 164, stepY: 48,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.18);
        const gapAngle = Math.PI + Math.cos(e.age * 1.1) * 0.55;
        emitGappedRing(this, {
          x: e.x - 40, y: e.y,
          count: 14, speed: this._spd(210), radius: 6.5, color: "gold", shape: "coin",
          gapAngleRad: gapAngle, gapWidthDeg: 70,
        });
      }
    }
  }

  /** Stage 4 Mid-Boss 1: THE PRIVATIZATION VOUCHER SHREDDER */
  _stepMidVoucher(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.5 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 1.15) * 145;
    e.y += (e.targetY - e.y) * Math.min(1, 2.8 * dt);
    if (e.phase === 1 && e.hp <= e.maxHp * 0.50) {
      e.phase = 2;
      this.hitStop = 0.05;
      this.screenShake = 13;
      this._convertBulletsToStars(9999);
      this.addPopup(e.x, e.y - 60, "VOUCHER OVERDRIVE!", "#fb7185", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fb7185", 34, 270);
    }
    if (e.x > ARENA_W - 170) return;

    e.fireTimer -= dt;
    if (e.fireTimer <= 0) {
      e.volleyIndex++;
      e.fireTimer = this._cd(e.phase === 1 ? 1.12 : 0.92);
      const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.78) * 0.62;
      emitGappedRing(this, {
        x: e.x - 36, y: e.y,
        count: e.phase === 1 ? 12 : 15, speed: this._spd(205), radius: 6.5, color: "gold", shape: "coin",
        gapAngleRad: gapAngle, gapWidthDeg: 72,
      });
    }
    e.secondaryTimer -= dt;
    if (e.secondaryTimer <= 0) {
      e.secondaryTimer = this._cd(e.phase === 1 ? 1.48 : 1.15);
      emitAimedFan(this, {
        x: e.x - 42, y: e.y,
        targetX: this.player.x, targetY: this.player.y,
        count: e.phase === 1 ? 3 : 5, spreadDeg: 46, speed: this._spd(226), radius: 6, color: "magenta", shape: "diamond",
      });
    }
  }

  /** Stage 4 Mid-Boss 2: THE RED-ROOF FRANCHISE CRUISER */
  _stepMidFranchise(e, dt) {
    e.x += (e.targetX - e.x) * Math.min(1, 2.3 * dt);
    e.targetY = ARENA_H * 0.5 + Math.cos(e.age * 1.0) * 140;
    e.y += (e.targetY - e.y) * Math.min(1, 2.5 * dt);
    if (e.phase === 1 && e.hp <= e.maxHp * 0.50) {
      e.phase = 2;
      this.hitStop = 0.055;
      this.screenShake = 15;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.addPopup(e.x, e.y - 65, "BRICK-OVEN MAX HEAT!", "#f43f5e", 1.1);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fde047", 38, 290);
    }
    if (e.x > ARENA_W - 170) return;

    if (e.phase === 2) {
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 3.8;
        this.lasers.push({
          ownerId: e.id, x: e.x - 52, y: Math.max(120, Math.min(ARENA_H - 120, this.player.y)),
          height: 68, state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 0.95, color: "#fb7185",
        });
        this.emitEvent("laser_charge");
      }
    }

    e.curtainTimer -= dt;
    if (e.curtainTimer <= 0) {
      e.volleyIndex++;
      e.curtainTimer = this._cd(e.phase === 1 ? 1.88 : 1.68);
      const safeLaneY = 160 + ((Math.sin(e.volleyIndex * 0.85) + 1) * 0.5) * (ARENA_H - 320);
      emitGappedCurtain(this, {
        x: e.x - 48, speed: this._spd(218), radius: 6.5, color: "magenta", shape: "orb",
        safeLaneY, safeGapHeight: 168, stepY: 50,
      });
    }
    e.secondaryTimer -= dt;
    if (e.secondaryTimer <= 0) {
      e.secondaryTimer = this._cd(1.32);
      emitAimedFan(this, {
        x: e.x - 36, y: e.y,
        targetX: this.player.x, targetY: this.player.y,
        count: 4, spreadDeg: 48, speed: this._spd(222), radius: 6.5, color: "gold", shape: "coin",
      });
    }
  }

  /** Stage 4 Ultimate True Final Boss: THE GRAND REFORMIST (Perestroika Overlord — 4 Epic Phases + GREED Sword Dash!) */
  _stepGrandReformist(e, dt) {
    if (e.kind === "reformist" && this._stepGreedSwordDash(e, dt)) return;
    e.x += (e.targetX - e.x) * Math.min(1, 2.2 * dt);
    e.targetY = ARENA_H * 0.5 + Math.sin(e.age * 0.95) * 142;
    e.y += (e.targetY - e.y) * Math.min(1, 2.4 * dt);

    const isRevBoss = e.kind === "rev_boss";
    if (e.phase === 1 && e.hp <= e.maxHp * 0.75) {
      e.phase = 2;
      this.hitStop = 0.06;
      this.screenShake = 18;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner(
        isRevBoss ? "REVOLUTION ROBOT P2 — SURPLUS VALUE BEAMS" : "REFORMIST P2 — MARKET SHOCK THERAPY",
        isRevBoss ? "Dodge the Twin Crimson Dialectical Lasers!" : "Dodge the Twin Brick-Oven Plasma Beams!",
        2.4, "#fb7185"
      );
      this.triggerRadio(isRevBoss ? "s4_cb_p2" : "s4_ref_p2", 3.8);
      this.addPopup(e.x, e.y - 70, isRevBoss ? "SURPLUS VALUE!" : "SHOCK THERAPY!", "#fb7185", 1.15);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fb7185", 46, 310);
    } else if (e.phase === 2 && e.hp <= e.maxHp * 0.50) {
      e.phase = 3;
      this.hitStop = 0.065;
      this.screenShake = 20;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner(
        isRevBoss ? "REVOLUTION ROBOT P3 — PROLETARIAN MANDALA" : "REFORMIST P3 — EIGHT-SLICE FRANCHISE MANDALA",
        isRevBoss ? "Weave through the United Vanguard Barrage!" : "Weave through the Privatized Slices!",
        2.4, "#facc15"
      );
      this.triggerRadio(isRevBoss ? "s4_cb_p3" : "s4_ref_p3", 3.8);
      this.addPopup(e.x, e.y - 70, isRevBoss ? "VANGUARD MANDALA!" : "8-SLICE MANDALA!", "#facc15", 1.15);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fde047", 52, 330);
    } else if (e.phase === 3 && e.hp <= e.maxHp * 0.25) {
      e.phase = 4;
      this.hitStop = 0.08;
      this.screenShake = 24;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      this.showBanner(
        isRevBoss ? "ULTIMATE FINALE — REVOLUTIONARY OVERLOAD" : "ULTIMATE FINALE — PERESTROIKA OVERLOAD",
        isRevBoss ? "Defeat the United Revolutionaries to open Utopia Plaza!" : "Defeat the Counter-Revolution once and for all!",
        2.6, "#ef4444"
      );
      this.triggerRadio(isRevBoss ? "s4_cb_p4" : "s4_ref_p4", 4.0);
      this.addPopup(e.x, e.y - 70, isRevBoss ? "REVOLUTION OVERLOAD!" : "PERESTROIKA OVERLOAD!", "#ef4444", 1.25);
      this.emitEvent("phase");
      this.spawnParticles(e.x, e.y, "#fb7185", 64, 360);
    }

    e.animTimer += dt * 6.0;
    e.animFrame = Math.floor(e.animTimer) % 8;
    if (e.x > ARENA_W - 175) return;

    if (e.phase === 1) {
      // P1: GLASNOST OPENNESS — welcoming golden-rose gapped blooms + crisp flank darts!
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.94);
        const gapAngle = Math.PI + Math.sin(e.volleyIndex * 0.76) * 0.68;
        emitGappedRing(this, {
          x: e.x - 42, y: e.y,
          count: 16, speed: this._spd(212), radius: 7, color: "magenta", shape: "orb",
          gapAngleRad: gapAngle, gapWidthDeg: 70,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.38);
        for (const wy of [-92, 92]) {
          emitAimedFan(this, {
            x: e.x - 18, y: e.y + wy,
            targetX: this.player.x, targetY: this.player.y,
            count: 3, spreadDeg: 36, speed: this._spd(234), radius: 6, color: "gold", shape: "coin",
          });
        }
      }
    } else if (e.phase === 2) {
      // P2: MARKET SHOCK THERAPY — Twin Brick-Oven Beams + 5-arm golden spirals + cyan shards!
      e.laserTimer -= dt;
      if (e.laserTimer <= 0 && this.lasers.length === 0) {
        e.laserTimer = 3.5;
        e.volleyIndex++;
        const ys = e.volleyIndex % 2 === 0 ? [155, ARENA_H - 155] : [ARENA_H * 0.5];
        for (const ly of ys) {
          this.lasers.push({
            ownerId: e.id, x: e.x - 62, y: ly, height: ys.length === 1 ? 84 : 62,
            state: "telegraph", timer: LASER_TELEGRAPH_SEC, activeDuration: 1.0, color: "#fb7185",
          });
        }
        this.emitEvent("laser_charge");
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(0.46);
        emitSpiralVolley(this, {
          x: e.x - 34, y: e.y, arms: 5, baseAngle: e.volleyIndex * 0.36,
          speed: this._spd(198), radius: 6.5, color: "gold", shape: "coin", leftHemisphereOnly: true,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.58);
        emitAimedFan(this, {
          x: e.x - 42, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 3, spreadDeg: 42, speed: this._spd(232), radius: 6, color: "cyan", shape: "diamond",
        });
      }
    } else if (e.phase === 3) {
      // P3: EIGHT-SLICE FRANCHISE MANDALA — sweeping gapped crimson-gold curtains + aimed 5-way fans!
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.66);
        const safeLaneY = 155 + ((Math.sin(e.volleyIndex * 0.88) + 1) * 0.5) * (ARENA_H - 310);
        emitGappedCurtain(this, {
          x: e.x - 52, speed: this._spd(224), radius: 7, color: "gold", shape: "coin",
          safeLaneY, safeGapHeight: 166, stepY: 48,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.06);
        emitAimedFan(this, {
          x: e.x - 42, y: e.y,
          targetX: this.player.x, targetY: this.player.y,
          count: 5, spreadDeg: 58, speed: this._spd(218), radius: 6, color: "magenta", shape: "orb",
        });
      }
    } else {
      // P4: PERESTROIKA OVERLOAD — rhythmic swaying magenta-gold corridors + crimson crown rings!
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.volleyIndex++;
        e.fireTimer = this._cd(1.64);
        const safeLaneY = 150 + ((Math.cos(e.volleyIndex * 0.80) + 1) * 0.5) * (ARENA_H - 300);
        emitGappedCurtain(this, {
          x: e.x - 54, speed: this._spd(228), radius: 7, color: "magenta", shape: "orb",
          safeLaneY, safeGapHeight: 166, stepY: 48,
        });
      }
      e.secondaryTimer -= dt;
      if (e.secondaryTimer <= 0) {
        e.secondaryTimer = this._cd(1.16);
        const gapAngle = Math.PI + Math.sin(e.age * 1.15) * 0.58;
        emitGappedRing(this, {
          x: e.x - 40, y: e.y,
          count: 14, speed: this._spd(208), radius: 6.5, color: "gold", shape: "coin",
          gapAngleRad: gapAngle, gapWidthDeg: 72,
        });
      }
    }
  }

  _handleEnemyKilled(e) {
    this.bumpChain(e.isBoss ? 12 : e.isMidBoss ? 6 : 1);
    const mult = this.getMultiplier();
    const pts = (e.scoreVal || 250) * mult;
    this.score += pts;
    this.addPopup(e.x, e.y - 14, `+${pts.toLocaleString()}${mult > 1 ? ` x${mult}` : ""}`, e.heavy || e.isBoss ? "#fde047" : "#93c5fd", 0.78);
    this.emitEvent("explode", { big: !!(e.isBoss || e.isMidBoss || e.kind === "vault" || e.kind === "carrier") });
    this.spawnParticles(e.x, e.y, e.isBoss ? "#fbbf24" : "#f97316", e.isBoss ? 72 : 20, e.isBoss ? 360 : 205);

    if (e.ribbonId && this.ribbonAlive.has(e.ribbonId)) {
      const rem = this.ribbonAlive.get(e.ribbonId) - 1;
      if (rem <= 0) {
        this.ribbonAlive.delete(e.ribbonId);
        this.addPopup(e.x, e.y - 34, "RIBBON CLEAR!", "#38f2ff", 1.0);
        if (this.rand() < DROP_CHANCE) {
          const dropPool = ["propaganda", "power", "hammer_weapon", "propaganda", "sickle_weapon", "perk", "propaganda", "power", "perk", "intervention"];
          const kind = this.player.power < 2 ? "power" : dropPool[this.dropCycleIndex++ % dropPool.length];
          this.pickups.push({ x: e.x, y: e.y, vx: -85, vy: 0, kind, r: 20 });
        }
      } else {
        this.ribbonAlive.set(e.ribbonId, rem);
      }
    }

    if (e.kind === "carrier") {
      if (this.rand() < DROP_CHANCE) {
        const carrierPool = ["propaganda", "power", "hammer_weapon", "propaganda", "sickle_weapon", "perk", "bomb", "propaganda", "power", "perk", "intervention", "propaganda"];
        const kind = e.dropKind === "bomb" ? "bomb" : carrierPool[this.dropCycleIndex++ % carrierPool.length];
        this.pickups.push({ x: e.x, y: e.y, vx: -80, vy: 0, kind, r: 20 });
      }
    } else if (e.kind === "vault") {
      if (this.rand() < DROP_CHANCE) {
        const vaultPool = ["propaganda", "power", "perk", "propaganda", "hammer_weapon", "sickle_weapon", "propaganda", "perk", "power", "intervention"];
        const kind = vaultPool[this.dropCycleIndex++ % vaultPool.length];
        this.pickups.push({ x: e.x, y: e.y, vx: -75, vy: 0, kind, r: 20 });
      }
    }

    this.blasts.push({ x: e.x, y: e.y, age: 0, dur: e.isBoss ? 1.1 : e.isMidBoss ? 0.8 : 0.38, r: e.isBoss ? 520 : e.isMidBoss ? 300 : e.r * 2.4, color: "#fb923c", kind: "fire" });
    if (e.isBoss || e.isMidBoss) this.hazards = [];
    if (e.isMidBoss) {
      if (e.midSlot === 1) this.mid1Defeated = true;
      else this.mid2Defeated = true;
      this.hitStop = 0.065;
      this.screenShake = 16;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      let midDrops = 0;
      if (this.rand() < DROP_CHANCE) { this.pickups.push({ x: e.x, y: e.y - 36, vx: -80, vy: 0, kind: "power", r: 20 }); midDrops++; }
      if (this.rand() < DROP_CHANCE) { this.pickups.push({ x: e.x + 28, y: e.y, vx: -80, vy: 0, kind: "propaganda", r: 20 }); midDrops++; }
      else if (this.rand() < 0.20) { this.pickups.push({ x: e.x + 28, y: e.y, vx: -80, vy: 0, kind: "intervention", r: 20 }); midDrops++; }
      if (this.rand() < DROP_CHANCE) { this.pickups.push({ x: e.x, y: e.y + 36, vx: -80, vy: 0, kind: "bomb", r: 20 }); midDrops++; }
      this.showBanner(`${e.label || "MID-BOSS"} SHATTERED!`, midDrops > 0 ? "COLLECT DROPPED SUPPLIES — ADVANCE!" : "SECTOR CLEARED — PRESS FORWARD!", 2.4, "#fbbf24");
      this.triggerBark("bark_midboss", 3.6);
    }

    if (e.isBoss) {
      this.bossDefeated = true;
      this.hitStop = 0.095;
      this.screenShake = 28;
      this.score += this.enemyBullets.length * 100 + this.player.lives * 5000 + this.graze * 50;
      this._convertBulletsToStars(9999);
      this.lasers = [];
      const finalStage = this.ngPlus ? 4 : 3;
      if (this.stageIndex < finalStage) {
        this.mode = "stage_clear";
        this.showBanner(`${this.stage.code} CLEAR!`, `SCORE: ${this.score.toLocaleString()} • ADVANCING TO STAGE 0${this.stageIndex + 1}`, 99, "#34d399");
        this.emitEvent("stage_clear", { stageIndex: this.stageIndex, victoryScene: this.stage.victoryScene });
      } else if (!this.ngPlus) {
        this.mode = "campaign_clear";
        this.showBanner("CAMPAIGN CLEAR — NEW GAME+ UNLOCKED!", `FINAL SCORE: ${this.score.toLocaleString()} • SECRET CHAPTER & MYSTERY HEROES UNLOCKED!`, 99, "#facc15");
        this.emitEvent("victory");
        this.emitEvent("ngplus_unlock");
        this.emitEvent("cutscene", { sceneId: "first_ending" });
      } else {
        this.mode = "campaign_clear";
        const isCounter = this.ngPlusBranch === "counter";
        this.showBanner(
          isCounter ? "NG+ ENDING B — COUNTER-REVOLUTION!" : "NG+ TRUE ENDING — REVOLUTION TRIUMPHANT!",
          `FINAL SCORE: ${this.score.toLocaleString()}`,
          99,
          isCounter ? "#facc15" : "#fb7185"
        );
        this.emitEvent("victory");
        this.emitEvent("cutscene", { sceneId: isCounter ? "s4_counter_ending" : "outro_story" });
      }
    }
  }

  _updateEnemyBullets(dt) {
    const p = this.player;
    const alive = [];
    for (const b of this.enemyBullets) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -30 || b.x > ARENA_W + 40 || b.y < -30 || b.y > ARENA_H + 30) continue;

      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d2 = dx * dx + dy * dy;

      // Active Energy Shield (B button) deflects incoming bullets & PARRIES gleaming parryable orbs right back at bosses!
      if (p.shieldActive) {
        const shieldR = (b.parryable ? 60 : 48) + b.r;
        if (d2 <= shieldR * shieldR) {
          if (b.parryable) {
            const perfect = registerParry(this, b.x, b.y);
            parryCounter(this, b.x, b.y, perfect, b.owner);
            continue;
          }
          this.scoreStars.push({ x: b.x, y: b.y, vx: (this.rand() - 0.5) * 90, vy: (this.rand() - 0.5) * 90, age: 0 });
          this.spawnParticles(b.x, b.y, "#38f2ff", 4, 150);
          if (!(p.shieldPaid > 0)) p.energy = Math.max(0, p.energy - 0.375);
          this.emitEvent("shield_block");
          this.shieldBlocksSinceBark++;
          if (this.shieldBlocksSinceBark >= 6) {
            this.shieldBlocksSinceBark = 0;
            this.triggerBark("bark_shield", 3.4);
          }
          continue;
        }
      }

      const grazeR = PLAYER_GRAZE_R + b.r;
      if (!b.grazed && d2 <= grazeR * grazeR) {
        b.grazed = true;
        this.graze++;
        this.bumpChain(1);
        this.score += 100 * this.getMultiplier();
        this.emitEvent("graze", { chain: this.chain });
        this.spawnParticles(p.x, p.y, "#38f2ff", 3, 120);
      }

      // Honest cockpit/fuselage hit detection (matches visual body + glowing core ring!)
      const hitR = PLAYER_HITBOX_R + b.r * 0.92;
      if (d2 <= hitR * hitR) {
        if (p.invuln <= 0 && !this.godMode) {
          this._damagePlayer();
          continue;
        }
      }
      alive.push(b);
    }
    this.enemyBullets = alive;
  }

  _updateLasers(dt) {
    const p = this.player;
    // Beams leave from their boss: the beam start follows the boss, and the boss glides onto its beam line
    // (the middle of the pair for twin beams) while it charges and fires. The lanes themselves never move.
    const byOwner = new Map();
    for (const l of this.lasers) {
      if (l.ownerId == null) continue;
      if (!byOwner.has(l.ownerId)) byOwner.set(l.ownerId, []);
      byOwner.get(l.ownerId).push(l);
    }
    for (const [id, ls] of byOwner) {
      const e = this.enemies.find((en) => en.id === id && en.hp > 0);
      if (!e) continue;
      const midY = ls.reduce((s, l) => s + l.y, 0) / ls.length;
      e.y += (midY - e.y) * Math.min(1, 9 * dt);
      for (const l of ls) {
        if (l.dx == null) l.dx = l.x - e.x;
        l.x = e.x + l.dx;
      }
    }
    const alive = [];
    for (const l of this.lasers) {
      l.timer -= dt;
      if (l.state === "telegraph") {
        if (l.timer <= 0) {
          l.state = "active";
          l.timer = l.activeDuration;
          this.screenShake = Math.max(this.screenShake, 8);
          this.emitEvent("laser_fire");
        }
      } else if (l.state === "active") {
        if (p.invuln <= 0 && !this.godMode && p.x < l.x) {
          if (Math.abs(p.y - l.y) <= l.height * 0.44 + PLAYER_HITBOX_R) {
            if (p.shieldActive) {
              if (!(p.shieldPaid > 0)) p.energy = Math.max(0, p.energy - 4.5 * dt);
              this.spawnParticles(p.x + 32, p.y, "#38f2ff", 2, 160);
            } else {
              this._damagePlayer();
            }
          }
        }
        if (l.timer <= 0) continue;
      }
      alive.push(l);
    }
    this.lasers = alive;
  }

  _updatePickups(dt) {
    const p = this.player;
    const magnetR = this.hasPerk("magnet_collective") ? 340 : 145;
    const alive = [];
    for (const pk of this.pickups) {
      pk.x += pk.vx * dt;
      if (pk.x < -30) continue;
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetR && dist > 1) {
        const pullSpd = this.hasPerk("magnet_collective") ? 420 : 270;
        pk.x += (dx / dist) * pullSpd * dt;
        pk.y += (dy / dist) * pullSpd * dt;
      }
      if (dist <= pk.r + 34) {
        if (pk.kind === "bomb") {
          p.bombs = Math.min(MAX_COMRADES, p.bombs + 1);
          this.showBanner(p.bombs === MAX_COMRADES ? "COMRADES FULL: 4 OF 4!" : "COMRADE STAR +1!", "Tap Comrade for Wingmen · Hold (3) for Revolution Robot!", 1.8, "#fbbf24");
          this.addPopup(p.x, p.y - 34, "COMRADE STAR +1!", "#fbbf24", 1.05);
        } else if (pk.kind === "hammer_weapon") {
          const order = Object.keys(HAMMER_WEAPONS);
          const nextId = order[(order.indexOf(p.hammerWeapon) + 1) % order.length];
          p.hammerWeapon = nextId;
          const hw = HAMMER_WEAPONS[nextId];
          this.showBanner(`HAMMER WEAPON: ${hw.name}!`, hw.desc, 2.0, hw.color);
          this.addPopup(p.x, p.y - 36, `HAMMER: ${hw.name}`, hw.color, 1.2);
          this.triggerBark("bark_weapon", 3.4);
        } else if (pk.kind === "sickle_weapon") {
          const order = Object.keys(SICKLE_WEAPONS);
          const nextId = order[(order.indexOf(p.sickleWeapon) + 1) % order.length];
          p.sickleWeapon = nextId;
          const sw = SICKLE_WEAPONS[nextId];
          this.showBanner(`SICKLE WEAPON: ${sw.name}!`, sw.desc, 2.0, sw.color);
          this.addPopup(p.x, p.y - 36, `SICKLE: ${sw.name}`, sw.color, 1.2);
          this.triggerBark("bark_weapon", 3.4);
        } else if (pk.kind === "propaganda") {
          p.sickleComrade = "propaganda";
          this._triggerPropaganda(true);
        } else if (pk.kind === "intervention") {
          p.hammerComrade = "intervention";
          this._triggerIntervention(true);
        } else if (pk.kind === "perk") {
          const allIds = Object.keys(CRIMSON_PERKS);
          const unowned = allIds.filter((id) => !this.hasPerk(id));
          const pickId = unowned.length ? unowned[Math.floor(this.rand() * unowned.length)] : allIds[Math.floor(this.rand() * allIds.length)];
          const perk = CRIMSON_PERKS[pickId];
          const dur = perk.duration || 20;
          const existing = p.perks.find((item) => item.id === pickId);
          if (existing) {
            existing.timer = dur;
            existing.maxTimer = dur;
          } else {
            p.perks.push({ id: pickId, timer: dur, maxTimer: dur });
          }
          if (pickId === "aegis_surge") {
            p.aegisTimer = dur;
            p.invuln = Math.max(p.invuln, dur);
            this.chain = 0;
          } else if (pickId === "magnet_collective") {
            p.maxEnergy = 92;
            p.energy = Math.min(p.energy, p.maxEnergy);
          } else if (pickId === "vanguard_armor") {
            p.lives = Math.min(5, p.lives + 1);
            p.energy = p.maxEnergy;
          }
          this.showBanner(`PERK: ${perk.name} (${dur}s)`, `✓ ${perk.buff}   •   ⚠ ${perk.penalty}`, 2.5, perk.color);
          this.addPopup(p.x, p.y - 38, `${perk.name} (${dur}s)!`, perk.color, 1.25);
          this.triggerBark("bark_perk", 3.5, { detail: pickId, force: true });
        } else {
          const tomeName = this.leaderId === "lenin" ? "ISKRA SPARK"
            : this.leaderId === "mao" ? "LITTLE RED BOOK"
            : this.leaderId === "rosa" ? "REFORM OR REVOLUTION"
            : this.leaderId === "camus" ? "THE REBEL"
            : this.leaderId === "trotsky" ? "THE REVOLUTION BETRAYED"
            : "DAS KAPITAL";
          if (p.power < MAX_POWER_LEVEL) {
            p.power++;
            this.showBanner(`${tomeName} — LV.${p.power}${p.power === MAX_POWER_LEVEL ? " MAX!" : ""}`, "Revolutionary Firepower Upgraded!", 1.6, "#38f2ff");
            this.addPopup(p.x, p.y - 34, `${tomeName} LV.${p.power}!`, "#38f2ff", 1.1);
            this.triggerBark(p.power === MAX_POWER_LEVEL ? "power_max" : "bark_power", 3.4);
          } else {
            this.score += 2500;
            this.showBanner(`${tomeName} MAX BONUS +2,500!`, "", 1.2, "#fde047");
            this.addPopup(p.x, p.y - 34, "+2,500 MAX!", "#fde047", 0.95);
          }
        }
        this.score += 1000;
        this.emitEvent("pickup");
        continue;
      }
      alive.push(pk);
    }
    this.pickups = alive;
  }

  _updateScoreStars(dt) {
    const p = this.player;
    const alive = [];
    for (const st of this.scoreStars) {
      st.age += dt;
      const dx = p.x - st.x;
      const dy = p.y - st.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pull = 360 + st.age * 700;
      st.vx += ((dx / dist) * pull - st.vx) * Math.min(1, 7 * dt);
      st.vy += ((dy / dist) * pull - st.vy) * Math.min(1, 7 * dt);
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      if (dist < 28) {
        this.score += 250;
        continue;
      }
      if (st.age < 3.0) alive.push(st);
    }
    this.scoreStars = alive;
  }

  _updateParticles(dt) {
    const alive = [];
    for (const pt of this.particles) {
      pt.life -= dt;
      if (pt.life <= 0) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      alive.push(pt);
    }
    this.particles = alive;
  }

  _damagePlayer() {
    const p = this.player;
    p.lives--;
    p.invuln = 2.6;
    this.chain = 0;
    this.hitStop = 0.22;
    this.screenShake = 30;
    this.playerHitFlash = 1.15;

    // Lose ALL power-ups, timed perks, weapon pickups & active tactical buffs on life loss!
    const { defaultHammer, defaultSickle } = this._getDefaultWeapons(this.leaderId);
    p.power = 1;
    p.perks = [];
    p.aegisTimer = 0;
    p.maxEnergy = 100;
    p.hammerWeapon = defaultHammer;
    p.sickleWeapon = defaultSickle;
    p.hammerComrade = "wingmen";
    p.sickleComrade = "wingmen";
    p.shieldActive = false;
    p.shieldPulseTimer = 0;
    p.shieldPaid = 0;
    p.burstShotsLeft = 0;
    p.parryCharge = 0;
    this.propagandaTimer = 0;

    // Dramatic mecha shatter explosion: spinning hull shards + multi-color fireballs + shockwave ring!
    const shards = [];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + (this.rand() - 0.5) * 0.28;
      const spd = 160 + this.rand() * 340;
      shards.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        w: 8 + this.rand() * 12,
        h: 4 + this.rand() * 6,
        rot: this.rand() * Math.PI * 2,
        vrot: (this.rand() - 0.5) * 16,
        color: i % 3 === 0 ? "#fde047" : i % 3 === 1 ? this.leader.accent : "#f8fafc",
      });
    }
    this.playerDeathFx = { x: p.x, y: p.y, age: 0, duration: 1.05, shards };

    this.emitEvent("player_hit", { leader: this.leaderId, livesLeft: p.lives });
    this.spawnParticles(p.x, p.y, "#ffffff", 20, 420);
    this.spawnParticles(p.x, p.y, "#fde047", 22, 340);
    this.spawnParticles(p.x, p.y, "#f97316", 20, 290);
    this.spawnParticles(p.x, p.y, "#ef4444", 26, 250);
    this._convertBulletsToStars(340);
    if (p.lives <= 0) {
      this.mode = "game_over";
      this.showBanner("MISSION FAILED — MECHA DESTROYED", "The revolution needs another try", 99, "#ef4444");
    } else {
      // Classic arcade shmup rule: losing a life replenishes your Comrade / Bomb slots!
      p.bombs = Math.max(3, p.bombs);
      this.addPopup(p.x, p.y - 44, "POWER LOST • COMRADES REFILLED!", "#fca5a5", 1.5);
      this.showBanner(
        "HULL BREACHED — POWER & PERKS LOST!",
        `${p.lives} ${p.lives === 1 ? "LIFE" : "LIVES"} LEFT • COMRADES REPLENISHED • SYSTEMS LV.1`,
        2.3,
        "#ef4444"
      );
    }
  }

  computeAutoDodgeInput() {
    const p = this.player;
    const L = this.leader;
    const spd = L.planeSpeed * (1 - p.morph) + L.robotSpeed * p.morph;
    const targetEnemy = this.enemies.find((e) => e.age >= 0 && e.x < ARENA_W - 20);
    const pickup = this.pickups.find((pk) => pk.x > 60 && pk.x < 460);
    const desiredX = pickup ? Math.max(90, Math.min(340, pickup.x)) : 200;
    const desiredY = pickup ? pickup.y : targetEnemy ? targetEnemy.y : ARENA_H * 0.5;

    // Evaluate 9 local steering directions (stay + 8 directions) over continuous 0.42s trajectory!
    const dirs = [
      [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
      [0.707, 0.707], [0.707, -0.707], [-0.707, 0.707], [-0.707, -0.707],
    ];
    let bestDir = [0, 0];
    let bestScore = -Infinity;
    let bestMinClear = 9999;

    for (const [dx, dy] of dirs) {
      let minClear = 9999;
      let endX = p.x;
      let endY = p.y;
      for (const t of [0.04, 0.10, 0.18, 0.28, 0.40]) {
        const px = Math.max(PLAYER_MARGIN_X, Math.min(ARENA_W - 140, p.x + dx * spd * t));
        const py = Math.max(PLAYER_MARGIN_Y, Math.min(ARENA_H - PLAYER_MARGIN_Y, p.y + dy * spd * t));
        if (t === 0.18) { endX = px; endY = py; }
        for (const b of this.enemyBullets) {
          const bx = b.x + b.vx * t;
          const by = b.y + b.vy * t;
          const d = Math.hypot(px - bx, py - by) - (b.r + PLAYER_HITBOX_R + 13);
          if (d < minClear) minClear = d;
        }
        for (const l of this.lasers) {
          if (px < l.x) {
            const ld = Math.abs(py - l.y) - (l.height * 0.5 + PLAYER_HITBOX_R + 24);
            if (ld < minClear) minClear = ld;
          }
        }
        minClear = Math.min(minClear, specialClearance(this, px, py, t));
        for (const e of this.enemies) {
          if (e.age < 0) continue;
          if (e.hasGreedSword && e.swordState && e.swordState !== "idle") {
            const gd = Math.abs(py - e.swordY) - 108;
            if (gd < minClear) minClear = gd;
          }
          if (e.kind === "hand" && (e.grabState === "windup" || e.grabState === "lunge" || e.grabState === "clench")) {
            const hd = Math.hypot(px - e.grabGoalX, py - e.grabGoalY) - (e.r + 68);
            if (hd < minClear) minClear = hd;
          }
          const ex = e.x + (e.vx || 0) * t;
          const ed = Math.hypot(px - ex, py - e.y) - (e.r + 32);
          if (ed < minClear) minClear = ed;
        }
      }
      const wallBias = (endY < 72 || endY > ARENA_H - 72) ? -18 : 0;
      const safety = minClear < 0 ? minClear * 75 - 2400 : Math.min(minClear, 110) * 5.2;
      const align = -Math.abs(endY - desiredY) * 0.20 - Math.abs(endX - desiredX) * 0.16;
      const score = safety + align + wallBias;
      if (score > bestScore) { bestScore = score; bestDir = [dx, dy]; bestMinClear = minClear; }
    }

    const emergencyShield = bestMinClear < 8 && (p.shieldActive ? p.prevShieldHeld : p.energy >= p.maxEnergy * 0.2);
    const emergencyCombine = !emergencyShield && bestMinClear < -2 && p.bombs >= 4 && !this.revolutionRobot;
    const emergencyWingmen = !emergencyShield && !emergencyCombine && bestMinClear < -2 && p.bombs > 0 && !this.revolutionRobot && !this.wingmen.length;
    const useBurst = !emergencyShield && !emergencyCombine && bestMinClear > 40 && p.energy >= 96 && Boolean(targetEnemy && (targetEnemy.isBoss || targetEnemy.isMidBoss));
    const hasBossNow = this.enemies.some((e) => e.isBoss && e.age >= 0);
    const toggleForm = (hasBossNow && p.targetForm === 0) || (!hasBossNow && p.targetForm === 1);
    return {
      moveX: bestDir[0],
      moveY: bestDir[1],
      left: bestDir[0] < -0.1, right: bestDir[0] > 0.1,
      up: bestDir[1] < -0.1, down: bestDir[1] > 0.1,
      focus: false, fire: !emergencyShield && (p.shieldActive || p.energy >= 45), shield: emergencyShield, rapidBurst: useBurst, rapidBurstEdge: useBurst, transform: toggleForm, bomb: emergencyWingmen, combine: emergencyCombine,
    };
  }
}

export function measureMaxVerticalEscapeGap(engine, xSlice = 220) {
  const blocked = [];
  const margin = PLAYER_HITBOX_R + 4;
  for (const b of engine.enemyBullets) {
    if (Math.abs(b.x - xSlice) <= b.r + 34) {
      blocked.push([b.y - b.r - margin, b.y + b.r + margin]);
    }
  }
  for (const l of engine.lasers) {
    if (l.state === "active" && xSlice < l.x) {
      blocked.push([l.y - l.height * 0.5 - margin, l.y + l.height * 0.5 + margin]);
    }
  }
  blocked.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const iv of blocked) {
    if (!merged.length || iv[0] > merged[merged.length - 1][1]) merged.push([...iv]);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
  }
  let cursor = PLAYER_MARGIN_Y;
  let maxGap = 0;
  for (const [lo, hi] of merged) {
    if (lo > cursor) maxGap = Math.max(maxGap, lo - cursor);
    cursor = Math.max(cursor, hi);
  }
  if (ARENA_H - PLAYER_MARGIN_Y > cursor) {
    maxGap = Math.max(maxGap, ARENA_H - PLAYER_MARGIN_Y - cursor);
  }
  return maxGap;
}
