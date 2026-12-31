/**
 * Level art added on top of the base renderer: long looping panoramas with parallax props,
 * per-level enemy sprites, special-attack objects and their warnings, blasts and weather.
 */
import { ARENA_H, ARENA_W } from "./constants.js";
import { enemySetKey, PARRY_CHARGE_MAX } from "./specials.js";

const PANO_W = 5040;
const PANO_TILES = 4;
const ROLES = ["swarmer", "bull", "shark", "vault", "carrier"];
const ROLE_SIZE = { swarmer: 92, bull: 124, shark: 136, vault: 150, carrier: 160 };
const FX = ["drawer", "coin", "anchor", "cork", "block", "stamp", "blade", "voucher", "pizza", "book", "star", "rose"];
const ATTACK_POSES = ["till", "mid_yacht", "mid_crypto", "mid_sphinx", "mid_seraph", "mid_voucher", "mid_franchise"];
const POSE_SIZE = { till: 236, mid_yacht: 262, mid_crypto: 236, mid_sphinx: 262, mid_seraph: 300, mid_voucher: 244, mid_franchise: 262 };
// Weather per zone
const WEATHER = { s2z1: "rain", s2z3: "bubbles", s4z2: "rain", s5z2: "embers", s1z3: "motes", s3z3: "motes", s3z1: "embers", s5z3: "motes", s4z1: "confetti" };

export function stageArtManifest(base) {
  const m = {};
  for (const s of ["s1", "s2", "s3", "s4", "s5"]) {
    for (let z = 1; z <= 3; z++) for (let i = 0; i < PANO_TILES; i++) m[`bg_${s}z${z}_${i}`] = `${base}/bg_${s}z${z}_${i}.webp`;
    for (let i = 0; i < 4; i++) m[`prop_${s}_${i}`] = `${base}/prop_${s}_${i}.webp`;
    if (s !== "s1") for (const r of ROLES) m[`en_${s}_${r}`] = `${base}/en_${s}_${r}.webp`;
  }
  for (const f of FX) m[`fx_${f}`] = `${base}/fx_${f}.webp`;
  for (const k of ATTACK_POSES) m[`${k}_atk`] = `${base}/${k}_atk.webp`;
  for (const e of ["end_1_statues", "end_2_union", "end_3_canteen", "end_4_tram", "end_5_boulder", "portrait_vera"]) m[e] = `${base}/${e}.webp`;
  return m;
}

function drawPano(ctx, A, key, offset, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const tw = PANO_W / PANO_TILES;
  const off = ((offset % PANO_W) + PANO_W) % PANO_W;
  for (let i = Math.floor(off / tw), x = i * tw - off; x < ARENA_W; i++, x += tw) {
    const img = A[`bg_${key}_${i % PANO_TILES}`];
    if (img) ctx.drawImage(img, Math.floor(x), 0, tw + 1, ARENA_H);
  }
  ctx.restore();
}

/** Scenery (darkened in the asset files) between the plate and the action. */
function drawProps(ctx, A, set, scroll) {
  const gap = 1180;
  const s = scroll * 0.85;
  for (let n = Math.floor(s / gap); n <= Math.floor((s + ARENA_W) / gap) + 1; n++) {
    const img = A[`prop_${set}_${((n % 4) + 4) % 4}`];
    if (!img) continue;
    const size = 250 + ((n * 37) % 3) * 50;
    const hang = set === "s1" ? n % 4 === 3 : set === "s2" && (n % 4 === 1 || n % 4 === 2);
    ctx.save();
    ctx.drawImage(img, n * gap - s + 160, hang ? -20 : ARENA_H - size + 18, size, size);
    ctx.restore();
  }
}

/** Fixed pseudo-random 0..1 per particle, so rain and dust do not line up in a grid. */
const scatter = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

function drawWeather(ctx, kind, state) {
  if (!kind) return;
  const t = state.tick / 60;
  ctx.save();
  if (kind === "rain") {
    ctx.strokeStyle = "rgba(165, 205, 235, 0.16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = (((scatter(i) * 1400 - t * 520) % 1400) + 1400) % 1400 - 40;
      const y = (scatter(i + 500) * 780 + t * (1000 + scatter(i + 900) * 300)) % 780 - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 11, y + 26);
    }
    ctx.stroke();
  } else {
    for (let i = 0; i < 34; i++) {
      const up = kind !== "confetti";
      const sp = 22 + (i % 5) * 13;
      const x = (((scatter(i) * 1340 - t * (60 + sp)) % 1340) + 1340) % 1340 - 30 + Math.sin(t * 1.3 + i) * 14;
      const y = up ? ARENA_H - ((scatter(i + 500) * 740 + t * sp) % 740) : (scatter(i + 500) * 740 + t * sp) % 740;
      const r = 1.2 + (i % 3) * 0.9;
      if (kind === "bubbles") {
        ctx.strokeStyle = "rgba(190, 200, 255, 0.28)";
        ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = kind === "embers" ? `rgba(255, ${140 + (i % 4) * 22}, 70, ${0.3 + 0.2 * Math.sin(t * 4 + i)})`
          : kind === "motes" ? "rgba(255, 225, 160, 0.2)" : `hsla(${(i * 47) % 360}, 70%, 72%, 0.3)`;
        ctx.fillRect(x, y, r * 1.6, r * 1.6);
      }
    }
  }
  ctx.restore();
}

/** Returns false until the panoramas are loaded, so the old plates stay as a fallback. */
export function drawStageBackdrop(ctx, A, state) {
  const set = enemySetKey(state);
  if (!A[`bg_${set}z1_0`]) return false;
  const zb = state.zoneBlend;
  const lo = Math.min(2, Math.floor(zb + 0.004));
  const k = Math.max(0, zb - lo);
  drawPano(ctx, A, `${set}z${lo + 1}`, state.scrollX * 0.42, 1);
  if (lo < 2 && k > 0.004) drawPano(ctx, A, `${set}z${lo + 2}`, state.scrollX * 0.42, k);
  // Orbitals edition keeps the hand-painted Nicker gouache panoramas clean & unobstructed!
  // Warm plum 1980s OVA lens vignette keeps bullets razor-legible over sunlit poster-color skies
  if (!drawStageBackdrop.vig) {
    const v = ctx.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.5, 290, ARENA_W * 0.5, ARENA_H * 0.5, 820);
    v.addColorStop(0, "rgba(28, 20, 48, 0.02)");
    v.addColorStop(1, "rgba(28, 20, 48, 0.34)");
    drawStageBackdrop.vig = v;
  }
  ctx.fillStyle = drawStageBackdrop.vig;
  ctx.fillRect(-40, -40, ARENA_W + 80, ARENA_H + 80);
  drawWeather(ctx, WEATHER[`${set}z${Math.round(zb) + 1}`], state);
  return true;
}

/** Level version of a regular enemy; false = draw the original Stage 1 sprite. */
export function drawStageEnemy(ctx, A, e, state, size = ROLE_SIZE[e.kind]) {
  const sheet = e.set && e.set !== "s1" ? A[`en_${e.set}_${e.kind}`] : null;
  if (!sheet || !size) return false;
  const cell = sheet.naturalHeight;
  const frame = Math.floor(state.tick * (e.kind === "swarmer" ? 0.2 : e.kind === "vault" ? 0.07 : 0.13) + (e.id || 0)) % 4;
  ctx.save();
  ctx.translate(e.x, e.y + Math.sin(state.tick * 0.09 + (e.id || 0)) * 2.5);
  ctx.rotate(e.tilt || 0);
  ctx.drawImage(sheet, frame * cell, 0, cell, cell, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

/** Attack pose of a mid-boss while its special runs; false = normal sprite. */
export function drawAttackPose(ctx, A, e, state) {
  const img = e.special ? A[`${e.kind}_atk`] : null;
  if (!img) return false;
  const s = POSE_SIZE[e.kind];
  const wind = e.special.launched ? 0 : 1 - e.special.t / e.special.dur;
  const shake = e.special.launched ? 0 : wind * 3;
  ctx.drawImage(img, e.x - s / 2 + Math.sin(state.tick * 2.3) * shake, e.y - s / 2 + Math.cos(state.tick * 2.9) * shake, s, s);
  return true;
}

function warnText(ctx, text, x, y, color = "#fde047") {
  ctx.font = "900 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawSpecialWarnings(ctx, A, state) {
  const blink = 0.5 + 0.5 * Math.sin(state.tick * 0.5);
  for (const e of state.enemies) {
    const s = e.special;
    if (e.stagger > 0) {
      for (let i = 0; i < 4; i++) {
        const a = state.tick * 0.09 + (i * Math.PI) / 2;
        if (A.fx_star) ctx.drawImage(A.fx_star, e.x + Math.cos(a) * 62 - 14, e.y - e.r - 16 + Math.sin(a) * 15 - 14, 28, 28);
      }
    }
    if (!s || s.launched) continue;
    const k = 1 - s.t / s.dur;
    ctx.save();
    if (e.kind === "till") {
      ctx.fillStyle = `rgba(250, 204, 21, ${0.1 + 0.16 * blink})`;
      ctx.fillRect(60, s.y - 46, e.x - 120, 92);
      warnText(ctx, "◀ ◀ ◀", 200 + (1 - k) * 400, s.y + 6);
    } else if (e.kind === "mid_yacht") {
      for (const x of s.xs) {
        ctx.fillStyle = `rgba(56, 242, 255, ${0.09 + 0.15 * blink})`;
        ctx.fillRect(x - 46, 0, 92, ARENA_H);
        warnText(ctx, "▼ ANCHOR ▼", x, 130, "#a5f3fc");
      }
    } else if (e.kind === "mid_sphinx") {
      for (let l = 0; l < 3; l++) {
        const safe = l === s.safe;
        ctx.fillStyle = safe ? "rgba(52, 211, 153, 0.12)" : `rgba(239, 68, 68, ${0.08 + 0.16 * blink * k})`;
        ctx.fillRect(0, l * 240 + 4, e.x - 90, 232);
        ctx.font = "900 64px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = safe ? "rgba(110, 231, 183, 0.8)" : "rgba(252, 165, 165, 0.75)";
        ctx.fillText(safe ? "AAA" : l === (s.safe + 1) % 3 ? "JUNK" : "CCC", 520, l * 240 + 142);
      }
    }
    ctx.restore();
  }
  const w = state.parryThrow;
  if (w) {
    const k = 1 - w.t / w.dur;
    const x = w.e.x - w.e.r * 0.6;
    ctx.save();
    ctx.translate(x, w.e.y);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 46 - 32 * k, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(k * 2);
    ctx.fillStyle = "#fffbeb";
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-1.5, 0, 3, 10 + 24 * k); }
    ctx.restore();
  }
}

export function drawHazards(ctx, A, state) {
  if (state.suction) {
    const { x, y } = state.suction;
    ctx.save();
    ctx.strokeStyle = "rgba(253, 186, 200, 0.28)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 16; i++) {
      const k = (i / 16 + state.tick * 0.016) % 1;
      const sy = ((i * 131) % 640) + 40;
      const px = x * k;
      const py = sy + (y - sy) * k * k;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 70, py + (y - sy) * k * 0.16); ctx.stroke();
    }
    ctx.restore();
  }
  const chain = state.hazards.filter((h) => h.kind === "chain" && h.age >= 0);
  if (chain.length > 1) {
    ctx.save();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.75)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    chain.forEach((h, i) => (i ? ctx.lineTo(h.x, h.y) : ctx.moveTo(h.x, h.y)));
    ctx.stroke();
    ctx.restore();
  }
  for (const h of state.hazards) {
    if (h.age < 0) continue;
    const img = A[`fx_${h.art}`];
    ctx.save();
    if (h.kind === "lane") {
      const k = h.age / h.life;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.5 * (1 - k)})`;
      ctx.fillRect(0, h.y - h.halfH - 20, h.owner.x - 60, h.halfH * 2 + 40);
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.translate(110 + i * 190, h.y - (k < 0.2 ? 60 * (1 - k * 5) : 0));
        ctx.rotate(-Math.PI / 2); // the stamp art faces left; turn it face down
        if (img) ctx.drawImage(img, -80, -80, 160, 160);
        ctx.restore();
      }
      ctx.restore();
      continue;
    }
    if (h.kind === "drawer") { // printed receipt trailing back to the till
      ctx.fillStyle = "#f8f4e6";
      ctx.fillRect(h.x + 20, h.y - 15, Math.max(0, h.x0 - h.x), 30);
      ctx.fillStyle = "rgba(30, 41, 59, 0.55)";
      for (let x = h.x + 34; x < h.x0; x += 22) ctx.fillRect(x, h.y - 8 + ((x | 0) % 3) * 4, 13, 2.5);
    } else if (h.kind === "anchor") {
      ctx.strokeStyle = "#d4a72c";
      ctx.lineWidth = 7;
      ctx.setLineDash([13, 6]);
      ctx.beginPath(); ctx.moveTo(h.x, -10); ctx.lineTo(h.x, h.y - 40); ctx.stroke();
      ctx.setLineDash([]);
    } else if (h.kind === "blade" && h.wait > 0 && h.lock != null) {
      ctx.fillStyle = `rgba(253, 224, 71, ${0.18 + 0.2 * Math.sin(state.tick * 0.6)})`;
      ctx.fillRect(0, h.lock - 3, h.x, 6);
    } else if (h.kind === "book") {
      ctx.strokeStyle = "rgba(252, 165, 165, 0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(h.tx, h.ty, 46 - 14 * (h.age / h.life), 0, Math.PI * 2); ctx.stroke();
    } else if (h.kind === "rose" && h.age < 1) {
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.4 + 0.5 * h.age})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(h.x, h.y, 50, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.translate(h.x, h.y);
    if (!(h.kind === "suck" && h.x < 0)) { // red spikes = it hurts; the pulse = it can be parried
      const pulse = h.parryable ? 1 + Math.sin(state.tick * 0.4) * 0.06 : 1;
      drawDangerEdge(ctx, h.r * 1.6 * pulse, h.gold ? SPIKES_GOLD : SPIKES_BOSS, state.tick * 0.02);
    }
    ctx.rotate(h.rot || 0);
    if (h.kind === "suck" && h.x < 0) { ctx.restore(); continue; }
    if (h.kind === "chain" && !h.gold) ctx.globalAlpha = 0.9;
    const d = h.r * (h.kind === "blade" ? 5 : h.kind === "chain" && !h.gold ? 2.2 : 2.5);
    if (img) ctx.drawImage(img, -d / 2, -d / 2, d, d);
    ctx.restore();
  }
  // Vouchers come from behind: warn at the left edge
  for (const h of state.hazards) if (h.kind === "suck" && h.x < 0) warnText(ctx, "▶ RETURN IT!", 74, h.y + 5, "#fda4af");
}

const SPIKES_BOSS = { spikes: 14, inner: 0.82, line: 0.05, disc: 0.7 };
const SPIKES_GOLD = { ...SPIKES_BOSS, line: 0.12, rim: "#ffe066" }; // the golden block is the one to hit back
const dangerSprites = new Map();
/**
 * The red, spiky edge under everything that costs a life. Pick-ups have a round, glowing ring instead,
 * so a player can tell them apart at a glance. Call it with the shot's centre at 0,0.
 * Each kind is drawn once on its own small canvas, because there can be hundreds of shots.
 */
export function drawDangerEdge(ctx, r, style, turn = 0) {
  let img = dangerSprites.get(style);
  if (!img) dangerSprites.set(style, (img = dangerSprite(style)));
  const size = r * 2 * DANGER_PAD;
  ctx.rotate(turn);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.rotate(-turn);
}

const DANGER_PAD = 1.15; // room for the rim outside the spikes
function dangerSprite({ spikes, inner, line = 0, disc = 0, rim = "#1c1430" }) { // line: the rim's width as a share of the radius
  const R = line || disc ? 128 : 48, c = document.createElement("canvas");
  c.width = c.height = Math.ceil(R * 2 * DANGER_PAD);
  const x = c.getContext("2d");
  x.translate(c.width / 2, c.height / 2);
  x.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i * Math.PI) / spikes, k = R * (i % 2 ? inner : 1);
    x.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  x.closePath();
  x.fillStyle = "#ff2b3d";
  x.fill();
  if (line) {
    x.strokeStyle = rim;
    x.lineWidth = R * line;
    x.lineJoin = "round";
    x.stroke();
  }
  if (disc) { // a dark middle, so red pictures stand out
    x.fillStyle = "#2b1233";
    x.beginPath();
    x.arc(0, 0, R * disc, 0, Math.PI * 2);
    x.fill();
  }
  return c;
}

/** Themed picture inside a parry shot. */
export function drawParryShotArt(ctx, A, b, state) {
  const img = b.art && A[`fx_${b.art}`];
  if (!img) return;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.sin(state.tick * 0.12) * 0.5);
  ctx.drawImage(img, -b.r * 1.4, -b.r * 1.4, b.r * 2.8, b.r * 2.8);
  ctx.restore();
}

export function drawBlasts(ctx, state) {
  ctx.save();
  for (const b of state.blasts) {
    const k = Math.min(1, b.age / b.dur);
    const r = b.r * (1 - Math.pow(1 - k, 3));
    ctx.globalAlpha = Math.max(0, 1 - k);
    if (b.kind === "fire") {
      // 1980s Kanada/Toriyama flat-cel layered fireball (deep-plum ink contour + coral + butter + cream!)
      ctx.fillStyle = "#ff5a4f";
      ctx.strokeStyle = "#1c1430";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(2, r * 0.72), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1, r * 0.46), 0, Math.PI * 2); ctx.fill();
      if (k < 0.45) {
        ctx.fillStyle = "#fffaf0";
        ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1, r * 0.24), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.strokeStyle = "#1c1430";
    ctx.lineWidth = (b.kind === "wave" ? 28 : b.kind === "parry" ? 12 : 7) * (1 - k) + 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = (b.kind === "wave" ? 22 : b.kind === "parry" ? 8 : 4.5) * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.stroke();
    if (b.kind === "parry") {
      ctx.strokeStyle = "#ffe066";
      ctx.lineWidth = 3.2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.2;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(a) * r * 0.55, b.y + Math.sin(a) * r * 0.55);
        ctx.lineTo(b.x + Math.cos(a) * r * 1.18, b.y + Math.sin(a) * r * 1.18);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Parry gauge under the ship, shown once it has something in it. */
export function drawParryGauge(ctx, state) {
  const p = state.player;
  if (state.mode !== "playing" || (!p.parryCharge && !(p.parryWindow > 0))) return;
  ctx.save();
  for (let i = 0; i < PARRY_CHARGE_MAX; i++) {
    ctx.fillStyle = i < p.parryCharge ? "#fde047" : "rgba(15, 23, 42, 0.7)";
    ctx.strokeStyle = "rgba(253, 224, 71, 0.8)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x + (i - 2) * 12, p.y + 56, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (p.parryWindow > 0) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, 54, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
