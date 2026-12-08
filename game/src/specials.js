/**
 * Level-specific enemies, themed mid-boss special attacks and the parry system.
 * Pure engine code (no DOM): every function takes the GameEngine as its first argument.
 *
 * Hazards are large objects (anchor, pizza, cash drawer ...) kept in engine.hazards.
 * Touching one costs a life; touching it with the Iron Curtain up parries it.
 */
import { ARENA_H, ARENA_W, MAX_COMRADES, PLAYER_HITBOX_R } from "./constants.js";
import { emitAimedFan, emitGappedRing } from "./patterns.js";

export const PARRY_WINDOW = 0.26; // seconds after a shield press that count as a PERFECT parry
export const PARRY_CHARGE_MAX = 5; // a parry adds 1, a perfect parry 2; full = Solidarity Wave

const clampY = (y, m = 90) => Math.max(m, Math.min(ARENA_H - m, y));

/** s1 Wall Street, s2 offshore sea, s3 bullion fleet, s4 franchise, s5 red vanguard (4B). */
export function enemySetKey(g) {
  if (g.stageIndex === 4) return g.ngPlusBranch === "counter" ? "s5" : "s4";
  return `s${g.stageIndex}`;
}

const PARRY_SHOT_ART = { s1: "coin", s2: "cork", s3: "stamp", s4: "pizza", s5: "book" };

// ---------------------------------------------------------------------------
// Regular enemies: one set per level, same five roles, different behaviour
// ---------------------------------------------------------------------------

function shot(g, e, angle, speed, color, shape, r = 6, dx = -18, dy = 0) {
  g.spawnEnemyBullet({ x: e.x + dx, y: e.y + dy, vx: Math.cos(angle) * g._spd(speed), vy: Math.sin(angle) * g._spd(speed), r, color, shape });
}
const aim = (g, e) => Math.atan2(g.player.y - e.y, g.player.x - e.x);

/** Returns false for Stage 1, which keeps its original behaviour. */
export function stepStageSwarmer(g, e, dt) {
  const set = e.set;
  if (!set || set === "s1") return false;
  let y;
  if (set === "s2") { // flying fish: leaps in arcs
    e.x += e.vx * dt;
    y = e.baseY + 60 - Math.abs(Math.sin(e.age * 2.4)) * Math.abs(e.ampY) * 1.35;
    e.tilt = Math.cos(e.age * 2.4) * Math.sign(Math.sin(e.age * 2.4)) * 0.5;
  } else if (set === "s3") { // scarab: rolls forward in loops
    e.x += e.vx * (1 + 0.75 * Math.cos(e.age * 4.2)) * dt;
    y = e.baseY + Math.sin(e.age * 4.2) * e.ampY * 0.62;
  } else if (set === "s4") { // pizza drone: sharp zigzag delivery route
    e.x += e.vx * dt;
    const k = (e.age * 0.62) % 1;
    y = e.baseY + (4 * Math.abs(k - 0.5) - 1) * e.ampY;
    e.tilt = (k < 0.5 ? -1 : 1) * Math.sign(e.ampY) * 0.25;
  } else { // leaflet dove: slow wide glide
    e.x += e.vx * 0.86 * dt;
    y = e.baseY + Math.sin(e.age * 1.7) * e.ampY * 1.15;
    e.tilt = Math.cos(e.age * 1.7) * 0.22;
  }
  e.y = clampY(y, 54);
  e.fireTimer -= dt;
  if (e.fireTimer <= 0 && e.x < ARENA_W - 60 && e.x > 360) {
    e.fireTimer = g._cd(2.5);
    if (set === "s2") shot(g, e, aim(g, e), 235, "cyan", "needle", 5.5);
    else if (set === "s3") shot(g, e, Math.PI, 205, "gold", "coin", 6);
    else if (set === "s4") shot(g, e, aim(g, e), 195, "gold", "orb", 7);
    else shot(g, e, aim(g, e), 215, "magenta", "diamond", 6);
  }
  return true;
}

export function stepStageBull(g, e, dt) {
  const set = e.set;
  if (!set || set === "s1") return false;
  e.animPhase += dt * 7;
  if (set === "s2") { // safe-crab: scuttles up and down in front of you, then moves on
    const hold = e.age > 1.2 && e.age < 4.4;
    e.x += e.vx * (hold ? 0.28 : 1.15) * dt;
    if (hold) e.y = e.baseY + Math.sin((e.age - 1.2) * 4.4) * 70;
  } else if (set === "s3") { // bear: rises, then drops with the market
    e.x += e.vx * dt;
    e.y = e.baseY - 55 + 110 * Math.pow((e.age * 0.45) % 1, 2);
  } else if (set === "s4") { // shopping cart: keeps speeding up
    e.x += e.vx * Math.min(1.9, 0.55 + e.age * 0.4) * dt;
    if (e.pattern === "sine") e.y = e.baseY + Math.sin(e.age * 2.2) * 60;
  } else { // harvester: steady furrow
    e.x += e.vx * 0.85 * dt;
    e.y = e.baseY + Math.sin(e.age * 1.3) * (e.pattern === "sine" ? 95 : 30);
  }
  e.y = clampY(e.y, 54);
  e.fireTimer -= dt;
  if (e.fireTimer <= 0 && e.x < ARENA_W - 40 && e.x > 300) {
    e.fireTimer = g._cd(2.1);
    if (set === "s2") { // two pincer shots that close in
      shot(g, e, Math.PI - 0.28, 225, "cyan", "orb", 6.5, -24, -16);
      shot(g, e, Math.PI + 0.28, 225, "cyan", "orb", 6.5, -24, 16);
    } else if (set === "s3") {
      emitAimedFan(g, { x: e.x - 22, y: e.y, targetX: g.player.x, targetY: g.player.y, count: 3, spreadDeg: 62, speed: g._spd(215), radius: 7, color: "gold", shape: "coin" });
    } else if (set === "s4") { // gift boxes tumble out above and below
      shot(g, e, Math.PI * 0.72, 190, "magenta", "diamond", 7, 0, 14);
      shot(g, e, -Math.PI * 0.72, 190, "magenta", "diamond", 7, 0, -14);
    } else {
      emitAimedFan(g, { x: e.x - 26, y: e.y, targetX: g.player.x, targetY: g.player.y, count: 4, spreadDeg: 78, speed: g._spd(205), radius: 6, color: "gold", shape: "needle" });
    }
  }
  return true;
}

/** Dive-bomber volley, fired at the end of its aim state. */
export function fireStageShark(g, e) {
  const a = aim(g, e);
  if (e.set === "s2") for (let i = 0; i < 3; i++) shot(g, e, a, 205 + i * 45, "cyan", "needle", 6, -24);
  else if (e.set === "s4") for (const d of [-0.3, 0, 0.3]) shot(g, e, a + d, 225, "lime", "diamond", 6.5, -24);
  else if (e.set === "s5") for (const oy of [-34, 34]) shot(g, e, a, 285, "magenta", "needle", 6, -24, oy);
  else emitAimedFan(g, { x: e.x - 24, y: e.y, targetX: g.player.x, targetY: g.player.y, count: 3, spreadDeg: 34, speed: g._spd(250), radius: 6.5, color: e.set === "s3" ? "gold" : "magenta", shape: "needle" });
}

export function fireStageVault(g, e) {
  const toP = aim(g, e);
  if (e.set === "s2") { // mine: slow spiked ring
    emitGappedRing(g, { x: e.x, y: e.y, count: 8, speed: g._spd(160), radius: 8, color: "cyan", shape: "orb", gapAngleRad: toP, gapWidthDeg: 70 });
  } else if (e.set === "s4") { // vending machine: a burst of cans
    for (let i = 0; i < 3; i++) shot(g, e, toP + (i - 1) * 0.42, 180 + i * 28, i % 2 ? "lime" : "magenta", "orb", 8, -30);
  } else if (e.set === "s5") { // loudspeaker: sound wave with the middle left open
    for (const d of [-0.85, -0.55, 0.55, 0.85]) shot(g, e, toP + d, 200, "magenta", "ring", 7, -28);
  } else {
    emitGappedRing(g, { x: e.x - 14, y: e.y, count: 10, speed: g._spd(185), radius: 7, color: "gold", shape: "coin", gapAngleRad: toP, gapWidthDeg: 64 });
  }
}

// ---------------------------------------------------------------------------
// Parry
// ---------------------------------------------------------------------------

/** One rule for every parry. Returns true for a perfect one. */
export function registerParry(g, x, y, { label = "PARRIED!", points = 2000, color = "#fde047" } = {}) {
  const p = g.player;
  const perfect = p.parryWindow > 0;
  const pts = perfect ? points * 2 : points;
  g.score += pts;
  g.bumpChain(perfect ? 3 : 1);
  g.hitStop = perfect ? 0.1 : 0.05;
  g.screenShake = Math.max(g.screenShake, perfect ? 18 : 12);
  p.invuln = Math.max(p.invuln, 0.22);
  g.blasts.push({ x, y, age: 0, dur: perfect ? 0.55 : 0.35, r: perfect ? 170 : 95, color, kind: "parry" });
  g.spawnParticles(x, y, color, perfect ? 30 : 18, 300);
  g.spawnParticles(x, y, "#ffffff", perfect ? 14 : 6, 240);
  g.addPopup(p.x, p.y - 46, `${perfect ? "★ PERFECT " : ""}${label} +${pts.toLocaleString()}`, perfect ? "#ffffff" : color, 1.35);
  g.emitEvent("parry", { perfect });
  p.parryCharge += perfect ? 2 : 1;
  if (p.parryCharge >= PARRY_CHARGE_MAX) {
    p.parryCharge = 0;
    g._convertBulletsToStars(9999);
    for (const e of g.enemies) {
      if (e.age < 0 || e.x > ARENA_W) continue;
      e.hp -= e.isBoss ? e.maxHp * 0.025 : e.isMidBoss ? e.maxHp * 0.06 : 400;
      e.hitFlash = 0.2;
    }
    p.bombs = Math.min(MAX_COMRADES, p.bombs + 1);
    g.blasts.push({ x: p.x, y: p.y, age: 0, dur: 0.9, r: 1300, color: "#ef4444", kind: "wave" });
    g.showBanner("SOLIDARITY WAVE!", "Parry gauge full: bullets cleared, +1 Comrade", 1.8, "#fb7185");
    g.emitEvent("solidarity_wave");
  }
  return perfect;
}

/** Golden lance that flies back to whoever attacked. */
export function parryCounter(g, x, y, perfect, owner = null) {
  const target = owner && owner.hp > 0 ? owner : g.enemies.find((e) => e.isBoss || e.isMidBoss) || g.enemies.find((e) => e.age >= 0 && e.x < ARENA_W);
  const dmg = !target ? 400 : target.isBoss ? target.maxHp * 0.022 : target.isMidBoss ? target.maxHp * 0.05 : 400;
  const a = target ? Math.atan2(target.y - y, target.x - x) : 0;
  g.playerBullets.push({ x: x + 12, y, vx: Math.cos(a) * 980, vy: Math.sin(a) * 980, r: perfect ? 24 : 18, dmg: dmg * (perfect ? 2 : 1), color: "#fde047", kind: "parry_counter" });
}

function stagger(g, e, sec = 2.0) {
  if (!e || e.hp <= 0) return;
  e.stagger = sec;
  e.special = null;
  e.hp = Math.max(1, e.hp - e.maxHp * 0.06);
  e.hitFlash = 0.25;
  g.hazards = g.hazards.filter((h) => h.owner !== e);
  g.addPopup(e.x, e.y - e.r - 20, "STAGGERED! x1.5 DAMAGE", "#fde047", 1.6);
  g.spawnParticles(e.x, e.y, "#fde047", 30, 280);
}

/** Every few seconds one enemy winds up (gold glint) and throws a parryable shot. */
export function stepParryDirector(g, dt) {
  if (g.tutorialMode) return;
  const w = g.parryThrow;
  if (w) {
    w.t -= dt;
    const e = w.e;
    if (e.hp <= 0 || !g.enemies.includes(e) || e.stagger > 0) { g.parryThrow = null; return; }
    if (w.t > 0) return;
    g.parryThrow = null;
    const bx = e.x - e.r * 0.6;
    const a = Math.atan2(g.player.y - e.y, g.player.x - bx);
    const sp = g._spd(275);
    g.spawnEnemyBullet({ x: bx, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 17, color: "gold", shape: "orb", parryable: true });
    const b = g.enemyBullets[g.enemyBullets.length - 1];
    b.art = e.kind === "mid_crypto" ? "block" : e.kind === "mid_rev_2" ? "rose" : PARRY_SHOT_ART[enemySetKey(g)];
    b.owner = e;
    return;
  }
  g.parryTimer -= dt;
  if (g.parryTimer > 0 || g.enemyBullets.some((b) => b.parryable)) return;
  const big = g.enemies.find((e) => e.isBoss || e.isMidBoss);
  const pool = big
    ? (big.x < ARENA_W - 150 && !big.special && !big.stagger && (big.swordState || "idle") === "idle" && (big.grabState || "idle") === "idle" ? [big] : [])
    : g.enemies.filter((e) => e.age >= 0 && e.kind !== "carrier" && e.x > 620 && e.x < ARENA_W - 60 && e.y > 40 && e.y < ARENA_H - 40);
  if (!pool.length) return;
  g.parryThrow = { e: pool[Math.floor(g.rand() * pool.length)], t: 0.5, dur: 0.5 };
  g.parryTimer = big ? (big.isBoss ? 5.4 : 5.0) : 4.6;
}

// ---------------------------------------------------------------------------
// Mid-boss special attacks
// ---------------------------------------------------------------------------

const SPECIALS = {
  till: { name: "CASH DRAWER PUNCH!", wind: 0.95 },
  hand: { name: "COIN FLICK!", wind: 0.7 },
  mid_yacht: { name: "DROP ANCHOR!", wind: 1.0 },
  mid_crypto: { name: "BLOCKCHAIN! BREAK THE GOLDEN BLOCK", wind: 0.8 },
  mid_sphinx: { name: "WHICH RATING IS SAFE?", wind: 1.75 },
  mid_seraph: { name: "GOLD STANDARD BLADES!", wind: 0.7 },
  mid_voucher: { name: "SHREDDER VORTEX! RETURN THE BUNDLES", wind: 0.8 },
  mid_franchise: { name: "PIZZA BOOMERANG!", wind: 0.85 },
  mid_rev_1: { name: "THROW THE BOOK!", wind: 0.8 },
  mid_rev_2: { name: "LET A HUNDRED FLOWERS BLOOM!", wind: 0.6 },
};

const hazard = (g, e, o) => {
  const h = { owner: e, x: 0, y: 0, vx: 0, vy: 0, r: 34, rot: 0, spin: 0, age: 0, life: 8, parryable: true, live: true, ...o };
  g.hazards.push(h);
  return h;
};

function launch(g, e, s) {
  const p = g.player;
  const kind = e.kind;
  if (kind === "till") {
    hazard(g, e, { art: "drawer", kind: "drawer", x: e.x - 60, y: s.y, r: 40, life: 1.35, x0: e.x - 60 });
    s.hold = 1.35;
  } else if (kind === "hand") {
    // Bank shot: off the far wall and onto the player
    const wall = e.y > ARENA_H / 2 ? 44 : ARENA_H - 44;
    const flight = Math.max(0.6, (e.x - 70 - p.x) / 360);
    hazard(g, e, { art: "coin", kind: "bounce", x: e.x - 70, y: e.y, vx: -360, vy: (2 * wall - p.y - e.y) / flight, r: 36, spin: 6 });
    s.hold = 0.5;
  } else if (kind === "mid_yacht") {
    for (const x of s.xs) hazard(g, e, { art: "anchor", kind: "anchor", x, y: -70, r: 40, life: 1.7 });
    s.hold = 1.6;
  } else if (kind === "mid_crypto") {
    for (let i = 0; i < 7; i++) {
      hazard(g, e, { art: "block", kind: "chain", x: e.x - 60, y: s.y, y0: s.y, r: i ? 22 : 30, i, age: -i * 0.17, life: 7, parryable: i === 0, gold: i === 0 });
    }
    s.hold = 1.4;
  } else if (kind === "mid_sphinx") {
    for (let lane = 0; lane < 3; lane++) {
      if (lane !== s.safe) hazard(g, e, { art: "stamp", kind: "lane", x: ARENA_W / 2, y: 120 + lane * 240, r: 0, halfH: 84, life: 0.5 });
    }
    g.screenShake = Math.max(g.screenShake, 16);
    g.emitEvent("laser_fire");
    s.hold = 0.8;
  } else if (kind === "mid_seraph") {
    const n = e.phase === 2 ? 5 : 4;
    for (let i = 0; i < n; i++) {
      hazard(g, e, { art: "blade", kind: "blade", x: e.x + 20, y: clampY(e.y + (i - (n - 1) / 2) * 62, 50), r: 20, wait: 0.85 + i * 0.8, life: 9, live: false });
    }
    s.hold = 1.2 + n * 0.8;
  } else if (kind === "mid_voucher") {
    const n = e.phase === 2 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      hazard(g, e, { art: "voucher", kind: "suck", x: -60 - i * 190, y: clampY(p.y + (i % 2 ? 1 : -1) * i * 85, 100), r: 28, vx: 300, spin: 3, life: 6 });
    }
    s.hold = 3.0;
  } else if (kind === "mid_franchise") {
    hazard(g, e, { art: "pizza", kind: "pizza", x: e.x - 50, y: e.y, r: 58, spin: 9, life: 2.9, x0: e.x - 50, y0: ARENA_H / 2, dir: e.y > ARENA_H / 2 ? 1 : -1 });
    s.hold = 2.9;
  } else if (kind === "mid_rev_1") {
    const n = e.phase === 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      hazard(g, e, { art: "book", kind: "book", x: e.x - 40, y: e.y, tx: p.x + 10 + i * 150, ty: clampY(p.y + (i === 0 ? 0 : i % 2 ? 170 : -170), 80), r: 28, spin: 5, age: -i * 0.45, life: 1.5 });
    }
    s.hold = 1.2 + n * 0.45;
  } else if (kind === "mid_rev_2") {
    const n = e.phase === 2 ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? p.x : 110 + g.rand() * 520;
      const y = i === 0 ? p.y : 90 + g.rand() * (ARENA_H - 180);
      hazard(g, e, { art: "rose", kind: "rose", x, y, r: 12, age: -i * 0.28, life: 2.0, live: false });
    }
    s.hold = 1.6 + n * 0.28;
  }
  g.emitEvent("special_launch", { kind });
}

/** Returns true while the special attack (or a stagger) replaces the normal attack pattern. */
export function stepMidSpecial(g, e, dt) {
  const def = SPECIALS[e.kind];
  if (!def) return false;
  if (e.stagger > 0) {
    e.stagger = Math.max(0, e.stagger - dt);
    e.x += Math.sin(g.tick * 1.7) * 1.2;
    return true;
  }
  if (e.grabState && e.grabState !== "idle") return false;
  if (!e.special) {
    if (e.x > ARENA_W - 180) return false;
    e.specialCd = (e.specialCd ?? 2.6) - dt;
    if (e.specialCd > 0 || g.lasers.length || (g.parryThrow && g.parryThrow.e === e)) return false;
    const p = g.player;
    const lane = Math.max(0, Math.min(2, Math.floor(p.y / 240)));
    const near = [lane - 1, lane, lane + 1].filter((l) => l >= 0 && l <= 2);
    e.special = {
      t: def.wind, dur: def.wind, launched: false, hold: 0,
      y: clampY(p.y, 110),
      xs: e.phase === 2 ? [p.x, p.x + 230] : [p.x],
      safe: near[Math.floor(g.rand() * near.length)],
    };
    g.addPopup(e.x - 60, e.y - e.r - 16, def.name, "#fde047", 1.5);
    g.emitEvent("warning");
    return true;
  }
  const s = e.special;
  if (!s.launched) {
    s.t -= dt;
    if (e.kind === "till") e.y += (s.y - e.y) * Math.min(1, 6 * dt);
    if (s.t <= 0) { s.launched = true; launch(g, e, s); }
    return true;
  }
  if (e.kind === "mid_voucher") { // the vortex pulls you in: fly against it
    const p = g.player;
    p.x = Math.min(ARENA_W - 340, p.x + 125 * dt);
    g.suction = { x: e.x - 60, y: e.y, t: 0.12 };
  }
  s.hold -= dt;
  if (s.hold <= 0) {
    e.special = null;
    e.specialCd = e.phase === 2 ? 5.2 : 6.8;
    e.fireTimer = Math.max(e.fireTimer || 0, 0.5);
  }
  return true;
}

function moveHazard(g, h, dt) {
  const k = h.age / h.life;
  h.rot += h.spin * dt;
  if (h.kind === "drawer") {
    const out = h.age < 0.42 ? 1 - Math.pow(1 - h.age / 0.42, 2) : h.age < 0.65 ? 1 : 1 - (h.age - 0.65) / 0.7;
    h.x = h.x0 + (100 - h.x0) * Math.max(0, out);
  } else if (h.kind === "bounce") {
    h.x += h.vx * dt; h.y += h.vy * dt;
    if ((h.y < h.r + 8 && h.vy < 0) || (h.y > ARENA_H - h.r - 8 && h.vy > 0)) { h.vy *= -1; g.screenShake = Math.max(g.screenShake, 5); }
  } else if (h.kind === "anchor") {
    h.y = h.age < 0.5 ? -70 + (ARENA_H + 10) * Math.pow(h.age / 0.5, 2) : h.age < 0.85 ? ARENA_H - 60 : ARENA_H - 60 - (ARENA_H + 20) * ((h.age - 0.85) / 0.85);
    if (!h.thud && h.age >= 0.5) { h.thud = true; g.screenShake = Math.max(g.screenShake, 14); g.spawnParticles(h.x, ARENA_H - 40, "#fde68a", 16, 220); }
  } else if (h.kind === "chain") {
    h.x = h.owner.x - 60 - h.age * 255;
    h.y = clampY(h.y0 + Math.sin(h.age * 2.1) * 130, 50);
  } else if (h.kind === "blade") {
    h.wait -= dt;
    if (h.wait > 0.75) { h.y += Math.sin(h.age * 5) * 0.4; h.x += (h.owner.x - 70 - h.x) * Math.min(1, 4 * dt); }
    else if (h.wait > 0) { if (h.lock == null) h.lock = clampY(g.player.y, 84); h.y += (h.lock - h.y) * Math.min(1, 14 * dt); }
    else { h.live = true; h.x -= 820 * dt; }
  } else if (h.kind === "suck") {
    h.x += h.vx * dt;
    h.y += (h.owner.y - h.y) * Math.max(0, (h.x - 560) / 900) * 3 * dt;
    if (h.x > h.owner.x - 70) h.dead = true;
  } else if (h.kind === "pizza") {
    const a = k * Math.PI * 2;
    h.x = (h.x0 + 130) / 2 + ((h.x0 - 130) / 2) * Math.cos(a);
    h.y = h.y0 + h.dir * 235 * Math.sin(a);
  } else if (h.kind === "book") {
    h.x += (h.tx - h.x) * Math.min(1, 4.2 * dt);
    h.y += (h.ty - h.y) * Math.min(1, 4.2 * dt);
    if (k >= 1) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        g.spawnEnemyBullet({ x: h.x, y: h.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, r: 6.5, color: "magenta", shape: "diamond" });
      }
      g.spawnParticles(h.x, h.y, "#fef3c7", 14, 180);
    }
  } else if (h.kind === "rose") {
    h.live = h.age > 1.0 && h.age < 1.75;
    h.r = h.age < 1.0 ? 12 + h.age * 8 : 50;
    h.rot = h.age * 2;
  }
}

export function stepHazards(g, dt) {
  const p = g.player;
  if (g.suction) { g.suction.t -= dt; if (g.suction.t <= 0) g.suction = null; }
  for (const b of g.blasts) b.age += dt;
  g.blasts = g.blasts.filter((b) => b.age < b.dur).slice(-24);
  for (const h of [...g.hazards]) {
    if (!g.hazards.includes(h)) continue; // removed by a stagger in this same step
    h.age += dt;
    if (h.age < 0) continue;
    moveHazard(g, h, dt);
    if (h.dead || h.age >= h.life || h.x < -90 || h.x > ARENA_W + 160 || !h.owner || h.owner.hp <= 0) {
      if (!(h.kind === "suck" && h.x < 0 && !h.dead && h.owner?.hp > 0)) { g.hazards.splice(g.hazards.indexOf(h), 1); continue; }
    }
    if (!h.live) continue;
    const lane = h.kind === "lane";
    const extra = p.shieldActive ? 34 : PLAYER_HITBOX_R;
    const hit = lane
      ? Math.abs(p.y - h.y) < h.halfH + PLAYER_HITBOX_R * 0.5 && p.x < h.owner.x - 40
      : Math.hypot(p.x - h.x, p.y - h.y) < h.r * 0.86 + extra;
    if (!hit || h.hitDone) continue;
    if (p.shieldActive) {
      h.hitDone = true;
      if (!h.parryable) { // plain blocks are only blocked
        g.emitEvent("shield_block");
        g.spawnParticles(h.x, h.y, "#38f2ff", 8, 180);
        g.hazards.splice(g.hazards.indexOf(h), 1);
        continue;
      }
      const owner = h.owner;
      const perfect = registerParry(g, lane ? p.x + 30 : h.x, lane ? p.y : h.y, { label: "PARRIED!", points: 3000 });
      parryCounter(g, p.x + 30, p.y, perfect, owner);
      // Blades and flowers come in numbers, so they need three parries (a perfect one counts double).
      const many = h.kind === "blade" || h.kind === "rose";
      owner.parryHits = (owner.parryHits || 0) + (perfect ? 2 : 1);
      g.hazards = g.hazards.filter((o) => o !== h);
      if (!many || owner.parryHits >= 3) { owner.parryHits = 0; stagger(g, owner, perfect ? 2.8 : 2.0); }
    } else if (p.invuln <= 0 && !g.godMode) {
      g._damagePlayer();
      return;
    }
  }
}

/** Distance from a future player position to special-attack danger (used by the dodge bot). */
export function specialClearance(g, px, py, t) {
  let best = 9999;
  for (const e of g.enemies) {
    const s = e.special;
    if (!s || s.launched) continue;
    if (e.kind === "till") best = Math.min(best, Math.abs(py - s.y) - 72);
    else if (e.kind === "mid_yacht") for (const x of s.xs) best = Math.min(best, Math.abs(px - x) - 72);
    else if (e.kind === "mid_sphinx") best = Math.min(best, 100 - Math.abs(py - (120 + s.safe * 240)));
    else if (e.kind === "mid_crypto") best = Math.min(best, Math.abs(py - s.y) - 40);
  }
  for (const h of g.hazards) {
    if (h.kind === "lane") best = Math.min(best, Math.abs(py - h.y) - h.halfH - 24);
    else if (h.kind === "drawer") best = Math.min(best, Math.abs(py - h.y) - 66);
    else if (h.kind === "anchor") best = Math.min(best, Math.abs(px - h.x) - 66);
    else if (h.kind === "blade" && h.lock != null && px < h.x) best = Math.min(best, Math.abs(py - h.lock) - 48);
    else if (h.kind === "book") best = Math.min(best, Math.hypot(px - h.tx, py - h.ty) - 84);
    else if (h.kind === "rose") best = Math.min(best, Math.hypot(px - h.x, py - h.y) - 80);
    else {
      let hx = h.x + (h.vx || 0) * t;
      let hy = h.y + (h.vy || 0) * t;
      const a = Math.max(0, h.age + t);
      if (h.kind === "chain") { hx = h.owner.x - 60 - a * 255; hy = clampY(h.y0 + Math.sin(a * 2.1) * 130, 50); }
      if (h.kind === "pizza") {
        const q = (a / h.life) * Math.PI * 2;
        hx = (h.x0 + 130) / 2 + ((h.x0 - 130) / 2) * Math.cos(q);
        hy = h.y0 + h.dir * 235 * Math.sin(q);
      }
      best = Math.min(best, Math.hypot(px - hx, py - hy) - h.r - 34);
    }
  }
  return best;
}
