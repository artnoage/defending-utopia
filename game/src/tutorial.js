/**
 * Interactive Playable Tutorial (Papifa-inspired Watch -> Your Turn -> Done flow).
 * Runs directly on the real GameEngine so every demonstration & practice drill uses real mechanics!
 * Works seamlessly with Gamepad (Xbox/PlayStation/8BitDo) AND Keyboard (Millennial / Boomer).
 */
import { ARENA_W, ARENA_H } from "./constants.js";

const WATCH_GAP = 0.55;
const DONE_BEAT = 1.25;

function blankInput() {
  return {
    moveX: 0,
    moveY: 0,
    focus: false,
    fire: false,
    fireEdge: false,
    shield: false,
    shieldEdge: false,
    rapidBurst: false,
    rapidBurstEdge: false,
    transform: false,
    bomb: false,
    combine: false,
  };
}

function clearArena(engine, { x = 220, y = ARENA_H * 0.5, bombs = 3, morph = 0 } = {}) {
  engine.enemies = [];
  engine.enemyBullets = [];
  engine.hazards = [];
  engine.tutorialMode = true;
  engine.playerBullets = [];
  engine.lasers = [];
  engine.pickups = [];
  engine.scoreStars = [];
  engine.wingmen = [];
  engine.revolutionRobot = null;
  engine.activeBomb = null;
  engine.convertedAllies = [];
  engine.banner = null;
  engine.cutin = null;
  engine.mode = "playing";
  engine.godMode = true; // Tutorial is stress-free: player never loses a life!
  engine.stageTime = 0;
  engine.spawnCursor = engine.timeline.length; // Pause normal stage timeline during drills!

  const p = engine.player;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.energy = p.maxEnergy;
  p.energyDepleted = false;
  p.shieldActive = false;
  p.shieldPulseTimer = 0;
  p.bombs = bombs;
  p.morph = morph;
  p.targetForm = morph;
  p.prevTransformHeld = false;
  p.prevBombHeld = false;
  p.comradeHoldTimer = 0;
  p.comradeConsumedThisHold = false;
  p.invuln = 0;
}

function spawnPracticeDrone(engine, x, y, hp = 36) {
  engine.enemies.push({
    id: engine.nextId++,
    kind: "swarmer",
    x,
    y,
    baseY: y,
    ampY: 16,
    vx: 0,
    vy: 0,
    r: 22,
    hp,
    maxHp: hp,
    age: 0,
    fireTimer: 999,
    hitFlash: 0,
    scoreVal: 250,
    tutorialTarget: true,
  });
}

function spawnPracticeOrb(engine, { parryable = false, speed = 260, yOffset = 0 } = {}) {
  const p = engine.player;
  const sx = ARENA_W - 140;
  const sy = Math.max(90, Math.min(ARENA_H - 90, p.y + yOffset));
  const ang = Math.atan2(p.y - sy, p.x - sx);
  engine.spawnEnemyBullet({
    x: sx,
    y: sy,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    r: parryable ? 17 : 9,
    color: parryable ? "gold" : "cyan",
    shape: "orb",
    parryable,
  });
}

export const TUTORIAL_STEPS = [
  {
    id: "move",
    title: "Fly & Dodge",
    padKeys: ["LS"],
    caption: (kb) => `Move with Left Stick / D-Pad (or ${kb.table.move}). Fly around the orbital lane.`,
    setup: (engine) => {
      clearArena(engine, { x: 240, y: 360 });
    },
    demoLength: 2.1,
    demoInput: (t) => {
      const inp = blankInput();
      if (t < 0.7) { inp.moveX = 0.85; inp.moveY = -0.65; }
      else if (t < 1.45) { inp.moveX = -0.5; inp.moveY = 0.9; }
      else { inp.moveX = 0.4; inp.moveY = -0.4; }
      return { input: inp, padVis: { press: [], ls: [inp.moveX, inp.moveY] } };
    },
    track: (st, engine) => {
      const p = engine.player;
      if (st.lastX != null) st.dist = (st.dist || 0) + Math.hypot(p.x - st.lastX, p.y - st.lastY);
      st.lastX = p.x;
      st.lastY = p.y;
    },
    check: (st) => (st.dist || 0) >= 240,
  },
  {
    id: "fire",
    title: "Fire & Rapid Burst",
    padKeys: ["X", "LT"],
    caption: (kb) => `Press X / RT (${kb.table.fire}) to fire as much as you like: it is free! LT (${kb.table.burst}) is a Rapid Burst for one energy box. Destroy 2 drones!`,
    setup: (engine) => {
      clearArena(engine, { x: 220, y: 360 });
      spawnPracticeDrone(engine, 760, 240, 28);
      spawnPracticeDrone(engine, 860, 360, 28);
      spawnPracticeDrone(engine, 760, 480, 28);
    },
    demoLength: 2.1,
    demoInput: (t) => {
      const inp = blankInput();
      if (t >= 0.25 && t <= 1.85) {
        inp.fire = true;
        inp.fireEdge = Math.floor(t * 9) !== Math.floor((t - 1 / 60) * 9);
      }
      if (t >= 1.1 && t < 1.15) { inp.rapidBurst = true; inp.rapidBurstEdge = true; }
      return {
        input: inp,
        padVis: { press: t >= 1.05 && t <= 1.4 ? ["X", "LT"] : t >= 0.25 ? ["X"] : [], ls: [0, 0] },
      };
    },
    tick: (st, engine, dt) => {
      if (engine.enemies.length < 2) {
        spawnPracticeDrone(engine, 820, 220 + (st.spawnIdx++ % 3) * 140, 28);
      }
      for (const e of engine.enemies) e.x = Math.max(660, e.x);
    },
    track: (st, _engine, events) => {
      for (const ev of events) {
        if (ev.type === "explode") st.kills = (st.kills || 0) + 1;
        if (ev.type === "rapid_burst") st.bursts = (st.bursts || 0) + 1;
      }
    },
    check: (st) => (st.kills || 0) >= 2 || (st.bursts || 0) >= 1,
  },
  {
    id: "transform",
    title: "Sickle ↔ Hammer Transform",
    padKeys: ["Y"],
    caption: (kb) => `Press Y / RB (${kb.table.transform}) to transform between Sickle Spaceplane (wide spread) and Hammer Mecha (heavy focus).`,
    setup: (engine) => {
      clearArena(engine, { x: 240, y: 360, morph: 0 });
    },
    demoLength: 2.1,
    demoInput: (t) => {
      const inp = blankInput();
      const pressY = (t >= 0.45 && t <= 0.65) || (t >= 1.45 && t <= 1.65);
      inp.transform = pressY;
      return { input: inp, padVis: { press: pressY ? ["Y"] : [], ls: [0, 0] } };
    },
    track: (st, engine, events) => {
      if (events.some((ev) => ev.type === "transform") || engine.player.targetForm >= 0.5) {
        st.transformed = true;
      }
    },
    check: (st) => Boolean(st.transformed),
  },
  {
    id: "shield",
    title: "Iron Curtain (Shield)",
    padKeys: ["B"],
    caption: (kb) => `Hold B (${kb.table.shield}) to raise your Iron Curtain (one energy box) and turn enemy bullets into gold stars. Release fire to recharge.`,
    setup: (engine) => {
      clearArena(engine, { x: 250, y: 360 });
      spawnPracticeOrb(engine, { parryable: false, speed: 300, yOffset: -24 });
      spawnPracticeOrb(engine, { parryable: false, speed: 300, yOffset: 0 });
      spawnPracticeOrb(engine, { parryable: false, speed: 300, yOffset: 24 });
    },
    demoLength: 2.2,
    demoInput: (t) => {
      const inp = blankInput();
      const holdB = t >= 0.7 && t <= 1.95;
      inp.shield = holdB;
      return { input: inp, padVis: { press: holdB ? ["B"] : [], ls: [0, 0] } };
    },
    tick: (st, engine, dt) => {
      if (engine.player.energy < 25) engine.player.energy = engine.player.maxEnergy;
      st.orbTimer = (st.orbTimer ?? 1.1) - dt;
      if (st.orbTimer <= 0) {
        st.orbTimer = 1.4;
        spawnPracticeOrb(engine, { parryable: false, speed: 295, yOffset: -22 });
        spawnPracticeOrb(engine, { parryable: false, speed: 295, yOffset: 0 });
        spawnPracticeOrb(engine, { parryable: false, speed: 295, yOffset: 22 });
      }
    },
    track: (st, _engine, events) => {
      for (const ev of events) {
        if (ev.type === "shield_block") st.blocks = (st.blocks || 0) + 1;
      }
    },
    check: (st) => (st.blocks || 0) >= 3,
  },
  {
    id: "parry",
    title: "PARRY Golden Boss Attacks!",
    padKeys: ["B"],
    caption: (kb) => `Gleaming PARRY shots and boss specials can be dodged, or thrown back: press Iron Curtain B (${kb.table.shield}) just before they hit. The tighter the timing, the bigger the PERFECT counter!`,
    setup: (engine) => {
      clearArena(engine, { x: 250, y: 360 });
      spawnPracticeDrone(engine, 980, 360, 2600);
      spawnPracticeOrb(engine, { parryable: true, speed: 300, yOffset: 0 });
    },
    demoLength: 2.5,
    demoInput: (t) => {
      const inp = blankInput();
      const holdB = t >= 1.35 && t <= 2.25;
      inp.shield = holdB;
      return { input: inp, padVis: { press: holdB ? ["B"] : [], ls: [0, 0] } };
    },
    tick: (st, engine, dt) => {
      engine.player.energy = engine.player.maxEnergy;
      if (!engine.enemies.length) spawnPracticeDrone(engine, 980, 360, 2600);
      st.orbTimer = (st.orbTimer ?? 2.2) - dt;
      if (st.orbTimer <= 0 && !engine.enemyBullets.some((b) => b.parryable)) {
        st.orbTimer = 2.1;
        spawnPracticeOrb(engine, { parryable: true, speed: 295, yOffset: 0 });
      }
    },
    track: (st, _engine, events) => {
      if (events.some((ev) => ev.type === "parry")) st.parried = true;
    },
    check: (st) => Boolean(st.parried),
  },
  {
    id: "wingmen",
    title: "Comrade Wingmen (Quick Tap)",
    padKeys: ["A"],
    caption: (kb) => `Quickly tap A (${kb.table.comradeTap}) to spend 1 Comrade slot and scramble 2 leader wingmen beside you.`,
    setup: (engine) => {
      clearArena(engine, { x: 240, y: 360, bombs: 3 });
      spawnPracticeDrone(engine, 860, 280, 600);
      spawnPracticeDrone(engine, 860, 440, 600);
    },
    demoLength: 2.1,
    demoInput: (t) => {
      const inp = blankInput();
      const tapA = t >= 0.45 && t <= 0.60;
      inp.bomb = tapA;
      return { input: inp, padVis: { press: tapA ? ["A"] : [], ls: [0, 0] } };
    },
    tick: (_st, engine) => {
      if (engine.player.bombs < 1) engine.player.bombs = 3;
    },
    track: (st, engine, events) => {
      if (events.some((ev) => ev.type === "wingmen") || engine.wingmen.length > 0) st.called = true;
    },
    check: (st) => Boolean(st.called),
  },
  {
    id: "unite",
    title: "Revolution Robot (Hold 3 Slots)",
    padKeys: ["A"],
    caption: (kb) => `With 3 full Comrade slots, HOLD A (${kb.table.comradeHold}) until the golden ring fills to unite into THE REVOLUTION ROBOT!`,
    setup: (engine) => {
      clearArena(engine, { x: 240, y: 360, bombs: 3 });
      spawnPracticeDrone(engine, 940, 360, 4000);
    },
    demoLength: 2.2,
    demoInput: (t) => {
      const inp = blankInput();
      const holdA = t >= 0.35 && t <= 1.05;
      inp.bomb = holdA;
      return { input: inp, padVis: { press: holdA ? ["A"] : [], ls: [0, 0] } };
    },
    tick: (_st, engine) => {
      if (!engine.revolutionRobot && engine.player.bombs < 3) engine.player.bombs = 3;
    },
    track: (st, engine, events) => {
      if (events.some((ev) => ev.type === "revolution_combine") || Boolean(engine.revolutionRobot)) st.united = true;
    },
    check: (st) => Boolean(st.united),
  },
];

export class TutorialController {
  constructor(engine) {
    this.engine = engine;
    this.active = false;
    this.index = 0;
    this.phase = "watch"; // "watch" | "gap" | "try" | "done" | "complete"
    this.phaseTimer = 0;
    this.stepState = {};
    this.demoPadVis = { press: [], ls: [0, 0] };
  }

  start() {
    this.active = true;
    this.index = 0;
    this._beginStep(0, "watch");
  }

  stop() {
    this.active = false;
    this.engine.godMode = false;
  }

  skipStep() {
    if (!this.active) return;
    if (this.phase === "watch" || this.phase === "gap") {
      this._beginStep(this.index, "try");
    } else if (this.index + 1 < TUTORIAL_STEPS.length) {
      this._beginStep(this.index + 1, "watch");
    } else {
      this.phase = "complete";
      this.phaseTimer = 0;
    }
  }

  _beginStep(idx, phase) {
    this.index = idx;
    this.phase = phase;
    this.phaseTimer = 0;
    this.stepState = { spawnIdx: 0 };
    this.demoPadVis = { press: [], ls: [0, 0] };
    const step = TUTORIAL_STEPS[idx];
    if (step) step.setup(this.engine);
  }

  step(playerInput, dt) {
    if (!this.active) return [];
    const step = TUTORIAL_STEPS[this.index];
    if (!step || this.phase === "complete") return [];

    this.phaseTimer += dt;
    let chosenInput = blankInput();

    if (this.phase === "watch") {
      const d = step.demoInput(this.phaseTimer);
      chosenInput = d.input;
      this.demoPadVis = d.padVis;
      step.tick?.(this.stepState, this.engine, dt);
      this.engine.step(chosenInput, dt);
      const events = this.engine.drainEvents();
      if (this.phaseTimer >= step.demoLength) {
        this.phase = "gap";
        this.phaseTimer = 0;
        this.demoPadVis = { press: [], ls: [0, 0] };
      }
      return events;
    }

    if (this.phase === "gap") {
      this.engine.step(blankInput(), dt);
      const events = this.engine.drainEvents();
      if (this.phaseTimer >= WATCH_GAP) {
        this._beginStep(this.index, "try");
      }
      return events;
    }

    if (this.phase === "try") {
      step.tick?.(this.stepState, this.engine, dt);
      this.engine.step(playerInput, dt);
      const events = this.engine.drainEvents();
      step.track?.(this.stepState, this.engine, events);
      if (step.check(this.stepState, this.engine, events)) {
        this.phase = "done";
        this.phaseTimer = 0;
        this.engine.addPopup(this.engine.player.x, this.engine.player.y - 54, "✓ NICE!", "#4ade80", 1.25);
        events.push({ type: "tutorial_done" });
      }
      return events;
    }

    if (this.phase === "done") {
      this.engine.step(playerInput, dt);
      const events = this.engine.drainEvents();
      if (this.phaseTimer >= DONE_BEAT) {
        if (this.index + 1 < TUTORIAL_STEPS.length) {
          this._beginStep(this.index + 1, "watch");
        } else {
          this.phase = "complete";
          this.phaseTimer = 0;
        }
      }
      return events;
    }

    return [];
  }

  getViewState(kb) {
    const step = TUTORIAL_STEPS[this.index] || TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1];
    return {
      active: this.active,
      index: this.index,
      total: TUTORIAL_STEPS.length,
      phase: this.phase,
      title: step.title,
      caption: step.caption(kb),
      padKeys: step.padKeys,
      demoPadVis: this.demoPadVis,
    };
  }
}
