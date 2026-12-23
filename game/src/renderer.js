/**
 * 60fps HTML5 Canvas Renderer for Stage 01 v2:
 *   - 3-Zone seamless parallax backgrounds (Orbital Approach -> Midnight Wall Street -> Central Bank Vault)
 *     plus fast foreground silhouetted industrial gantry girders for blistering forward speed!
 *   - Living ship animation: flickering dynamic multi-layer afterburner plumes (boost/brake reactive!),
 *     natural hover bob, banking tilt, muzzle flashes, recoil, and smooth 8-frame cross-blended 2D morph!
 *   - All 5 distinct regular enemies + animated Mid-Boss (Invisible Hand) + animated Boss (Monopoly Baron)
 *   - Jaw-dropping leader-specific 2.1s Revolutionary Mega Bombs (Marx Star Nova + Hyper-Beams,
 *     Lenin Orator Lightning Lances, Mao 16-Funnel Sunburst Laser Barrage) + score-star vacuum!
 */

import { ARENA_H, ARENA_W, CRIMSON_PERKS, HAMMER_WEAPONS, MAX_COMRADES, MAX_POWER_LEVEL, MIN_ESCAPE_GAP_PX, PLAYER_HITBOX_R, PLAYER_MARGIN_Y, SICKLE_WEAPONS } from "./constants.js";
import {
  drawAttackPose,
  drawBlasts,
  drawHazards,
  drawParryGauge,
  drawParryShotArt,
  drawSpecialWarnings,
  drawStageBackdrop,
  drawStageEnemy,
  stageArtManifest,
} from "./stageart.js";
import { measureMaxVerticalEscapeGap } from "./engine.js";
import { enemySetKey } from "./specials.js";
import { getRadioComm } from "./story.js";

const BULLET_PALETTE = {
  lime:    { outer: "rgba(75, 227, 196, 0.34)", mid: "#4be3c4", core: "#f6fffb", ink: "#1c1430" },
  gold:    { outer: "rgba(255, 212, 71, 0.36)", mid: "#ffd447", core: "#fffdf0", ink: "#1c1430" },
  magenta: { outer: "rgba(255, 90, 128, 0.38)", mid: "#ff5a82", core: "#fff2f6", ink: "#1c1430" },
  cyan:    { outer: "rgba(86, 220, 255, 0.36)", mid: "#56dcff", core: "#f4fdff", ink: "#1c1430" },
};

const ORBITALS = {
  ink: "#1c1430",
  inkSoft: "#2d214a",
  cream: "#f4ecd6",
  creamShade: "#dfd1b2",
  creamHi: "#fffaf0",
  crt: "#1a132e",
  crtDeep: "#120d22",
  coral: "#ff5a4f",
  amber: "#ff9e2c",
  butter: "#ffe066",
  mint: "#4be3c4",
  sakura: "#ff6ca8",
  sky: "#56dcff",
};

const HAND_LEFT_FRAMES = [0, 1, 2, 3, 4, 3, 7];

// Orbitals look: flat cel shots (base, one hard shade, a flat translucent halo for readability)
const CEL_INK = "#1c1430";
const CEL_CREAM = "#fff3dc";
const CEL_SHOT = {
  lime: { base: "#6fe39a", shade: "#2f9e6e", halo: "rgba(111, 227, 154, 0.22)" },
  gold: { base: "#ffcc55", shade: "#d98a2b", halo: "rgba(255, 204, 85, 0.24)" },
  magenta: { base: "#ff6fae", shade: "#c2367a", halo: "rgba(255, 111, 174, 0.24)" },
  cyan: { base: "#6fdcff", shade: "#2f8fc4", halo: "rgba(111, 220, 255, 0.22)" },
};

/** Art look: "orbitals" (80s anime cels, assets/orbitals/) or "classic". ?look=classic sets it and is remembered. */
export const ART_LOOK = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get("look");
    if (q === "classic" || q === "orbitals") localStorage.setItem("du_look", q);
    return localStorage.getItem("du_look") === "classic" ? "classic" : "orbitals";
  } catch { return "orbitals"; }
})();

/** Stage background set: "cel" (assets/orbitals/) or "soft" (assets/bg-soft/). ?bg=soft sets it and is remembered. */
export const BG_SET = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get("bg");
    if (q === "cel" || q === "soft") localStorage.setItem("du_bgset", q);
    return localStorage.getItem("du_bgset") === "soft" ? "soft" : "cel";
  } catch { return "cel"; }
})();

/** Film grain tiles for the Orbitals look (made once). */
function makeGrain(n = 4, size = 256) {
  if (typeof document === "undefined") return [];
  return Array.from({ length: n }, (_, k) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const img = g.createImageData(size, size);
    let s = 1234567 + k * 7919;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const v = 128 + ((s >> 8) % 96) - 48;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  });
}

export class GameRenderer {
  constructor(canvas, assetBase = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    const metaBase = typeof document !== "undefined"
      ? document.querySelector('meta[name="asset-base"]')?.content || ""
      : "";
    this.assetBase = assetBase || metaBase || "assets";
    this.assetVer = typeof document !== "undefined"
      ? document.querySelector('meta[name="asset-ver"]')?.content || "local"
      : "local";
    this.assets = {};
    this.ready = false;
    this.look = ART_LOOK;
    this._grain = null;
    this.stars = Array.from({ length: 95 }, (_, i) => ({
      x: (i * 197) % ARENA_W,
      y: (i * 131 + 43) % ARENA_H,
      s: 1 + (i % 3),
      spd: 35 + (i % 5) * 32,
      alpha: 0.22 + (i % 5) * 0.14,
      twinkle: i * 1.7,
    }));
    this._filmReady = false;
    this._halationCanvas = null;
    // The browser can take the graphics card away and give it back: tiles painted once are blank then, so paint them again.
    canvas.addEventListener?.("contextrestored", () => { this._filmReady = false; this._grainPattern = null; this._grain = null; });
    this._halationCtx = null;
    this._grainCanvas = null;
  }

  _ensureOrbitalsFilmBuffers() {
    if (this._filmReady || typeof document === "undefined") return;
    this._filmReady = true;
    try {
      // Quarter-res optical halation buffer (warm 1980s 35mm celluloid bloom)
      const hc = document.createElement("canvas");
      hc.width = 320;
      hc.height = 180;
      this._halationCanvas = hc;
      this._halationCtx = hc.getContext("2d");

      // Pre-baked 160x160 35mm analog film grain tile (shifted on 12fps anime twos)
      const gc = document.createElement("canvas");
      gc.width = 160;
      gc.height = 160;
      const gctx = gc.getContext("2d");
      const img = gctx.createImageData(160, 160);
      const d = img.data;
      let seed = 19880416;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < d.length; i += 4) {
        const r = rand();
        if (r > 0.78) {
          // Warm cream celluloid highlight grain
          d[i] = 255; d[i + 1] = 242; d[i + 2] = 216; d[i + 3] = Math.floor((r - 0.78) * 140);
        } else if (r < 0.22) {
          // Soft plum shadow grain
          d[i] = 32; d[i + 1] = 20; d[i + 2] = 54; d[i + 3] = Math.floor((0.22 - r) * 150);
        } else {
          d[i + 3] = 0;
        }
      }
      gctx.putImageData(img, 0, 0);
      this._grainCanvas = gc;
    } catch {}
  }

  /** Signature 1980s 4-point optical lens star glint (Orbitals / Studio Massket sparkle) */
  _drawCelStarFlare(ctx, cx, cy, r, color = ORBITALS.butter, core = "#fffdf5", rot = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = r * 0.22;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : inner;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * 1980s 35mm Analog Film Pass (Orbitals look):
   *   1. Warm coral-amber optical halation (quarter-res blurred bright pass in screen blend)
   *   2. Delicate 12fps-stepped 35mm film grain (animated "on twos")
   *   3. Warm vintage plum corner vignette + hairline scanline sheen (readability-first!)
   */
  _applyOrbitalsFilmPass(ctx, tick = 0) {
    this._ensureOrbitalsFilmBuffers();
    const celTick = Math.floor(tick / 5); // 12 FPS vintage film cadence
    ctx.save();

    // 1. Warm 1980s optical halation glow (screen-blended quarter-res coral/cream bloom)
    if (this._halationCanvas && this._halationCtx && this.canvas) {
      const hctx = this._halationCtx;
      hctx.clearRect(0, 0, 320, 180);
      hctx.globalCompositeOperation = "source-over";
      hctx.globalAlpha = 1;
      hctx.filter = "brightness(1.08) saturate(1.22)";
      hctx.drawImage(this.canvas, 0, 0, 320, 180);
      hctx.filter = "none";
      // Warm coral-peach celluloid halation tint
      hctx.globalCompositeOperation = "source-atop";
      hctx.fillStyle = "rgba(255, 138, 101, 0.24)";
      hctx.fillRect(0, 0, 320, 180);

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.17;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this._halationCanvas, 0, 0, ARENA_W, ARENA_H);
      ctx.restore();
    }

    // 2. Stepped 12fps 35mm analog film grain
    if (this._grainCanvas) {
      const ox = (celTick * 53) % 160;
      const oy = (celTick * 37) % 160;
      ctx.save();
      ctx.globalAlpha = 0.32;
      const pat = (this._grainPattern ||= ctx.createPattern(this._grainCanvas, "repeat")); // once, not 60 times a second
      if (pat) {
        ctx.translate(-ox, -oy);
        ctx.fillStyle = pat;
        ctx.fillRect(ox, oy, ARENA_W + 160, ARENA_H + 160);
      }
      ctx.restore();
    }

    // 3. Soft warm-plum 35mm lens vignette (never pure black!)
    if (!this._orbitalsVig) {
      const vg = ctx.createRadialGradient(
        ARENA_W * 0.5, ARENA_H * 0.5, ARENA_H * 0.42,
        ARENA_W * 0.5, ARENA_H * 0.5, ARENA_W * 0.68
      );
      vg.addColorStop(0, "rgba(28, 20, 48, 0)");
      vg.addColorStop(0.78, "rgba(28, 20, 48, 0.08)");
      vg.addColorStop(1, "rgba(28, 20, 48, 0.34)");
      this._orbitalsVig = vg;
    }
    ctx.fillStyle = this._orbitalsVig;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // Subtle analog CRT scanline micro-texture (delicate, zero blur)
    // (one path, one fill: the same pixels as 180 separate rectangles)
    if (!this._scanlines) {
      this._scanlines = new Path2D();
      for (let y = 0; y < ARENA_H; y += 4) this._scanlines.rect(0, y, ARENA_W, 1);
    }
    ctx.fillStyle = "rgba(28, 20, 48, 0.045)";
    ctx.fill(this._scanlines);

    ctx.restore();
  }

  async _fetchBlobWithRetry(url, cache, retries = 4) {
    if (cache) {
      try {
        const hit = await cache.match(url);
        if (hit && hit.ok) return await hit.blob();
      } catch {}
    }
    let lastErr = null;
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const res = await fetch(url, { cache: "force-cache" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (cache) {
          try { await cache.put(url, res.clone()); } catch {}
        }
        return await res.blob();
      } catch (e) {
        lastErr = e;
        if (attempt < retries - 1) {
          await new Promise((r) => setTimeout(r, 350 * Math.pow(2, attempt)));
        }
      }
    }
    throw lastErr || new Error(`Failed to fetch ${url}`);
  }

  async loadAssets(onProgress = null) {
    const useCacheFetch = typeof window !== "undefined" && window.location?.protocol !== "file:" && typeof fetch === "function";
    let cache = null;
    if (useCacheFetch && typeof caches !== "undefined") {
      try { cache = await caches.open(`defending-utopia-${this.assetVer}`); } catch {}
    }
    const manifest = {
      // Load Opening Intro & Stage 1 immediately first for instant startup!
      portrait_narrator: `${this.assetBase}/portrait_narrator.webp`,
      intro_01_utopia: `${this.assetBase}/intro_01_utopia.webp`,
      intro_02_invasion: `${this.assetBase}/intro_02_invasion.webp`,
      intro_03_germany_marx: `${this.assetBase}/intro_03_germany_marx.webp`,
      intro_04_russia_lenin: `${this.assetBase}/intro_04_russia_lenin.webp`,
      intro_05_china_mao: `${this.assetBase}/intro_05_china_mao.webp`,
      intro_06_japan_mechas: `${this.assetBase}/intro_06_japan_mechas.webp`,
      bg_orbit: `${this.assetBase}/bg_zone1_orbit.webp`,
      bg_skyline: `${this.assetBase}/stage_backdrop_r2.webp`,
      bg_vault: `${this.assetBase}/bg_zone3_vault.webp`,
      marx_sheet: `${this.assetBase}/marx_2d_spritesheet_8f.png`,
      lenin_sheet: `${this.assetBase}/lenin_2d_spritesheet_8f.png`,
      mao_sheet: `${this.assetBase}/mao_2d_spritesheet_8f.png`,
      rosa_sheet: `${this.assetBase}/rosa_2d_spritesheet_8f.png`,
      camus_sheet: `${this.assetBase}/camus_2d_spritesheet_8f.png`,
      trotsky_sheet: `${this.assetBase}/trotsky_2d_spritesheet_8f.png`,
      marx_robot: `${this.assetBase}/marx_robot_r2.png`,
      lenin_robot: `${this.assetBase}/lenin_robot_r2.png`,
      mao_robot: `${this.assetBase}/mao_robot_r2.png`,
      rosa_robot: `${this.assetBase}/rosa_robot.png`,
      revolution_robot: `${this.assetBase}/revolution_robot.png`,
      pickup_power_marx: `${this.assetBase}/pickup_power_marx.png`,
      pickup_power_lenin: `${this.assetBase}/pickup_power_lenin.png`,
      pickup_power_mao: `${this.assetBase}/pickup_power_mao.png`,
      pickup_comrade: `${this.assetBase}/pickup_comrade.png`,
      pickup_hammer: `${this.assetBase}/pickup_hammer.png`,
      pickup_sickle: `${this.assetBase}/pickup_sickle.png`,
      pickup_propaganda: `${this.assetBase}/pickup_propaganda.png`,
      pickup_intervention: `${this.assetBase}/pickup_intervention.png`,
      pickup_perk: `${this.assetBase}/pickup_perk.png`,
      bull_sheet: `${this.assetBase}/bull_spritesheet_4f.png`,
      swarmer: `${this.assetBase}/enemy_ticker_swarmer.png`,
      vault: `${this.assetBase}/enemy_vault_turret.png`,
      shark: `${this.assetBase}/enemy_loan_shark.png`,
      carrier: `${this.assetBase}/enemy_gold_carrier.png`,
      till: `${this.assetBase}/company_till.png`,
      hand_sheet: `${this.assetBase}/hand_spritesheet_8f.png`,
      mid_yacht: `${this.assetBase}/mid_yacht.png`,
      mid_crypto: `${this.assetBase}/mid_crypto.png`,
      mid_sphinx: `${this.assetBase}/mid_sphinx.png`,
      mid_seraph: `${this.assetBase}/mid_seraph.png`,
      mid_voucher: `${this.assetBase}/mid_voucher.png`,
      mid_franchise: `${this.assetBase}/mid_franchise.png`,
      baron_sheet: `${this.assetBase}/baron_spritesheet_8f.png`,
      portrait_marx: `${this.assetBase}/portrait_marx.webp`,
      portrait_lenin: `${this.assetBase}/portrait_lenin.webp`,
      portrait_mao: `${this.assetBase}/portrait_mao.webp`,
      portrait_rosa: `${this.assetBase}/portrait_rosa.webp`,
      portrait_trotsky: `${this.assetBase}/portrait_trotsky.webp`,
      portrait_camus: `${this.assetBase}/portrait_camus.webp`,
      portrait_baron: `${this.assetBase}/portrait_baron.webp`,
      portrait_hydra: `${this.assetBase}/portrait_hydra.webp`,
      portrait_leviathan: `${this.assetBase}/portrait_leviathan.webp`,
      portrait_reformist: `${this.assetBase}/portrait_reformist.webp`,
      scene_launch: `${this.assetBase}/scene_launch.webp`,
      scene_midboss: `${this.assetBase}/scene_midboss.webp`,
      scene_boss_intro: `${this.assetBase}/scene_boss_intro.webp`,
      scene_victory: `${this.assetBase}/scene_victory.webp`,
      bg_s2_ocean: `${this.assetBase}/bg_s2_ocean.webp`,
      bg_s2_fortress: `${this.assetBase}/bg_s2_fortress.webp`,
      bg_s3_stratosphere: `${this.assetBase}/bg_s3_stratosphere.webp`,
      bg_s3_fleet: `${this.assetBase}/bg_s3_fleet.webp`,
      bg_s3_throne: `${this.assetBase}/bg_s3_throne.webp`,
      bg_s4_plaza: `${this.assetBase}/bg_s4_plaza.webp`,
      bg_s4_palace: `${this.assetBase}/bg_s4_palace.webp`,
      hydra_sheet: `${this.assetBase}/boss_hydra_8f.png`,
      leviathan_sheet: `${this.assetBase}/boss_leviathan_8f.png`,
      reformist_sheet: `${this.assetBase}/boss_reformist_8f.png`,
      scene_s2_intro: `${this.assetBase}/scene_s2_intro.webp`,
      scene_s2_boss: `${this.assetBase}/scene_s2_boss.webp`,
      scene_s3_intro: `${this.assetBase}/scene_s3_intro.webp`,
      scene_s3_boss: `${this.assetBase}/scene_s3_boss.webp`,
      scene_s3_ending: `${this.assetBase}/scene_s3_ending.webp`,
      scene_s4_intro: `${this.assetBase}/scene_s4_intro.webp`,
      scene_s4_boss: `${this.assetBase}/scene_s4_boss.webp`,
      scene_s4_ending: `${this.assetBase}/scene_s4_ending.webp`,
      scene_ngplus_teaser: `${this.assetBase}/scene_ngplus_teaser.webp`,
      scene_s4_counter_ending: `${this.assetBase}/scene_s4_counter_ending.webp`,
      outro_01_celebration: `${this.assetBase}/outro_01_celebration.webp`,
      outro_02_epilogue: `${this.assetBase}/outro_02_epilogue.webp`,
      ...stageArtManifest(this.assetBase),
    };
    // Orbitals look: every file that has a restyled copy is loaded from assets/orbitals/ instead
    if (this.look === "orbitals") {
      try {
        const res = await fetch(`${this.assetBase}/orbitals/list.json`, { cache: "no-cache" });
        const files = new Set(res.ok ? await res.json() : []);
        for (const [key, url] of Object.entries(manifest)) {
          const file = url.slice(this.assetBase.length + 1);
          if (files.has(file)) manifest[key] = `${this.assetBase}/orbitals/${file}`;
        }
        if (!files.size) this.look = "classic";
      } catch { this.look = "classic"; }
    }
    // The Soft set replaces every stage background it has a copy of
    if (BG_SET === "soft") {
      try {
        const res = await fetch(`${this.assetBase}/bg-soft/list.json`, { cache: "no-cache" });
        const files = new Set(res.ok ? await res.json() : []);
        for (const [key, url] of Object.entries(manifest)) {
          const file = url.split("/").pop();
          if (key.startsWith("bg_") && files.has(file)) manifest[key] = `${this.assetBase}/bg-soft/${file}`;
        }
      } catch {}
    }
    const entries = Object.entries(manifest);
    const total = entries.length;
    let loaded = 0;
    const report = () => onProgress?.(loaded, total);
    report();

    const loadOne = async ([key, url]) => {
      if (useCacheFetch) {
        try {
          const blob = await this._fetchBlobWithRetry(url, cache, 4);
          const blobUrl = URL.createObjectURL(blob);
          await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => { this.assets[key] = img; resolve(); };
            img.onerror = () => { console.warn("Image decode failed:", url); resolve(); };
            img.src = blobUrl;
          });
          loaded++;
          report();
          return;
        } catch (e) {
          console.warn("Cached fetch failed, falling back to Image():", url, e);
        }
      }
      await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => { this.assets[key] = img; resolve(); };
        img.onerror = () => { console.warn("Missing asset:", url); resolve(); };
        img.src = url;
      });
      loaded++;
      report();
    };

    // Fetch in smooth batches of 8 so unstable links never drop connections!
    const concurrency = 8;
    let cursor = 0;
    const workers = Array.from({ length: concurrency }, async () => {
      while (cursor < entries.length) {
        const idx = cursor++;
        await loadOne(entries[idx]);
      }
    });
    await Promise.all(workers);
    this.ready = true;
  }

  render(state, { showDebug = false, focusHeld = false } = {}) {
    if (state.currentSquad) this._squadRobot(state.leaderId, state.currentSquad()); // fetch this stage's robot early
    const ctx = this.ctx;
    ctx.save();

    if (state.screenShake > 0.2) {
      const sx = Math.sin(state.tick * 1.9) * state.screenShake * 0.65;
      const sy = Math.cos(state.tick * 2.3) * state.screenShake * 0.65;
      ctx.translate(sx, sy);
    }

    this._drawMultiZoneBackdrop(ctx, state);
    drawSpecialWarnings(ctx, this.assets, state);
    this._drawLasers(ctx, state);
    this._drawPickups(ctx, state);
    this._drawScoreStars(ctx, state);
    this._drawPlayerBullets(ctx, state);
    this._drawGreedTelegraph(ctx, state);
    this._drawEnemies(ctx, state);
    this._drawConvertedAllies(ctx, state);
    const inGattaiVideo = Boolean(state.revolutionRobot && state.revolutionRobot.elapsed < state.revolutionRobot.dockDur);
    this._drawWingmen(ctx, state);
    this._drawPlayer(ctx, state, focusHeld || showDebug);
    if (!inGattaiVideo) this._drawRevolutionRobot(ctx, state);
    this._drawActiveBombFX(ctx, state);
    this._drawPropagandaFX(ctx, state);
    this._drawParticles(ctx, state);
    this._drawPlayerHitDramatics(ctx, state);
    drawBlasts(ctx, state);
    drawHazards(ctx, this.assets, state);
    this._drawEnemyBullets(ctx, state);
    drawParryGauge(ctx, state);
    this._drawPopups(ctx, state);
    if (!this.assets.bg_s1z1_0) this._drawForegroundGirders(ctx, state);
    if (showDebug) this._drawDebugOverlay(ctx, state);
    this._drawRadioComm(ctx, state);
    this._drawSongToast(ctx);
    this._drawHUD(ctx, state);
    this._drawBanner(ctx, state);
    if (inGattaiVideo) this._drawRevolutionRobot(ctx, state);

    ctx.restore();
    if (this.look === "orbitals") this._applyOrbitalsFilmPass(ctx, state.tick);
  }

  /** 80s anime film over the battle (not the HUD): navy blacks, warm/cool cel grade, vignette, grain at 12 fps. */
  _drawFilmLook(ctx, state) {
    const W = ARENA_W, H = ARENA_H;
    ctx.save();
    ctx.globalCompositeOperation = "lighten";
    ctx.fillStyle = "rgb(16, 20, 44)";
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.globalCompositeOperation = "soft-light";
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(70, 104, 190, 0.55)");
    g.addColorStop(0.55, "rgba(120, 120, 150, 0.25)");
    g.addColorStop(1, "rgba(236, 168, 120, 0.5)");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.globalCompositeOperation = "source-over";
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.72);
    v.addColorStop(0, "rgba(8, 10, 28, 0)");
    v.addColorStop(1, "rgba(8, 10, 28, 0.42)");
    ctx.fillStyle = v;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    if (!this._grain) this._grain = makeGrain();
    const tile = this._grain[Math.floor(state.tick / 5) % this._grain.length];
    if (tile) {
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = ctx.createPattern(tile, "repeat");
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
    ctx.restore();
  }

  _drawTiledLayer(ctx, img, speedMul, scrollX, alpha = 1) {
    if (!img || !img.complete || !img.naturalWidth || alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const raw = scrollX * speedMul;
    const tileIdx = Math.floor(raw / ARENA_W);
    const offset = raw - tileIdx * ARENA_W;
    // Mirror every odd tile horizontally for 100% seamless zero-seam panoramic scrolling!
    for (let k = 0; k < 2; k++) {
      const idx = tileIdx + k;
      const x = k * ARENA_W - offset;
      ctx.save();
      if (idx % 2 === 1) {
        ctx.translate(x + ARENA_W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, ARENA_W, ARENA_H);
      } else {
        ctx.drawImage(img, x, 0, ARENA_W, ARENA_H);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawMultiZoneBackdrop(ctx, state) {
    ctx.fillStyle = "#070914";
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    if (drawStageBackdrop(ctx, this.assets, state)) return;

    // Fallback: the single mirrored plates, seamless 3-zone progression per stage (each stage has its own 3 panoramic worlds!)
    const bgs = state.stage?.zoneBgs || ["bg_orbit", "bg_skyline", "bg_vault"];
    const bg0 = this.assets[bgs[0]] || this.assets.bg_orbit;
    const bg1 = this.assets[bgs[1]] || this.assets.bg_skyline;
    const bg2 = this.assets[bgs[2]] || this.assets.bg_vault;
    const zb = state.zoneBlend;
    if (zb < 1.0) {
      this._drawTiledLayer(ctx, bg0, 0.28, state.scrollX, 1.0);
      if (zb > 0.01) this._drawTiledLayer(ctx, bg1, 0.45, state.scrollX, zb);
    } else {
      const k = Math.min(1, zb - 1.0);
      this._drawTiledLayer(ctx, bg1, 0.45, state.scrollX, 1.0);
      if (k > 0.01) this._drawTiledLayer(ctx, bg2, 0.52, state.scrollX, k);
    }

    // Subtle atmospheric contrast veil keeps bright bullets crisp without hiding the skyline art
    ctx.fillStyle = "rgba(6, 9, 20, 0.11)";
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // Mid-parallax streaming speed-lines & cosmic star dust
    for (const st of this.stars) {
      const x = ((st.x - state.scrollX * (st.spd / 75)) % ARENA_W + ARENA_W) % ARENA_W;
      ctx.fillStyle = `rgba(210, 232, 255, ${st.alpha})`;
      ctx.fillRect(x, st.y, st.s * 2.2, st.s * 0.85);
    }

    // Subtle distant floating golden ticker-data streaks in Zone 2
    if (zb > 0.4 && zb < 1.7) {
      const a = Math.min(1, Math.min((zb - 0.4) / 0.4, (1.7 - zb) / 0.4)) * 0.14;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 220, 180, ${a})`;
      ctx.lineWidth = 1.5;
      const off = (state.scrollX * 0.9) % 240;
      for (let row = 0; row < 2; row++) {
        const baseY = 180 + row * 360;
        ctx.beginPath();
        for (let x = -240; x <= ARENA_W + 240; x += 48) {
          const y = baseY + Math.sin((x + off) * 0.02 + row) * 18;
          if (x === -240) ctx.moveTo(x - off % 48, y);
          else ctx.lineTo(x - off % 48, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Zone 3 Mid-ground Giant Spinning Brass Clockwork Gears!
    if (zb > 1.25) {
      const ga = Math.min(1, (zb - 1.25) / 0.55) * 0.28;
      ctx.save();
      ctx.globalAlpha = ga;
      const gears = [
        { x: 240, y: 560, r: 190, teeth: 14, dir: 1 },
        { x: 540, y: 180, r: 145, teeth: 12, dir: -1 },
        { x: 960, y: 510, r: 225, teeth: 16, dir: 1 },
      ];
      for (const g of gears) {
        const gx = ((g.x - state.scrollX * 0.65) % (ARENA_W + 460) + (ARENA_W + 460)) % (ARENA_W + 460) - 230;
        ctx.save();
        ctx.translate(gx, g.y);
        ctx.rotate(state.tick * 0.005 * g.dir);
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 0, g.r * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 6;
        for (let i = 0; i < g.teeth; i++) {
          const ang = (i * Math.PI * 2) / g.teeth;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * g.r * 0.78, Math.sin(ang) * g.r * 0.78);
          ctx.lineTo(Math.cos(ang) * g.r, Math.sin(ang) * g.r);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  _drawForegroundGirders(ctx, state) {
    // Fast-scrolling dark silhouetted industrial floor girders at bottom edge for real Einhander speed feel!
    const spacing = 360;
    const off = (state.scrollX * 2.6) % spacing;
    ctx.save();
    ctx.fillStyle = "rgba(5, 7, 15, 0.72)";
    ctx.fillRect(0, ARENA_H - 14, ARENA_W, 14);
    for (let x = -spacing; x < ARENA_W + spacing; x += spacing) {
      const gx = x - off;
      ctx.fillStyle = "rgba(8, 12, 24, 0.78)";
      ctx.beginPath();
      ctx.moveTo(gx, ARENA_H);
      ctx.lineTo(gx + 22, ARENA_H - 46);
      ctx.lineTo(gx + 54, ARENA_H - 46);
      ctx.lineTo(gx + 76, ARENA_H);
      ctx.closePath();
      ctx.fill();
      // Tiny amber aviation beacon atop each girder
      ctx.fillStyle = "rgba(251, 191, 36, 0.65)";
      ctx.fillRect(gx + 34, ARENA_H - 49, 8, 3);
    }
    ctx.restore();
  }

  _drawSpriteFrame(ctx, sheet, frameIdx, totalFrames, cx, cy, drawSize, alpha = 1, rot = 0) {
    if (!sheet || !sheet.complete || !sheet.naturalWidth) return;
    const fw = sheet.width / totalFrames;
    const fh = sheet.height;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(sheet, frameIdx * fw, 0, fw, fh, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
  }

  _drawDynamicThrusterFlame(ctx, x, y, len, width, outerCol, coreCol, angleRad = Math.PI) {
    // 1980s Orbitals flat 2-tone hand-inked cel thruster tongue (crisp deep-plum ink contour!)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    // Outer cel flame body with hand-inked deep-plum outline
    ctx.fillStyle = outerCol;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.54);
    ctx.lineTo(len * 0.42, -width * 0.36);
    ctx.lineTo(len * 0.34, -width * 0.16);
    ctx.lineTo(len, 0);
    ctx.lineTo(len * 0.34, width * 0.16);
    ctx.lineTo(len * 0.42, width * 0.36);
    ctx.lineTo(0, width * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp flat inner warm-cream / butter-yellow cel core
    ctx.fillStyle = coreCol || ORBITALS.creamHi;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.28);
    ctx.lineTo(len * 0.58, 0);
    ctx.lineTo(0, width * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawPlayer(ctx, state, showHitbox) {
    const p = state.player;
    const L = state.leader;
    // When combined into the Revolution Robot, _drawRevolutionRobot renders the giant united super-mecha!
    if (state.revolutionRobot && state.revolutionRobot.elapsed >= state.revolutionRobot.dockDur && state.revolutionRobot.elapsed <= state.revolutionRobot.dockDur + state.revolutionRobot.fireDur) {
      return;
    }
    const sheet = this.assets[`${state.leaderId}_sheet`];
    const blinking = p.invuln > 0 && Math.floor(state.tick / 3) % 2 === 0;
    const baseAlpha = blinking ? 0.55 : 1.0;

    // Natural living flight bob stepped "on twos" (12fps vintage anime cadence) + firing recoil!
    const celTick = Math.floor(state.tick / 5);
    const bobY = Math.sin(Math.floor(p.hoverPhase * 2.4) / 2.4) * (p.morph < 0.5 ? 2.8 : 4.4);
    const drawX = p.x - p.recoil;
    const drawY = p.y + bobY;

    const exactFrame = p.morph * 7.0;
    const f0 = Math.min(7, Math.floor(exactFrame));
    const f1 = Math.min(7, f0 + 1);
    const frac = exactFrame - f0;
    const isMorphing = p.morph > 0.01 && p.morph < 0.99;

    const drawSize = 114 + p.morph * 22;
    const tilt = p.bank * (0.16 * (1 - p.morph) + 0.06 * p.morph);

    // LIVE STEPPED 12FPS CEL AFTERBURNER PLUMES (reacts to boost/brake!)
    const flicker = 0.84 + 0.30 * Math.sin(celTick * 2.3) * Math.cos(celTick * 1.4);
    const boostScale = Math.max(0.55, 1.0 + p.thrust * 0.65);
    if (p.morph < 0.45) {
      for (const [jx, jy] of L.planeJets) {
        const len = (36 + p.power * 4) * boostScale * flicker;
        this._drawDynamicThrusterFlame(ctx, drawX + jx, drawY + jy, len, 13 * boostScale, ORBITALS.mint, ORBITALS.creamHi, Math.PI + tilt * 0.5);
      }
    } else if (p.morph > 0.55) {
      for (const [jx, jy] of L.robotJets) {
        const len = 30 * (0.88 + 0.26 * Math.sin(celTick * 2.1 + jx));
        this._drawDynamicThrusterFlame(ctx, drawX + jx, drawY + jy, len, 11, ORBITALS.mint, ORBITALS.creamHi, Math.PI * 0.68);
      }
    }

    // Transformation aura & trailing ghost silhouette
    if (isMorphing) {
      const pulse = Math.sin(p.morph * Math.PI);
      ctx.save();
      ctx.strokeStyle = L.glow;
      ctx.globalAlpha = 0.72 * pulse;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(drawX, drawY, 44 + (1 - pulse) * 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      this._drawSpriteFrame(ctx, sheet, f0, 8, drawX - 15, drawY, drawSize * 1.05, 0.30 * pulse, tilt);
    }

    if (sheet) {
      if (f0 === f1 || frac < 0.02) {
        this._drawSpriteFrame(ctx, sheet, f0, 8, drawX, drawY, drawSize, baseAlpha, tilt);
      } else {
        this._drawSpriteFrame(ctx, sheet, f0, 8, drawX, drawY, drawSize, baseAlpha * (1 - frac * 0.72), tilt);
        this._drawSpriteFrame(ctx, sheet, f1, 8, drawX, drawY, drawSize, baseAlpha * Math.min(1, frac * 1.15), tilt);
      }
    }

    // Crisp 1980s 4-point optical cel star muzzle flash on every shot!
    if (p.muzzleFlash > 0) {
      const mf = p.muzzleFlash / 0.065;
      ctx.save();
      ctx.globalAlpha = Math.min(1, mf * 0.95);
      this._drawCelStarFlare(ctx, drawX + 48, drawY, 20 * mf, ORBITALS.butter, ORBITALS.creamHi, (celTick % 2) * 0.38);
      ctx.restore();
    }

    // Hold-A Comrade Combine Charge Ring (fills up over 0.45s when holding Comrade with >=3 slots!)
    if (p.comradeHoldTimer > 0.06 && !state.revolutionRobot) {
      const canUnite = p.bombs >= 3;
      const k = Math.min(1, p.comradeHoldTimer / (canUnite ? 0.45 : 0.35));
      ctx.save();
      ctx.strokeStyle = canUnite ? "#fde047" : "#fb7185";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 58, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * k);
      ctx.stroke();
      ctx.fillStyle = canUnite ? "#ffe49c" : "#fda4af";
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(canUnite ? "UNITING..." : `NEED 3 SLOTS (${p.bombs}/3)`, p.x, p.y - 64);
      ctx.restore();
    }

    // Leader-Specific Fast-Rotating Shield (B / V button)!
    if (p.shieldActive) {
      this._drawLeaderShield(ctx, state, p);
    }

    // Compact live Weapon Energy mini-gauge under ship whenever draining or recharging!
    const enPct = Math.max(0, Math.min(1, (p.energy ?? 100) / (p.maxEnergy || 100)));
    if (enPct < 0.96 || p.energyDepleted) {
      const gw = 54;
      const gx = p.x - gw * 0.5;
      const gy = p.y + 44;
      ctx.save();
      ctx.fillStyle = "rgba(5, 9, 20, 0.8)";
      ctx.fillRect(gx - 1, gy - 1, gw + 2, 7);
      ctx.fillStyle = p.energyDepleted ? "#ef4444" : enPct < 0.25 ? "#f59e0b" : "#38f2ff";
      ctx.fillRect(gx, gy, gw * enPct, 5);
      ctx.restore();
    }

    // Aegis Surge golden invincibility aura
    if (p.aegisTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 44 + Math.sin(state.tick * 0.4) * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Core hitbox ring only when Debug / Escape-Gap Guide is explicitly enabled (clean spacecraft in normal play!)
    if (showHitbox) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_HITBOX_R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 46, 99, 0.32)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ff2e63";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 32, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 242, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** Crisp golden-crimson Hammer & Sickle symbol helper (Marx shield & Revolution Robot beam!) */
  _drawHammerSickle(ctx, cx, cy, r, fill = "#fde047", stroke = "#991b1b") {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = stroke;
    ctx.lineWidth = r * 0.42;
    ctx.beginPath();
    ctx.arc(r * 0.05, -r * 0.05, r * 0.62, -Math.PI * 0.72, Math.PI * 0.62);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    ctx.arc(r * 0.05, -r * 0.05, r * 0.62, -Math.PI * 0.72, Math.PI * 0.62);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, r * 0.42);
    ctx.lineTo(-r * 0.62, r * 0.78);
    ctx.stroke();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = r * 0.36;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.34);
    ctx.lineTo(r * 0.66, r * 0.66);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = r * 0.20;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.34);
    ctx.lineTo(r * 0.66, r * 0.66);
    ctx.stroke();
    ctx.save();
    ctx.translate(-r * 0.34, -r * 0.34);
    ctx.rotate(-Math.PI * 0.25);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, r * 0.10);
    ctx.fillRect(-r * 0.38, -r * 0.16, r * 0.76, r * 0.32);
    ctx.strokeRect(-r * 0.38, -r * 0.16, r * 0.76, r * 0.32);
    ctx.restore();
    ctx.restore();
  }

  /** Crisp miniature Red Army Soldier icon (orbiting phalanx for Lenin's shield!) */
  _drawRedArmySoldier(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "rgba(180, 28, 28, 0.78)";
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pointed Budenovka helmet + red star
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.78);
    ctx.lineTo(s * 0.34, -s * 0.34);
    ctx.lineTo(-s * 0.34, -s * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-s * 0.09, -s * 0.56, s * 0.18, s * 0.14);
    // Head
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -s * 0.22, s * 0.20, 0, Math.PI * 2);
    ctx.fill();
    // Greatcoat torso + gold belt
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, 0);
    ctx.lineTo(s * 0.32, 0);
    ctx.lineTo(s * 0.42, s * 0.62);
    ctx.lineTo(-s * 0.42, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-s * 0.34, s * 0.24, s * 0.68, s * 0.10);
    // Bayonet rifle held diagonally forward!
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-s * 0.30, s * 0.42);
    ctx.lineTo(s * 0.64, -s * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  /** IRON CURTAIN: Heavy riveted Soviet steel blast-wall barrier + Leader-specific rotating emblems! */
  _drawLeaderShield(ctx, state, p) {
    const lid = state.leaderId;
    const t = p.shieldFxPhase;
    const pulse = 0.78 + 0.22 * Math.sin(t * 2.5);
    const orbitR = 52 + Math.sin(t * 3.2) * 2;

    // Universal IRON CURTAIN armored octagonal riveted blast-wall ring + crimson-iron steel plates!
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-t * 0.42);
    const sides = 8;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      const vx = Math.cos(a) * (orbitR + 5);
      const vy = Math.sin(a) * (orbitR + 5);
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(30, 41, 59, ${0.24 * pulse})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(148, 163, 184, ${0.90 * pulse})`;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(220, 38, 38, ${0.82 * pulse})`;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Heavy steel rivet bolts at every corner of the Iron Curtain!
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (orbitR + 5), Math.sin(a) * (orbitR + 5), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (lid === "marx") {
      // KARL MARX: Fast-rotating ring of glowing golden-crimson Hammer & Sickle symbols!
      const nSym = 6;
      const spin = t * 1.45;
      for (let i = 0; i < nSym; i++) {
        const a = spin + (i * Math.PI * 2) / nSym;
        this._drawHammerSickle(ctx, p.x + Math.cos(a) * orbitR, p.y + Math.sin(a) * orbitR, 13.5, "#fde047", "#991b1b");
      }
    } else if (lid === "lenin") {
      // VLADIMIR LENIN: Fast-rotating phalanx of heroic Red Army Soldiers guarding the Iron Curtain!
      const nSoldiers = 6;
      const spin = t * 1.35;
      for (let i = 0; i < nSoldiers; i++) {
        const a = spin + (i * Math.PI * 2) / nSoldiers;
        this._drawRedArmySoldier(ctx, p.x + Math.cos(a) * orbitR, p.y + Math.sin(a) * orbitR, 13.5);
      }
    } else if (lid === "rosa") {
      // ROSA LUXEMBURG: Fast-rotating Spartakus Crimson Roses & Golden Stars!
      const nRoses = 6;
      const spin = t * 1.5;
      for (let i = 0; i < nRoses; i++) {
        const a = spin + (i * Math.PI * 2) / nRoses;
        const rx = p.x + Math.cos(a) * orbitR;
        const ry = p.y + Math.sin(a) * orbitR;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a + t * 2);
        ctx.fillStyle = i % 2 === 0 ? "#f43f5e" : "#fde047";
        ctx.strokeStyle = "#fff1f2";
        ctx.lineWidth = 1.4;
        for (let pt = 0; pt < 5; pt++) {
          const pa = (pt * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(Math.cos(pa) * 5.2, Math.sin(pa) * 5.2, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (lid === "trotsky") {
      // LEON TROTSKY: Fast-rotating ring of crimson five-pointed Red Army stars with steel rims!
      const nStars = 7;
      const spin = t * 1.5;
      for (let i = 0; i < nStars; i++) {
        const a = spin + (i * Math.PI * 2) / nStars;
        ctx.save();
        ctx.translate(p.x + Math.cos(a) * orbitR, p.y + Math.sin(a) * orbitR);
        ctx.rotate(a + t * 2.2);
        ctx.fillStyle = i % 2 === 0 ? "#dc2626" : "#f87171";
        ctx.strokeStyle = "#1f2937";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const sa = (k * Math.PI) / 5 - Math.PI / 2;
          const r = k % 2 === 0 ? 10 : 4.2;
          if (k === 0) ctx.moveTo(Math.cos(sa) * r, Math.sin(sa) * r); else ctx.lineTo(Math.cos(sa) * r, Math.sin(sa) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (lid === "camus") {
      // ALBERT CAMUS: Orbiting Blazing Algerian Suns & Rolling Sisyphus Boulders!
      const nOrbs = 6;
      const spin = t * 1.4;
      for (let i = 0; i < nOrbs; i++) {
        const a = spin + (i * Math.PI * 2) / nOrbs;
        const ox = p.x + Math.cos(a) * orbitR;
        const oy = p.y + Math.sin(a) * orbitR;
        ctx.save();
        ctx.translate(ox, oy);
        if (i % 2 === 0) {
          // Blazing Mediterranean golden sun
          ctx.fillStyle = "#facc15";
          ctx.strokeStyle = "#fef3c7";
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          // Rolling Sisyphus boulder in cobalt-slate rim
          ctx.rotate(t * 3.5);
          ctx.fillStyle = "#475569";
          ctx.strokeStyle = "#60a5fa";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let k = 0; k < 7; k++) {
            const ba = (k * Math.PI * 2) / 7;
            const br = k % 2 === 0 ? 9.5 : 7.5;
            if (k === 0) ctx.moveTo(Math.cos(ba) * br, Math.sin(ba) * br);
            else ctx.lineTo(Math.cos(ba) * br, Math.sin(ba) * br);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      // MAO ZEDONG: Fast-rotating swarm of luminous Golden Hexagonal Microdrones forming a Sunburst Lotus Barrier!
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-t * 1.1);
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.85 * pulse})`;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * (orbitR * 0.72), Math.sin(a) * (orbitR * 0.72), 11, 5, a, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const nDrones = 10;
      const spin = t * 1.65;
      for (let i = 0; i < nDrones; i++) {
        const a = spin + (i * Math.PI * 2) / nDrones;
        ctx.save();
        ctx.translate(p.x + Math.cos(a) * orbitR, p.y + Math.sin(a) * orbitR);
        ctx.rotate(a + t * 2);
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#34d399";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ha = (k * Math.PI) / 3;
          const hx = Math.cos(ha) * 8.5;
          const hy = Math.sin(ha) * 8.5;
          if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /** Stage-wide PROPAGANDA broadcast crimson radio waves + active timer badge! */
  _drawPropagandaFX(ctx, state) {
    if (!state.propagandaTimer || state.propagandaTimer <= 0) return;
    const t = state.tick * 0.05;
    ctx.save();
    ctx.fillStyle = "rgba(220, 38, 38, 0.07)";
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    for (let i = 0; i < 3; i++) {
      const r = ((t * 280 + i * 340) % 1020) + 40;
      ctx.strokeStyle = `rgba(251, 113, 133, ${Math.max(0, 0.42 * (1 - r / 1060))})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(127, 29, 29, 0.88)";
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(ARENA_W - 350, 56, 334, 26, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`📻 PROPAGANDA ACTIVE (-20% ENEMY SPD/PWR) ${state.propagandaTimer.toFixed(1)}s`, ARENA_W - 183, 73);
    ctx.restore();
  }

  /** INTERVENTION: Draw proselytized enemy allies fighting for Utopia! */
  _drawConvertedAllies(ctx, state) {
    if (!state.convertedAllies?.length) return;
    for (const a of state.convertedAllies) {
      ctx.save();
      ctx.translate(a.x, a.y);
      // Radiant golden-crimson Utopian conversion halo
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(state.tick * 0.25) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
      // Draw converted enemy flipped right-facing so it clearly shoots enemies!
      ctx.save();
      ctx.scale(-1, 1);
      if (drawStageEnemy(ctx, this.assets, { kind: a.kind, set: a.set, x: 0, y: 0 }, state, 64)) {
        // defector keeps its level sprite
      } else if (a.kind === "bull" && this.assets.bull_sheet) {
        this._drawSpriteFrame(ctx, this.assets.bull_sheet, Math.floor(state.tick * 0.18) % 4, 4, 0, 0, 62);
      } else {
        const img = a.kind === "shark" ? this.assets.shark
          : a.kind === "vault" ? this.assets.vault
          : a.kind === "carrier" ? this.assets.carrier
          : this.assets.swarmer;
        if (img) ctx.drawImage(img, -28, -28, 56, 56);
      }
      ctx.restore();
      const rem = Math.max(0, (a.duration || 22) - (a.age || 0));
      const pct = Math.max(0, Math.min(1, rem / (a.duration || 22)));
      ctx.fillStyle = "#fde047";
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`★ UTOPIA ALLY ${Math.ceil(rem)}s`, 0, -35);
      // Clean mini golden duration bar under the converted ally
      ctx.fillStyle = "rgba(8, 12, 24, 0.8)";
      ctx.fillRect(-22, 33, 44, 4);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-22, 33, 44 * pct, 4);
      ctx.restore();
    }
  }

  /** Autonomous Comrade Wingmen (1 Comrade Slot — other 2 Leaders' spaceplanes!) */
  _drawWingmen(ctx, state) {
    if (!state.wingmen?.length) return;
    for (const w of state.wingmen) {
      const L = w.leader;
      const sheet = this.assets[`${w.leaderId}_sheet`];
      const bobY = Math.sin(state.tick * 0.14 + (w.offsetY > 0 ? 2 : 0)) * 3;
      const drawX = w.x;
      const drawY = w.y + bobY;
      const flick = 0.85 + 0.3 * Math.sin(state.tick * 1.4 + w.offsetY);
      for (const [jx, jy] of L.planeJets) {
        this._drawDynamicThrusterFlame(ctx, drawX + jx * 0.82, drawY + jy * 0.82, 34 * flick, 10, L.thrusterColor, L.thrusterCore, Math.PI);
      }
      if (sheet) {
        this._drawSpriteFrame(ctx, sheet, 0, 8, drawX, drawY, 92, 0.96, w.bank * 0.14);
      }
      ctx.save();
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = L.glow;
      ctx.fillText(w.leaderId.toUpperCase(), drawX, drawY - 40);
      ctx.restore();
    }
  }

  /** The combined robot of one squad: assets/squad/<leader>-<wing1>-<wing2>.webp (wingmen in SQUAD_ORDER).
   *  Loaded on first use; the generic Revolution Robot stands in until it has arrived. */
  _squadRobot(leader, others) {
    if (!leader || !others || others.length !== 2) return this.assets.revolution_robot;
    const id = `${leader}-${others[0]}-${others[1]}`;
    this.squadImgs ||= new Map();
    let img = this.squadImgs.get(id);
    if (!img) {
      img = new Image();
      img.src = `${this.assetBase}/squad/${id}.webp`;
      this.squadImgs.set(id, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : this.assets.revolution_robot;
  }

  /** 3 Comrade Slots (Hold A/C): THE COMBINED REVOLUTION ROBOT + COLOSSAL RED COMMUNIST-SYMBOL HYPER-BEAM! */
  _drawRevolutionRobot(ctx, state) {
    const rr = state.revolutionRobot;
    if (!rr) return;
    const p = state.player;
    const t = rr.elapsed;

    // PHASE 1 (0.0s -> 3.0s): Full-Screen 1990s Super-Robot Anime GATTAI Combination Video Sequence!
    if (t < rr.dockDur) {
      const k = Math.min(1, t / rr.dockDur);
      const cx0 = ARENA_W * 0.5;
      const cy0 = ARENA_H * 0.5;
      const barH = k < 0.08 ? (k / 0.08) * 68 : k > 0.90 ? ((1 - k) / 0.10) * 68 : 68;
      const stageAlpha = k < 0.08 ? k / 0.08 : k > 0.92 ? (1 - k) / 0.08 : 1.0;

      ctx.save();
      // Subtle translucent crimson-gold anime convergence aura (keeps the live battlefield & enemies visible!)
      const bg = ctx.createRadialGradient(cx0, cy0, 40, cx0, cy0, 720);
      bg.addColorStop(0, `rgba(127, 29, 29, ${0.38 * stageAlpha})`);
      bg.addColorStop(0.55, `rgba(18, 12, 42, ${0.34 * stageAlpha})`);
      bg.addColorStop(1, `rgba(4, 6, 16, ${0.26 * stageAlpha})`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Blazing diagonal 90s anime speed-lines radiating from center!
      ctx.save();
      ctx.translate(cx0, cy0);
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 + t * 0.9;
        const innerR = 90 + ((i * 53 + t * 520) % 240);
        const outerR = innerR + 180 + (i % 4) * 90;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${0.42 * stageAlpha})` : `rgba(248, 113, 113, ${0.34 * stageAlpha})`;
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * innerR, Math.sin(ang) * innerR);
        ctx.lineTo(Math.cos(ang) * outerR, Math.sin(ang) * outerR);
        ctx.stroke();
      }
      ctx.restore();

      if (t < 2.10) {
        // ACT 1 & 2: All 3 Heroes' Spaceplanes streak in, transform into Robots, and mechanically dock!
        const mergeT = Math.min(1, t / 0.95);
        const easeM = 1 - Math.pow(1 - mergeT, 3);
        const lockT = Math.max(0, Math.min(1, (t - 0.95) / 1.12));
        const easeL = lockT * lockT * (3 - 2 * lockT);
        const morphFrame = Math.min(7, Math.floor(easeM * 7.9));

        // 3 distinct heroic starting vectors converging into formation -> tight center docking
        const trio = [
          { id: "marx",  sx: -120, sy: cy0,        mx: cx0 - 210, my: cy0 - 14,  lx: cx0,      ly: cy0 + 8,  col: "#ef4444", label: "MARX CHEST CORE" },
          { id: "lenin", sx: ARENA_W + 120, sy: 90, mx: cx0 + 185, my: cy0 - 155, lx: cx0 - 18, ly: cy0 - 24, col: "#38bdf8", label: "LENIN VANGUARD WINGS" },
          { id: "mao",   sx: ARENA_W + 120, sy: ARENA_H - 90, mx: cx0 + 185, my: cy0 + 155, lx: cx0 + 16, ly: cy0 - 44, col: "#34d399", label: "MAO SUNBURST HALO" },
        ];

        // Rotating Gattai Schematic Blueprint Rings & Docking Reticle
        ctx.save();
        ctx.translate(cx0, cy0);
        ctx.rotate(t * 2.2);
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.72 * stageAlpha})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([22, 12]);
        ctx.beginPath(); ctx.arc(0, 0, 215 - easeL * 78, 0, Math.PI * 2); ctx.stroke();
        ctx.rotate(-t * 4.6);
        ctx.strokeStyle = `rgba(56, 242, 255, ${0.65 * stageAlpha})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.arc(0, 0, 152 - easeL * 45, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Glowing golden energy tethers linking the 3 combining robots
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 * stageAlpha})`;
        ctx.lineWidth = 3.5;
        const pts = trio.map((u) => {
          const x1 = u.sx + (u.mx - u.sx) * easeM;
          const y1 = u.sy + (u.my - u.sy) * easeM;
          return {
            ...u,
            x: x1 + (u.lx - x1) * easeL,
            y: y1 + (u.ly - y1) * easeL,
          };
        });
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // Draw each of the 3 mechas zooming in & transforming (0->7) into docking alignment!
        for (let i = 0; i < pts.length; i++) {
          const u = pts[i];
          const sheet = this.assets[`${u.id}_sheet`];
          const spriteSize = 152 + easeL * 32;
          // Plasma trail behind each approaching mecha
          ctx.save();
          const tr = ctx.createRadialGradient(u.x, u.y, 12, u.x, u.y, 92);
          tr.addColorStop(0, "rgba(255,255,255,0.85)");
          tr.addColorStop(0.45, u.col);
          tr.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 0.55 * stageAlpha;
          ctx.fillStyle = tr;
          ctx.beginPath(); ctx.arc(u.x, u.y, 92, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          if (sheet) {
            this._drawSpriteFrame(ctx, sheet, morphFrame, 8, u.x, u.y, spriteSize, stageAlpha);
          }

          // Mechanical Lock-On Impact Ring & Callout Stamp!
          const lockAt = 1.00 + i * 0.42;
          if (t >= lockAt) {
            const dtL = t - lockAt;
            if (dtL < 0.45) {
              const rRing = 36 + (dtL / 0.45) * 210;
              ctx.save();
              ctx.strokeStyle = `rgba(254, 240, 138, ${1 - dtL / 0.45})`;
              ctx.lineWidth = 6 * (1 - dtL / 0.45);
              ctx.beginPath(); ctx.arc(cx0, cy0, rRing, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            }
          }
        }

        // 3 Synchronized Pilot Portrait Strips flashing on the left/right during docking!
        const stripY = [118, 300, 482];
        for (let i = 0; i < pts.length; i++) {
          const appear = Math.min(1, Math.max(0, (t - i * 0.22) / 0.28));
          if (appear <= 0) continue;
          const locked = t >= 1.00 + i * 0.42;
          const port = this.assets[`portrait_${pts[i].id}`];
          const sx = 34 - (1 - appear) * 180;
          const sy = stripY[i];
          ctx.save();
          ctx.globalAlpha = appear * stageAlpha;
          ctx.fillStyle = "rgba(8, 12, 24, 0.88)";
          ctx.strokeStyle = locked ? "#fde047" : pts[i].col;
          ctx.lineWidth = locked ? 3 : 2;
          ctx.beginPath(); ctx.roundRect(sx, sy, 286, 74, 8); ctx.fill(); ctx.stroke();
          if (port) ctx.drawImage(port, sx + 6, sy + 6, 62, 62);
          ctx.fillStyle = locked ? "#fde047" : "#f8fafc";
          ctx.font = "900 13px system-ui, sans-serif";
          ctx.fillText(pts[i].label, sx + 78, sy + 30);
          ctx.fillStyle = locked ? "#4ade80" : "#94a3b8";
          ctx.font = "900 12px system-ui, sans-serif";
          ctx.fillText(locked ? "✓ DOCKING LOCKED!" : "▶ SYNCHRONIZING...", sx + 78, sy + 52);
          ctx.restore();
        }

        // Building blinding fusion core flash right before 2.10s reveal
        if (t > 1.78) {
          const fk = Math.min(1, (t - 1.78) / 0.32);
          const fGrad = ctx.createRadialGradient(cx0, cy0, 12, cx0, cy0, 80 + fk * 480);
          fGrad.addColorStop(0, `rgba(255, 255, 255, ${fk * 0.96})`);
          fGrad.addColorStop(0.45, `rgba(253, 224, 71, ${fk * 0.84})`);
          fGrad.addColorStop(1, "rgba(220, 38, 38, 0)");
          ctx.fillStyle = fGrad;
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        }
      } else {
        // ACT 3 (2.10s -> 3.00s): HEROIC SUPER-ROBOT UNVEILING -> FLY INTO PLAYER COMBAT POSITION!
        const uk = Math.min(1, (t - 2.10) / 0.90);
        const flyK = Math.max(0, (uk - 0.56) / 0.44);
        const flyEase = flyK * flyK * (3 - 2 * flyK);
        const rx = cx0 + (p.x - cx0) * flyEase;
        const ry = cy0 + (p.y - cy0) * flyEase;
        const size = 390 + (256 - 390) * flyEase;

        // Giant spinning crimson-gold communist star halo behind the newly united Super-Robot!
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(t * 1.4);
        ctx.fillStyle = `rgba(220, 38, 38, ${0.42 * (1 - flyEase * 0.5)})`;
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.88 * (1 - flyEase * 0.5)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          const r = i % 2 === 0 ? size * 0.68 : size * 0.30;
          if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
          else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const img = this._squadRobot(state.leaderId, rr.others);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.shadowColor = "#fde047";
          ctx.shadowBlur = 28;
          ctx.drawImage(img, rx - size * 0.5, ry - size * 0.5, size, size);
          ctx.restore();
        }

        // Cannon muzzle charging supernova orb
        const chargeR = 16 + uk * 54;
        const mx = rx + size * 0.42;
        const my = ry + size * 0.03;
        const cGrad = ctx.createRadialGradient(mx, my, 4, mx, my, chargeR);
        cGrad.addColorStop(0, "#ffffff");
        cGrad.addColorStop(0.5, "rgba(253, 224, 71, 0.92)");
        cGrad.addColorStop(1, "rgba(220, 38, 38, 0)");
        ctx.fillStyle = cGrad;
        ctx.beginPath(); ctx.arc(mx, my, chargeR, 0, Math.PI * 2); ctx.fill();

        // Bold Anime Title Slash!
        if (flyEase < 0.85) {
          ctx.save();
          ctx.globalAlpha = 1 - flyEase;
          ctx.textAlign = "center";
          ctx.font = "italic 900 44px system-ui, sans-serif";
          ctx.strokeStyle = "#7f1d1d";
          ctx.lineWidth = 8;
          ctx.strokeText("★ THE REVOLUTION ROBOT ★", cx0, ARENA_H - 96);
          ctx.fillStyle = "#fde047";
          ctx.fillText("★ THE REVOLUTION ROBOT ★", cx0, ARENA_H - 96);
          ctx.restore();
        }

        // Initial crisp unveiling flash (kept light so gameplay stays clear!)
        if (uk < 0.20) {
          ctx.fillStyle = `rgba(255, 252, 235, ${(1 - uk / 0.20) * 0.32})`;
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        }
      }

      // Slim non-blocking top status strip during Gattai convergence (no thick black letterbox bars!)
      if (barH > 20) {
        ctx.fillStyle = `rgba(8, 10, 22, ${0.72 * stageAlpha})`;
        ctx.fillRect(ARENA_W * 0.25, 64, ARENA_W * 0.5, 34);
        ctx.strokeStyle = `rgba(234, 181, 56, ${0.82 * stageAlpha})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ARENA_W * 0.25, 64, ARENA_W * 0.5, 34);
        ctx.fillStyle = "#fde047";
        ctx.font = "italic 900 17px system-ui, sans-serif";
        ctx.textAlign = "center";
        const bannerMsg = t < 0.95
          ? "TRI-VANGUARD CONVERGENCE — TRANSFORMING!"
          : t < 2.10
            ? "GATTAI SEQUENCE — MECHANICAL LOCK-ON!"
            : "REVOLUTION CANNON — MAXIMUM OUTPUT!!";
        ctx.fillText(bannerMsg, cx0, 87);
        ctx.textAlign = "left";
      }
      ctx.restore();
      return;
    }

    // PHASE 2 (3.0s -> 11.0s): 8.0s STEERABLE REVOLUTION ROBOT + RED HAMMER-AND-SICKLE HYPER-BEAM!
    const fireEnd = rr.dockDur + rr.fireDur;
    if (t <= fireEnd) {
      const ft = (t - rr.dockDur) / rr.fireDur;
      const fade = ft < 0.04 ? ft / 0.04 : ft > 0.94 ? (1 - ft) / 0.06 : 1.0;

      ctx.save();
      const aura = ctx.createRadialGradient(p.x, p.y, 30, p.x, p.y, 175);
      aura.addColorStop(0, `rgba(253, 224, 71, ${0.45 * fade})`);
      aura.addColorStop(0.55, `rgba(220, 38, 38, ${0.30 * fade})`);
      aura.addColorStop(1, "rgba(220, 38, 38, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(p.x, p.y, 175, 0, Math.PI * 2); ctx.fill();

      const muzzleX = p.x + 108;
      const muzzleY = p.y + 8;
      const beamH = (114 + 18 * Math.sin(state.tick * 0.85)) * fade;

      ctx.fillStyle = `rgba(220, 38, 38, ${0.42 * fade})`;
      ctx.fillRect(muzzleX, muzzleY - beamH * 0.95, ARENA_W - muzzleX, beamH * 1.9);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.86 * fade})`;
      ctx.fillRect(muzzleX, muzzleY - beamH * 0.56, ARENA_W - muzzleX, beamH * 1.12);
      ctx.fillStyle = `rgba(254, 240, 138, ${0.88 * fade})`;
      ctx.fillRect(muzzleX, muzzleY - beamH * 0.22, ARENA_W - muzzleX, beamH * 0.44);

      const flare = ctx.createRadialGradient(muzzleX, muzzleY, 10, muzzleX, muzzleY, beamH * 1.1);
      flare.addColorStop(0, `rgba(255, 255, 255, ${0.96 * fade})`);
      flare.addColorStop(0.45, `rgba(253, 224, 71, ${0.82 * fade})`);
      flare.addColorStop(1, "rgba(220, 38, 38, 0)");
      ctx.fillStyle = flare;
      ctx.beginPath(); ctx.arc(muzzleX, muzzleY, beamH * 1.1, 0, Math.PI * 2); ctx.fill();

      // STREAMING GOLDEN HAMMER-AND-SICKLE & STAR SYMBOLS ROARING THROUGH THE RED BEAM!
      const speed = 780;
      const spacing = 128;
      const shift = (t * speed) % spacing;
      ctx.globalAlpha = 0.95 * fade;
      for (let sx = muzzleX + shift; sx < ARENA_W + 60; sx += spacing) {
        const waveY = muzzleY + Math.sin(sx * 0.025 - t * 14) * (beamH * 0.28);
        this._drawHammerSickle(ctx, sx, waveY, 24 * fade, "#fde047", "#991b1b");
        const starY = muzzleY - Math.sin(sx * 0.025 - t * 14) * (beamH * 0.34);
        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const ang = (k * Math.PI) / 5 - Math.PI / 2 + t * 5;
          const r = k % 2 === 0 ? 12 * fade : 5 * fade;
          if (k === 0) ctx.moveTo(sx + 54 + Math.cos(ang) * r, starY + Math.sin(ang) * r);
          else ctx.lineTo(sx + 54 + Math.cos(ang) * r, starY + Math.sin(ang) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const bob = Math.sin(state.tick * 0.25) * 4;
      const recoil = Math.sin(state.tick * 1.5) * 3;
      const img = this._squadRobot(state.leaderId, rr.others);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.drawImage(img, p.x - 125 - recoil, p.y - 128 + bob, 256, 256);
        ctx.restore();
      }

      // Sleek Revolution Beam duration bar right beneath the super-robot!
      const rem = Math.max(0, 1 - ft);
      const bw = 136;
      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 24, 0.85)";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.6;
      ctx.fillRect(p.x - bw * 0.5, p.y + 124, bw, 9);
      ctx.strokeRect(p.x - bw * 0.5, p.y + 124, bw, 9);
      ctx.fillStyle = rem < 0.22 ? "#f97316" : "#ef4444";
      ctx.fillRect(p.x - bw * 0.5 + 1.5, p.y + 125.5, (bw - 3) * rem, 6);
      ctx.fillStyle = "#fef08a";
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`REVOLUTION BEAM ${(rr.fireDur * rem).toFixed(1)}s`, p.x, p.y + 146);
      ctx.restore();
      return;
    }

    const sk = Math.min(1, (t - fireEnd) / rr.splitDur);
    for (let i = 0; i < rr.others.length; i++) {
      const oid = rr.others[i];
      const sheet = this.assets[`${oid}_sheet`];
      const cx = p.x + sk * 420;
      const cy = p.y + (i === 0 ? -1 : 1) * sk * 280;
      if (sheet) this._drawSpriteFrame(ctx, sheet, 0, 8, cx, cy, 100, 1 - sk * 0.85);
    }
  }

  /** Warning lane before the Final Boss unleashes its high-speed Emerald GREED Sword dash! */
  _drawGreedTelegraph(ctx, state) {
    for (const e of state.enemies) {
      if (!e.hasGreedSword || !e.swordState || e.swordState === "idle") continue;
      if (e.swordState === "telegraph") {
        const pulse = 0.55 + 0.45 * Math.sin(state.tick * 0.55);
        const y = e.swordY;
        const h = 136;
        ctx.save();
        // Translucent emerald danger corridor across entire screen width
        const grad = ctx.createLinearGradient(0, y - h * 0.5, 0, y + h * 0.5);
        grad.addColorStop(0, "rgba(16, 185, 129, 0.04)");
        grad.addColorStop(0.5, `rgba(34, 197, 94, ${0.18 + 0.14 * pulse})`);
        grad.addColorStop(1, "rgba(16, 185, 129, 0.04)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, y - h * 0.5, ARENA_W, h);

        // Flashing top & bottom neon-green hazard rails
        ctx.strokeStyle = `rgba(74, 222, 128, ${0.55 + 0.4 * pulse})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([20, 12]);
        ctx.lineDashOffset = state.tick * 6;
        ctx.beginPath();
        ctx.moveTo(0, y - h * 0.5); ctx.lineTo(ARENA_W, y - h * 0.5);
        ctx.moveTo(0, y + h * 0.5); ctx.lineTo(ARENA_W, y + h * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);

        // Scrolling leftward speed chevrons showing exact slash direction!
        ctx.fillStyle = `rgba(187, 247, 208, ${0.35 + 0.35 * pulse})`;
        ctx.font = "900 28px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const shift = (state.tick * 16) % 140;
        for (let cx = ARENA_W - shift; cx > 40; cx -= 140) {
          ctx.fillText("◀", cx, y);
        }

        // Bold Iron Curtain teaching callout right inside the corridor!
        ctx.fillStyle = "rgba(5, 24, 16, 0.88)";
        ctx.strokeStyle = "#4ade80";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(ARENA_W * 0.5 - 265, y - 22, 530, 44, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pulse > 0.5 ? "#ecfdf5" : "#4ade80";
        ctx.font = "900 17px system-ui, sans-serif";
        ctx.fillText("⚠  GREED BLADE INCOMING — HOLD IRON CURTAIN (SHIELD)!  ⚠", ARENA_W * 0.5, y + 1);
        ctx.restore();
      }
      // Blazing emerald speed afterimages during dash_out / dash_back!
      if (e.swordTrail?.length) {
        for (const tr of e.swordTrail) {
          const a = Math.max(0, tr.life / (tr.maxLife || 0.25)) * 0.45;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = "#22c55e";
          ctx.beginPath();
          ctx.ellipse(tr.x - 45, tr.y, 130, 52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  /** Iconic glowing Emerald Greatsword inscribed with "GREED" held by the Final Boss! */
  _drawGreedSword(ctx, e, state) {
    const dashing = e.swordState === "dash_out" || e.swordState === "dash_hold" || e.swordState === "dash_back";
    const charging = e.swordState === "telegraph";
    ctx.save();
    // Anchor at the boss's forward strike gauntlet
    const anchorX = e.x - 28;
    const anchorY = e.y + 18;
    ctx.translate(anchorX, anchorY);

    // Blade angle: poised diagonal at idle, pulled back on charge, locked horizontal forward on dash!
    const angle = dashing ? 0
      : charging ? 0.28 + Math.sin(state.tick * 0.9) * 0.06
      : -0.32 + Math.sin(state.tick * 0.08) * 0.07;
    ctx.rotate(angle);

    // Blazing emerald sonic slash cone during high-speed dash!
    if (dashing) {
      const sg = ctx.createLinearGradient(-195, 0, 40, 0);
      sg.addColorStop(0, "rgba(236, 253, 245, 0.95)");
      sg.addColorStop(0.35, "rgba(74, 222, 128, 0.65)");
      sg.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-205, 0);
      ctx.lineTo(-10, -64);
      ctx.lineTo(35, 0);
      ctx.lineTo(-10, 64);
      ctx.closePath();
      ctx.fill();
    }

    // Glowing emerald aura around the GREED blade
    ctx.shadowColor = charging || dashing ? "#86efac" : "#22c55e";
    ctx.shadowBlur = charging || dashing ? 28 : 16;

    // Ornate gilded grip & pommel (right side of anchor)
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.fillRect(4, -5, 34, 10);
    ctx.strokeRect(4, -5, 34, 10);
    ctx.fillStyle = "#fde047";
    ctx.beginPath(); ctx.arc(40, 0, 7, 0, Math.PI * 2); ctx.fill();

    // Winged gold crossguard
    ctx.fillStyle = "#eab538";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, -24);
    ctx.lineTo(-4, -18);
    ctx.lineTo(-4, 18);
    ctx.lineTo(6, 24);
    ctx.lineTo(14, 14);
    ctx.lineTo(14, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Long gleaming Emerald Greatsword Blade extending LEFT (x = -4 -> -174)
    const bladeGrad = ctx.createLinearGradient(-4, -16, -174, 16);
    bladeGrad.addColorStop(0, "#047857");
    bladeGrad.addColorStop(0.45, "#10b981");
    bladeGrad.addColorStop(0.82, "#4ade80");
    bladeGrad.addColorStop(1, "#ecfdf5");
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = "#bbf7d0";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-144, -12);
    ctx.lineTo(-176, 0);
    ctx.lineTo(-144, 12);
    ctx.lineTo(-4, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark emerald center fuller strip so the engraved "GREED" inscription pops with 100% clarity!
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(3, 36, 24, 0.78)";
    ctx.fillRect(-138, -7.5, 126, 15);

    // Crisp engraved "G R E E D" inscription right along the green blade!
    ctx.fillStyle = charging || dashing ? "#ffffff" : "#fef08a";
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("G R E E D", -75, 0.5);

    ctx.restore();
  }

  _drawEnemies(ctx, state) {
    for (const e of state.enemies) {
      if (e.age < 0) continue;
      ctx.save();
      if (e.hitFlash > 0) ctx.filter = "brightness(1.85)";

      if (drawStageEnemy(ctx, this.assets, e, state) || drawAttackPose(ctx, this.assets, e, state)) {
        // level-specific sprite or special-attack pose already drawn
      } else if (e.kind === "swarmer") {
        this._drawDynamicThrusterFlame(ctx, e.x + 24, e.y, 22 + 8 * Math.sin(state.tick * 1.4), 7, "#22ff88", "#ecfdf5", 0);
        if (this.assets.swarmer) {
          ctx.drawImage(this.assets.swarmer, e.x - 32, e.y - 32, 64, 64);
        }
      } else if (e.kind === "bull") {
        const idx = Math.floor(e.animPhase) % 4;
        this._drawSpriteFrame(ctx, this.assets.bull_sheet, idx, 4, e.x, e.y, 88);
      } else if (e.kind === "shark") {
        const diveTilt = e.state === "dive" ? (e.fromTop ? -0.3 : 0.3) : e.state === "exit" ? (e.fromTop ? 0.25 : -0.25) : 0;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(diveTilt);
        if (this.assets.shark) ctx.drawImage(this.assets.shark, -48, -48, 96, 96);
        ctx.restore();
        // Red predator eye glint telegraph right before Loan Shark shoots!
        if (e.glint > 0) {
          const g = e.glint / 0.55;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 45, 130, ${g})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(e.x - 32, e.y - 6); ctx.lineTo(e.x - 10, e.y - 6);
          ctx.moveTo(e.x - 21, e.y - 17); ctx.lineTo(e.x - 21, e.y + 5);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.kind === "vault") {
        this._drawDynamicThrusterFlame(ctx, e.x + 52, e.y - 18, 28 + 6 * Math.sin(state.tick), 11, "#f97316", "#fef3c7", 0);
        this._drawDynamicThrusterFlame(ctx, e.x + 52, e.y + 18, 28 + 6 * Math.cos(state.tick), 11, "#f97316", "#fef3c7", 0);
        if (this.assets.vault) ctx.drawImage(this.assets.vault, e.x - 62, e.y - 62, 124, 124);
        // Live rotating golden vault combination dial overlay!
        ctx.save();
        ctx.translate(e.x + 4, e.y);
        ctx.rotate(e.spin || 0);
        ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
        ctx.lineWidth = 2.5;
        for (let s = 0; s < 4; s++) {
          const a = (s * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === "carrier") {
        // Pulsing cyan aura around the Gold Carrier's power-up loot pod!
        const pulse = 0.55 + 0.35 * Math.sin(state.tick * 0.2);
        ctx.save();
        ctx.fillStyle = `rgba(56, 242, 255, ${0.28 * pulse})`;
        ctx.beginPath();
        ctx.arc(e.x - 4, e.y + 26, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (this.assets.carrier) ctx.drawImage(this.assets.carrier, e.x - 66, e.y - 66, 132, 132);
      } else if (e.kind === "till") {
        // Armored wind-up Company Till mid-boss!
        const bob = Math.sin(state.tick * 0.14) * 5;
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.rotate(Math.sin(state.tick * 0.09) * 0.06);
        if (this.assets.till) ctx.drawImage(this.assets.till, -96, -86, 192, 172);
        ctx.restore();
      } else if (e.kind === "hand") {
        // Golden spectral motion afterimages during Market Grab lunge!
        if (e.grabTrail && e.grabTrail.length) {
          for (let i = 0; i < e.grabTrail.length; i++) {
            const tr = e.grabTrail[i];
            const a = ((i + 1) / (e.grabTrail.length + 1)) * 0.34;
            const idxT = HAND_LEFT_FRAMES[e.animFrame % HAND_LEFT_FRAMES.length];
            this._drawSpriteFrame(ctx, this.assets.hand_sheet, idxT, 8, tr.x, tr.y, 208, a);
          }
        }
        // Telegraphed golden Market Grab lock-on reticle & lunge vector
        if (e.grabState === "windup" || e.grabState === "lunge") {
          const pulse = 0.55 + 0.45 * Math.sin(state.tick * 0.55);
          ctx.save();
          ctx.strokeStyle = `rgba(251, 191, 36, ${e.grabState === "windup" ? 0.58 * pulse : 0.30})`;
          ctx.lineWidth = e.grabState === "windup" ? 3 : 2;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.moveTo(e.x - 36, e.y);
          ctx.lineTo(e.grabGoalX, e.grabGoalY);
          ctx.stroke();
          ctx.setLineDash([]);
          // Target grab lock-on ring
          const rLock = e.grabState === "windup" ? 42 + (1 - Math.min(1, e.grabTimer / 0.95)) * 28 : 38;
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.grabGoalX, e.grabGoalY, rLock, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
          ctx.beginPath();
          ctx.arc(e.grabGoalX, e.grabGoalY, rLock, 0, Math.PI * 2);
          ctx.fill();
          if (e.grabState === "windup") {
            ctx.fillStyle = "#fde047";
            ctx.font = "900 13px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("⚠ MARKET GRAB!", e.grabGoalX, e.grabGoalY - rLock - 8);
          }
          ctx.restore();
        }
        const idx = HAND_LEFT_FRAMES[e.animFrame % HAND_LEFT_FRAMES.length];
        const grabScale = e.grabState === "lunge" || e.grabState === "clench" ? 232 : 215;
        if (e.grabState === "windup" || e.grabState === "lunge" || e.grabState === "clench") {
          ctx.save();
          ctx.shadowColor = "#facc15";
          ctx.shadowBlur = e.grabState === "lunge" ? 26 : 16;
          this._drawSpriteFrame(ctx, this.assets.hand_sheet, idx, 8, e.x, e.y, grabScale);
          ctx.restore();
        } else {
          this._drawSpriteFrame(ctx, this.assets.hand_sheet, idx, 8, e.x, e.y, 215);
        }
      } else if (e.kind === "mid_yacht") {
        // Stage 2 Mid-Boss 1: SHELL-CO MEGA-YACHT with twin pulsing cyan marine-plasma thrusters!
        const bob = Math.sin(state.tick * 0.11) * 5;
        const flick = 0.85 + 0.3 * Math.sin(state.tick * 1.3);
        this._drawDynamicThrusterFlame(ctx, e.x + 86, e.y + bob + 20, 46 * flick, 13, "#38f2ff", "#ecfeff", 0);
        this._drawDynamicThrusterFlame(ctx, e.x + 82, e.y + bob + 38, 38 * flick, 10, "#38f2ff", "#ecfeff", 0);
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.rotate(Math.sin(state.tick * 0.07) * 0.045);
        if (this.assets.mid_yacht) ctx.drawImage(this.assets.mid_yacht, -112, -104, 224, 208);
        ctx.restore();
      } else if (e.kind === "mid_crypto") {
        // Stage 2 Mid-Boss 2: CRYPTO-MINING MONOLITH with pulsing emerald-cyan hash-rate aura!
        const pulse = 0.20 + 0.14 * Math.sin(state.tick * 0.22);
        ctx.save();
        ctx.fillStyle = `rgba(52, 211, 153, ${pulse})`;
        ctx.beginPath(); ctx.arc(e.x, e.y, 114, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        const vibX = Math.sin(state.tick * 0.7) * 1.5;
        const bob = Math.sin(state.tick * 0.10) * 4;
        ctx.save();
        ctx.translate(e.x + vibX, e.y + bob);
        if (this.assets.mid_crypto) ctx.drawImage(this.assets.mid_crypto, -102, -102, 204, 204);
        ctx.restore();
      } else if (e.kind === "mid_sphinx") {
        // Stage 3 Mid-Boss 1: CREDIT-RATING SPHINX with golden sovereign aura!
        const bob = Math.sin(state.tick * 0.10) * 6;
        const pulse = 0.18 + 0.12 * Math.sin(state.tick * 0.16);
        ctx.save();
        ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.beginPath(); ctx.arc(e.x, e.y + bob, 118, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.rotate(Math.sin(state.tick * 0.06) * 0.035);
        if (this.assets.mid_sphinx) ctx.drawImage(this.assets.mid_sphinx, -114, -114, 228, 228);
        ctx.restore();
      } else if (e.kind === "mid_seraph") {
        // Stage 3 Mid-Boss 2: BULLION SERAPH-GUARD with spinning sovereign halo!
        const bob = Math.sin(state.tick * 0.14) * 7;
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.rotate(-state.tick * 0.025);
        ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.beginPath(); ctx.arc(0, 0, 116, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        if (this.assets.mid_seraph) ctx.drawImage(this.assets.mid_seraph, -118, -118, 236, 236);
        ctx.restore();
      } else if (e.kind === "mid_voucher") {
        // Stage 4 Mid-Boss 1: PRIVATIZATION VOUCHER SHREDDER with neon rose-gold aura!
        const bob = Math.sin(state.tick * 0.13) * 6;
        ctx.save();
        ctx.fillStyle = `rgba(251, 113, 133, ${0.18 + 0.10 * Math.sin(state.tick * 0.2)})`;
        ctx.beginPath(); ctx.arc(e.x, e.y + bob, 112, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.rotate(Math.sin(state.tick * 0.08) * 0.04);
        if (this.assets.mid_voucher) ctx.drawImage(this.assets.mid_voucher, -112, -112, 224, 224);
        ctx.restore();
      } else if (e.kind === "mid_franchise") {
        // Stage 4 Mid-Boss 2: RED-ROOF FRANCHISE CRUISER with sizzling oven-gold glow!
        const bob = Math.sin(state.tick * 0.11) * 7;
        ctx.save();
        ctx.fillStyle = `rgba(244, 63, 94, ${0.22 + 0.12 * Math.sin(state.tick * 0.18)})`;
        ctx.beginPath(); ctx.arc(e.x, e.y + bob, 122, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        if (this.assets.mid_franchise) ctx.drawImage(this.assets.mid_franchise, -120, -120, 240, 240);
        ctx.restore();
      } else if (e.kind === "baron") {
        this._drawSpriteFrame(ctx, this.assets.baron_sheet, e.animFrame % 8, 8, e.x, e.y, 295);
      } else if (e.kind === "hydra") {
        // Stage 2 Boss: The Algorithmic Hydra (8-frame left-facing!)
        const pulse = 0.22 + 0.12 * Math.sin(state.tick * 0.18);
        ctx.save();
        ctx.fillStyle = `rgba(56, 242, 255, ${pulse})`;
        ctx.beginPath(); ctx.arc(e.x, e.y, 130, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        this._drawSpriteFrame(ctx, this.assets.hydra_sheet, e.animFrame % 8, 8, e.x, e.y, 310);
      } else if (e.kind === "leviathan") {
        // Stage 3 Boss: The Central Reserve Leviathan (radiant golden halo + 8-frame left-facing!)
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(state.tick * 0.015);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.42)";
        ctx.lineWidth = 5;
        ctx.setLineDash([18, 12]);
        ctx.beginPath(); ctx.arc(0, 0, 152, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        this._drawSpriteFrame(ctx, this.assets.leviathan_sheet, e.animFrame % 8, 8, e.x, e.y, 330);
        if (e.hasGreedSword) this._drawGreedSword(ctx, e, state);
      } else if (e.kind === "mid_rev_1" || e.kind === "mid_rev_2") {
        // Stage 4B (Counter-Revolution Branch) Revolutionary Vanguard Mid-Bosses (Marx / Lenin / Mao / Rosa facing LEFT!)
        const bob = Math.sin(state.tick * 0.12) * 7;
        const spriteKey = e.revLeaderId === "marx" ? "marx_robot"
          : e.revLeaderId === "lenin" ? "lenin_robot"
          : e.revLeaderId === "rosa" ? "rosa_robot" : "mao_robot";
        const auraCol = e.revLeaderId === "mao" ? "34, 197, 94"
          : e.revLeaderId === "rosa" ? "244, 63, 94"
          : e.revLeaderId === "lenin" ? "245, 158, 11" : "239, 68, 68";
        ctx.save();
        ctx.fillStyle = `rgba(${auraCol}, ${0.22 + 0.10 * Math.sin(state.tick * 0.2)})`;
        ctx.beginPath(); ctx.arc(e.x, e.y + bob, 116, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(e.x, e.y + bob, 108, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.scale(-1, 1); // Face LEFT toward the counter-revolutionary player!
        const img = this.assets[spriteKey];
        if (img) ctx.drawImage(img, -118, -118, 236, 236);
        ctx.restore();
      } else if (e.kind === "rev_boss") {
        // Stage 4B Ultimate Boss: THE REVOLUTION ROBOT (United Vanguard Overlord facing LEFT!)
        const bob = Math.sin(state.tick * 0.09) * 8;
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.rotate(-state.tick * 0.025);
        ctx.strokeStyle = "rgba(239, 68, 68, 0.58)";
        ctx.lineWidth = 6;
        ctx.setLineDash([22, 10]);
        ctx.beginPath(); ctx.arc(0, 0, 160, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3;
          this._drawHammerSickle(ctx, Math.cos(ang) * 144, Math.sin(ang) * 144, 13, "#fde047", "#991b1b");
        }
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.scale(-1, 1); // Towering Revolution Robot facing LEFT!
        { const founders = this._squadRobot("marx", ["lenin", "mao"]); if (founders) ctx.drawImage(founders, -162, -162, 324, 324); }
        ctx.restore();
      } else if (e.kind === "reformist") {
        // Stage 4 Ultimate True Final Boss: THE GRAND REFORMIST (Perestroika Overlord + spinning 8-slice golden neon franchise mandala!)
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(state.tick * 0.022);
        ctx.strokeStyle = "rgba(251, 113, 133, 0.50)";
        ctx.lineWidth = 5;
        ctx.setLineDash([20, 10]);
        ctx.beginPath(); ctx.arc(0, 0, 156, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // 8 glowing golden "slice" radial spokes behind the Perestroika Overlord
        ctx.strokeStyle = "rgba(253, 224, 71, 0.28)";
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * 150, Math.sin(ang) * 150);
          ctx.stroke();
        }
        ctx.restore();
        this._drawSpriteFrame(ctx, this.assets.reformist_sheet, e.animFrame % 8, 8, e.x, e.y, 335);
        if (e.hasGreedSword) this._drawGreedSword(ctx, e, state);
      }
      ctx.restore();

      if ((e.heavy || e.kind === "carrier") && e.hp < e.maxHp) {
        const w = 64;
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(e.x - w / 2, e.y - 58, w, 6);
        ctx.fillStyle = e.kind === "carrier" ? "#38f2ff" : "#f59e0b";
        ctx.fillRect(e.x - w / 2, e.y - 58, w * Math.max(0, e.hp / e.maxHp), 6);
      }
    }
  }

  /**
   * Cinematic 2.1s Leader-Specific Revolutionary Mega Bombs!
   */
  _drawActiveBombFX(ctx, state) {
    const ab = state.activeBomb;
    if (!ab) return;
    const t = 1 - ab.timer / ab.duration; // 0 -> 1
    const fade = t < 0.12 ? t / 0.12 : t > 0.78 ? (1 - t) / 0.22 : 1.0;

    ctx.save();
    // Subtle impact flash (kept light so bullets & enemies stay 100% readable!)
    if (t < 0.10) {
      ctx.fillStyle = `rgba(255, 250, 225, ${(1 - t / 0.10) * 0.22})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    const cx = state.player.x;
    const cy = state.player.y;

    if (ab.leaderId === "marx") {
      // MARX — SURPLUS VALUE OVERDRIVE: Giant rotating crimson-gold Soviet Star Nova + Twin Mega Cyan Hyper-Beams!
      const rad = 110 + t * 520;
      ctx.save();
      ctx.translate(cx + 220, ARENA_H * 0.5);
      ctx.rotate(t * 2.4);
      ctx.globalAlpha = 0.52 * fade;
      ctx.fillStyle = "#dc2626";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? rad : rad * 0.42;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Twin colossal sweeping cyan hyper-beams with glowing plasma muzzle emitters!
      const beamH = (70 + 28 * Math.sin(state.tick * 0.8)) * fade;
      const bx = cx + 26;
      for (const oy of [-85, 85]) {
        const by = cy + oy;
        const orb = ctx.createRadialGradient(bx, by, 6, bx, by, beamH * 1.15);
        orb.addColorStop(0, `rgba(255, 255, 255, ${0.95 * fade})`);
        orb.addColorStop(0.4, `rgba(80, 245, 255, ${0.75 * fade})`);
        orb.addColorStop(1, "rgba(40, 235, 255, 0)");
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(bx, by, beamH * 1.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(40, 235, 255, ${0.38 * fade})`;
        ctx.fillRect(bx, by - beamH * 0.8, ARENA_W - bx, beamH * 1.6);
        ctx.fillStyle = `rgba(180, 252, 255, ${0.82 * fade})`;
        ctx.fillRect(bx, by - beamH * 0.38, ARENA_W - bx, beamH * 0.76);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
        ctx.fillRect(bx, by - beamH * 0.16, ARENA_W - bx, beamH * 0.32);
      }
    } else if (ab.leaderId === "lenin") {
      // LENIN — ALL POWER TO THE SOVIETS: 3 Colossal Amber-Gold Orator Rail-Lances + Jagged Lightning Storm!
      const bx = cx + 22;
      for (const oy of [-170, 0, 170]) {
        const by = Math.max(70, Math.min(ARENA_H - 70, cy + oy));
        const bh = (56 + 18 * Math.sin(state.tick + oy)) * fade;
        const orb = ctx.createRadialGradient(bx, by, 6, bx, by, bh * 1.3);
        orb.addColorStop(0, `rgba(255, 255, 255, ${0.95 * fade})`);
        orb.addColorStop(0.4, `rgba(253, 224, 71, ${0.75 * fade})`);
        orb.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(bx, by, bh * 1.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(251, 146, 60, ${0.35 * fade})`;
        ctx.fillRect(bx, by - bh, ARENA_W - bx, bh * 2);
        ctx.fillStyle = `rgba(253, 224, 71, ${0.85 * fade})`;
        ctx.fillRect(bx, by - bh * 0.42, ARENA_W - bx, bh * 0.84);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
        ctx.fillRect(bx, by - bh * 0.16, ARENA_W - bx, bh * 0.32);
      }
      // Crackling screen-wide golden lightning bolts!
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * fade})`;
      ctx.lineWidth = 4;
      for (let b = 0; b < 5; b++) {
        ctx.beginPath();
        let lx = cx;
        let ly = cy + (b - 2) * 110;
        ctx.moveTo(lx, ly);
        for (let seg = 0; seg < 10; seg++) {
          lx += 115;
          ly += Math.sin(state.tick * 1.9 + b * 7 + seg * 3.1) * 58;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
    } else {
      // MAO — SUNBURST BARRAGE: 16 Orbiting Golden Sunburst Funnels firing intersecting Emerald-Gold Solar Rays!
      const nFunnels = 16;
      const orbitR = 135 + Math.sin(t * Math.PI) * 75;
      for (let i = 0; i < nFunnels; i++) {
        const ang = (i * Math.PI * 2) / nFunnels + t * 2.2;
        const fx = cx + Math.cos(ang) * orbitR;
        const fy = cy + Math.sin(ang) * orbitR;
        // Solar beam shooting across arena
        ctx.strokeStyle = i % 2 === 0 ? `rgba(52, 211, 153, ${0.55 * fade})` : `rgba(250, 204, 21, ${0.58 * fade})`;
        ctx.lineWidth = 14 * fade;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(ang * 0.35) * ARENA_W, fy + Math.sin(ang * 0.35) * 420);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * fade})`;
        ctx.lineWidth = 4 * fade;
        ctx.stroke();

        // Golden funnel diamond node
        ctx.fillStyle = `rgba(253, 224, 71, ${fade})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Expanding outer shockwave ring
    const ringR = t * ARENA_W * 1.25;
    ctx.strokeStyle = state.leader.glow;
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.9);
    ctx.lineWidth = 18 * (1 - t * 0.7);
    ctx.beginPath();
    ctx.arc(ab.originX, ab.originY, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawScoreStars(ctx, state) {
    const celStep = Math.floor(state.tick / 5);
    for (const st of state.scoreStars) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(Math.floor(st.age * 12) * 0.65);
      ctx.fillStyle = ORBITALS.butter;
      ctx.strokeStyle = ORBITALS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 10 : 3.6;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if ((celStep + Math.round(st.x)) % 3 === 0) {
        ctx.fillStyle = ORBITALS.creamHi;
        ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  /** Orbitals look: enemy shots as flat 80s cels (ink outline, one shade, a cream highlight). Same sizes as before. */
  _drawCelShot(ctx, b) {
    const c = CEL_SHOT[b.color] || CEL_SHOT.lime;
    const r = b.r;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.lineJoin = "round";
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 2.4;
    if (b.shape === "needle") {
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = c.halo;
      ctx.beginPath(); ctx.ellipse(-r * 0.3, 0, r * 2.6, r * 1.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.base;
      ctx.beginPath();
      ctx.moveTo(r * 2.2, 0); ctx.lineTo(-r * 1.6, -r * 0.95); ctx.lineTo(-r * 0.9, 0); ctx.lineTo(-r * 1.6, r * 0.95);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c.shade;
      ctx.beginPath(); ctx.moveTo(r * 2.0, r * 0.08); ctx.lineTo(-r * 1.45, r * 0.85); ctx.lineTo(-r * 0.9, r * 0.08); ctx.closePath(); ctx.fill();
      ctx.fillStyle = CEL_CREAM;
      ctx.beginPath(); ctx.ellipse(r * 0.35, -r * 0.18, r * 0.9, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (b.shape === "diamond") {
      ctx.rotate(b.age * 5);
      const d = r * 1.4;
      ctx.fillStyle = c.halo;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.base;
      ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c.shade;
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = CEL_INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-d, 0); ctx.lineTo(d, 0); ctx.stroke();
      ctx.fillStyle = CEL_CREAM;
      ctx.beginPath(); ctx.moveTo(0, -d * 0.62); ctx.lineTo(d * 0.3, -d * 0.2); ctx.lineTo(-d * 0.3, -d * 0.2); ctx.closePath(); ctx.fill();
    } else if (b.shape === "coin") {
      const spinW = Math.max(0.38, Math.abs(Math.cos(b.age * 8 + b.x * 0.02)));
      ctx.fillStyle = CEL_SHOT.gold.halo;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2); ctx.fill();
      ctx.scale(spinW, 1);
      ctx.fillStyle = "#f2b53c";
      ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#c97a2a";
      ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0.15 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = CEL_INK;
      ctx.font = `900 ${Math.round(r * 1.45)}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("$", 0, 0.5);
    } else {
      ctx.fillStyle = c.halo;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.base;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c.shade;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.25, -0.1 * Math.PI, 0.9 * Math.PI); ctx.arc(-r * 0.22, -r * 0.22, r * 1.0, 0.9 * Math.PI, -0.1 * Math.PI, true); ctx.closePath(); ctx.fill();
      ctx.fillStyle = CEL_CREAM;
      ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 0.45, r * 0.42, r * 0.26, -0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  _drawPlayerBullets(ctx, state) {
    if (this.look === "orbitals") {
      // Flat cel bolts: ink outline, hero colour, cream core; no blur glow
      ctx.save();
      ctx.strokeStyle = CEL_INK;
      ctx.lineWidth = 2;
      for (const b of state.playerBullets) {
        if (b.beam) {
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x - 24, b.y - b.r * 0.55, 48, b.r * 1.1);
          ctx.strokeRect(b.x - 24, b.y - b.r * 0.55, 48, b.r * 1.1);
          ctx.fillStyle = CEL_CREAM;
          ctx.fillRect(b.x - 20, b.y - b.r * 0.3, 40, b.r * 0.3);
          continue;
        }
        const a = Math.atan2(b.vy, b.vx);
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 1.9, b.r * 0.8, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = CEL_CREAM;
        ctx.beginPath(); ctx.ellipse(b.x + Math.cos(a) * b.r * 0.4, b.y + Math.sin(a) * b.r * 0.4 - b.r * 0.12, b.r * 0.95, b.r * 0.24, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }
    for (const b of state.playerBullets) {
      ctx.save();
      ctx.strokeStyle = ORBITALS.ink;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      if (b.beam) {
        const bx = b.x - 24, by = b.y - b.r * 0.56, bw = 48, bh = b.r * 1.12;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, bh * 0.45);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ORBITALS.creamHi;
        ctx.beginPath();
        ctx.roundRect(bx + 5, b.y - b.r * 0.24, bw - 10, b.r * 0.48, b.r * 0.22);
        ctx.fill();
      } else {
        const ang = Math.atan2(b.vy, b.vx);
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 1.95, b.r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ORBITALS.creamHi;
        ctx.beginPath();
        ctx.ellipse(b.r * 0.2, -b.r * 0.14, b.r * 0.95, b.r * 0.30, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawEnemyBullets(ctx, state) {
    const cel = this.look === "orbitals";
    const celTick = Math.floor(state.tick / 5);
    for (const b of state.enemyBullets) {
      if (cel && !b.parryable) { this._drawCelShot(ctx, b); continue; }
      const pal = BULLET_PALETTE[b.color] || BULLET_PALETTE.lime;
      if (b.parryable) {
        // 1980s OVA Gold-and-Mint Hand-Inked PARRYABLE Star Orb!
        const pulse = 0.92 + 0.14 * Math.sin(celTick * 1.6);
        ctx.save();
        ctx.translate(b.x, b.y);
        // Outer cel ring glow
        ctx.fillStyle = "rgba(255, 224, 102, 0.32)";
        ctx.beginPath(); ctx.arc(0, 0, b.r * 2.1 * pulse, 0, Math.PI * 2); ctx.fill();

        // Stepped 12fps rotating cel gold parry ring with deep-plum backing
        ctx.save();
        ctx.rotate(celTick * 0.55);
        const dr = b.r * 1.55;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.lineWidth = 5.5;
        ctx.setLineDash([b.r * 1.0, b.r * 0.6]);
        ctx.beginPath(); ctx.arc(0, 0, dr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = ORBITALS.butter;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 0, dr, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Hand-inked core orb + 4-point optical lens glint
        ctx.fillStyle = ORBITALS.creamHi;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        this._drawCelStarFlare(ctx, 0, 0, b.r * 1.45, ORBITALS.butter, "#ffffff", (celTick % 2) * 0.4);
        ctx.translate(-b.x, -b.y);
        drawParryShotArt(ctx, this.assets, b, state);
        ctx.translate(b.x, b.y);
        // Chunky cream-and-plum PARRY stamp
        ctx.font = "900 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.strokeText("PARRY", 0, -b.r - 16);
        ctx.fillStyle = ORBITALS.butter;
        ctx.fillText("PARRY", 0, -b.r - 16);
        ctx.restore();
      } else if (b.shape === "coin") {
        // Stepped spinning 1980s cel bullion coin with deep-plum ink contour!
        const spinW = Math.max(0.40, Math.abs(Math.cos(Math.floor(b.age * 12) * 0.65 + b.x * 0.02)));
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.scale(spinW, 1);
        ctx.fillStyle = ORBITALS.amber;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Flat cel inner gold highlight rim
        ctx.strokeStyle = ORBITALS.butter;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.92, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = ORBITALS.creamHi;
        ctx.font = `900 ${Math.round(b.r * 1.32)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 0.5);
        ctx.restore();
      } else if (b.shape === "needle") {
        // Hand-inked 1980s OVA cel laser dart!
        const ang = Math.atan2(b.vy, b.vx);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.ellipse(0, 0, b.r * 2.15, b.r * 1.05, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.strokeStyle = pal.ink || ORBITALS.ink;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(b.r * 2.15, 0);
        ctx.lineTo(-b.r * 1.55, -b.r * 0.90);
        ctx.lineTo(-b.r * 0.85, 0);
        ctx.lineTo(-b.r * 1.55, b.r * 0.90);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.core;
        ctx.beginPath(); ctx.ellipse(b.r * 0.30, -b.r * 0.14, b.r * 0.85, b.r * 0.30, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (b.shape === "diamond") {
        // Hand-inked 1980s cel crystal diamond (stepped 12fps spin)!
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.floor(b.age * 12) * 0.42);
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.strokeStyle = pal.ink || ORBITALS.ink;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(0, -b.r * 1.38); ctx.lineTo(b.r * 1.38, 0);
        ctx.lineTo(0, b.r * 1.38); ctx.lineTo(-b.r * 1.38, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.core;
        ctx.beginPath(); ctx.arc(-b.r * 0.22, -b.r * 0.22, b.r * 0.46, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Classic 1980s anime cel energy orb: soft halation halo + deep-plum 2.2px ink contour + flat cel body + off-center cream highlight!
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.strokeStyle = pal.ink || ORBITALS.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pal.core;
        ctx.beginPath(); ctx.arc(b.x - b.r * 0.26, b.y - b.r * 0.26, b.r * 0.46, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  _drawPopups(ctx, state) {
    if (!state.popups?.length) return;
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "900 15px system-ui, sans-serif";
    for (const pop of state.popups) {
      const a = Math.min(1, pop.life / (pop.maxLife * 0.4));
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = "#060812";
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  _drawRadioComm(ctx, state) {
    const rc = state.radioComm;
    if (!rc) return;
    const data = rc.line || getRadioComm(rc.key, rc.leaderId);
    if (!data) return;

    const elapsed = rc.duration - rc.timer;
    const enter = Math.min(1, elapsed / 0.22);
    const exit = Math.min(1, rc.timer / 0.25);
    const k = Math.min(enter, exit);
    const boxW = 486;
    const boxH = 98;
    const bx = 20 - (1 - k) * 90;
    const by = ARENA_H - boxH - 20;
    const celTick = Math.floor(state.tick / 5);

    ctx.save();
    // See-through while the player flies behind it, so it never hides bullets
    const p = state.player;
    const behind = p.x < bx + boxW + 60 && p.y > by - 60;
    this._radioFade = (this._radioFade ?? 1) + ((behind ? 0.3 : 1) - (this._radioFade ?? 1)) * 0.15;
    ctx.globalAlpha = k * 0.98 * this._radioFade;

    // 1980s Cassette-Futurism Hardware Intercom Shadow + Cream-Ivory Chassis
    ctx.fillStyle = "rgba(28, 20, 48, 0.72)";
    ctx.beginPath(); ctx.roundRect(bx + 4, by + 4, boxW, boxH, 10); ctx.fill();

    ctx.fillStyle = ORBITALS.cream;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 10); ctx.fill(); ctx.stroke();

    // Inner recessed deep-plum CRT intercom viewport
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx + 7, by + 7, boxW - 14, boxH - 14, 6); ctx.fill(); ctx.stroke();

    // Portrait thumbnail in recessed CRT monitor
    const pImg = this.assets[data.speaker.portrait];
    const px = bx + 13;
    const py = by + 13;
    const ps = boxH - 26;
    if (pImg) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(px, py, ps, ps, 4); ctx.clip();
      ctx.drawImage(pImg, px, py, ps, ps);
      ctx.fillStyle = "rgba(75, 227, 196, 0.08)";
      for (let sy = py; sy < py + ps; sy += 4) ctx.fillRect(px, sy, ps, 1);
      ctx.restore();
      ctx.strokeStyle = ORBITALS.cream;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(px, py, ps, ps, 4); ctx.stroke();
    }

    // Speaker tag + blinking coral TX tally lamp + stepped 12fps cassette VU meter
    const tx = px + ps + 12;
    const txOn = celTick % 2 === 0;
    ctx.fillStyle = txOn ? ORBITALS.coral : "#7a2c38";
    ctx.beginPath(); ctx.arc(tx + 5, by + 23, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ORBITALS.butter;
    ctx.font = "900 11.5px ui-monospace, 'Cascadia Mono', monospace";
    ctx.fillText(`CH-04 // ${data.speaker.name}`, tx + 15, by + 27);

    for (let i = 0; i < 6; i++) {
      const barH = 3 + Math.abs(Math.sin(celTick * 1.3 + i * 1.4)) * 11;
      ctx.fillStyle = i >= 4 ? ORBITALS.coral : ORBITALS.mint;
      ctx.fillRect(bx + boxW - 60 + i * 7, by + 28 - barH, 4.5, barH);
    }

    // Typewriter-wrapped warm cream CRT dialogue text
    const visibleChars = Math.min(data.text.length, Math.floor(elapsed * 58));
    const shown = data.text.slice(0, visibleChars);
    ctx.fillStyle = ORBITALS.creamHi;
    ctx.font = "650 13.5px system-ui, sans-serif";
    this._drawWrappedText(ctx, shown, tx, by + 48, boxW - ps - 38, 19);
    ctx.restore();
  }

  /** Set by main.js when a new battle song starts: songToast = {title, until} (ms clock). */
  _drawSongToast(ctx) {
    const now = performance.now();
    ctx.save();
    ctx.textBaseline = "middle";
    const song = this.songToast;
    if (song && now < song.until) {
      ctx.globalAlpha = Math.min(1, (song.until - now) / 500) * 0.9;
      ctx.font = "700 14px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(6, 9, 20, 0.8)";
      ctx.strokeText(`♪ ${song.title}`, ARENA_W - 18, 84);
      ctx.fillStyle = "#ffe49c";
      ctx.fillText(`♪ ${song.title}`, ARENA_W - 18, 84);
    }
    ctx.restore();
  }

  _drawWrappedText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = words[i];
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }

  _drawLasers(ctx, state) {
    for (const l of state.lasers) {
      ctx.save();
      // Twin beams: an energy link from the boss's front to each beam's start
      const owner = l.ownerId != null ? state.enemies.find((e) => e.id === l.ownerId) : null;
      if (owner && Math.abs(owner.y - l.y) > 18) {
        const sx = l.x + 26, sy = owner.y + Math.sign(l.y - owner.y) * Math.min(40, Math.abs(l.y - owner.y) * 0.3);
        const col = l.color || "#34d399";
        const live = l.state === "active";
        ctx.lineCap = "round";
        for (const [w, c, a] of [[live ? 16 : 7, this.look === "orbitals" ? CEL_INK : col, live ? 0.9 : 0.55], [live ? 9 : 3, col, 1], [live ? 3 : 1.2, "#f8fff9", live ? 1 : 0.8]]) {
          ctx.globalAlpha = a * (live ? 1 : 0.55 + 0.45 * Math.sin(state.tick * 0.65));
          ctx.strokeStyle = c; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(l.x - 4, sy, l.x, l.y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      if (l.state === "telegraph") {
        const pulse = 0.45 + 0.45 * Math.sin(state.tick * 0.65);
        ctx.fillStyle = `rgba(52, 211, 153, ${0.14 * pulse})`;
        ctx.fillRect(0, l.y - l.height * 0.5, l.x, l.height);
        ctx.strokeStyle = `rgba(110, 255, 190, ${0.85 * pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(0, l.y - l.height * 0.5); ctx.lineTo(l.x, l.y - l.height * 0.5);
        ctx.moveTo(0, l.y + l.height * 0.5); ctx.lineTo(l.x, l.y + l.height * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.beginPath(); ctx.moveTo(0, l.y); ctx.lineTo(l.x, l.y); ctx.stroke();
        ctx.fillStyle = "#a7f3d0";
        ctx.font = "bold 14px system-ui, sans-serif";
        ctx.fillText("⚠ MONOCLE LASER — DODGE UP OR DOWN!", 24, l.y - l.height * 0.5 - 8);
      } else if (this.look === "orbitals") {
        // Flat cel beam: halo band, ink-edged body in the beam's colour, cream core
        const col = l.color || "#34d399";
        const h = l.height;
        ctx.globalAlpha = 0.3; ctx.fillStyle = col;
        ctx.fillRect(0, l.y - h * 0.62, l.x, h * 1.24);
        ctx.globalAlpha = 1; ctx.fillStyle = CEL_INK;
        ctx.fillRect(0, l.y - h * 0.46, l.x, h * 0.92);
        ctx.fillStyle = col;
        ctx.fillRect(0, l.y - h * 0.40, l.x, h * 0.80);
        ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
        ctx.fillRect(0, l.y + h * 0.12, l.x, h * 0.28);
        ctx.fillStyle = CEL_CREAM;
        ctx.fillRect(0, l.y - h * 0.17, l.x, h * 0.26);
        ctx.beginPath(); ctx.arc(l.x, l.y, h * 0.5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = CEL_INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(l.x, l.y, h * 0.24, 0, Math.PI * 2); ctx.fillStyle = CEL_CREAM; ctx.fill();
      } else {
        ctx.fillStyle = "rgba(34, 255, 140, 0.35)";
        ctx.fillRect(0, l.y - l.height * 0.62, l.x, l.height * 1.24);
        ctx.fillStyle = "#22ff88";
        ctx.fillRect(0, l.y - l.height * 0.42, l.x, l.height * 0.84);
        ctx.fillStyle = "#f0fff8";
        ctx.fillRect(0, l.y - l.height * 0.20, l.x, l.height * 0.40);
      }
      ctx.restore();
    }

  }

  _drawPickups(ctx, state) {
    const t = state.tick * 0.08;
    const leaderId = state.leaderId || "marx";
    const metaByKind = {
      bomb: { img: this.assets.pickup_comrade, col: "#fbbf24", rgba: "rgba(251, 191, 36, 0.30)", tag: "COMRADE", size: 66 },
      hammer_weapon: { img: this.assets.pickup_hammer, col: "#f97316", rgba: "rgba(249, 115, 22, 0.32)", tag: "HAMMER", size: 58 },
      sickle_weapon: { img: this.assets.pickup_sickle, col: "#38f2ff", rgba: "rgba(56, 242, 255, 0.32)", tag: "SICKLE", size: 58 },
      propaganda: { img: this.assets.pickup_propaganda, col: "#fb7185", rgba: "rgba(251, 113, 133, 0.32)", tag: "PROPAGANDA", size: 58 },
      intervention: { img: this.assets.pickup_intervention, col: "#fde047", rgba: "rgba(253, 224, 71, 0.32)", tag: "INTERVENE", size: 58 },
      perk: { img: this.assets.pickup_perk, col: "#a78bfa", rgba: "rgba(167, 139, 250, 0.32)", tag: "PERK", size: 56 },
    };
    const powerImg = this.assets[`pickup_power_${leaderId}`] || this.assets.pickup_power_marx;
    const powerCol = leaderId === "lenin" ? "#38bdf8" : leaderId === "mao" ? "#34d399" : leaderId === "camus" ? "#60a5fa" : leaderId === "trotsky" ? "#ef4444" : "#f43f5e";
    const powerRgba = leaderId === "lenin" ? "rgba(56, 189, 248, 0.30)" : leaderId === "mao" ? "rgba(52, 211, 153, 0.30)" : "rgba(244, 63, 94, 0.32)";

    for (const pk of state.pickups) {
      const m = metaByKind[pk.kind] || { img: powerImg, col: powerCol, rgba: powerRgba, tag: "POWER", size: 56 };
      const bob = Math.sin(t * 1.45 + pk.x * 0.04) * 4.5;
      const pulse = 1 + 0.10 * Math.sin(t * 2.1 + pk.y * 0.03);
      const tilt = Math.sin(t * 1.1 + pk.x * 0.03) * 0.10;
      const drawY = pk.y + bob;

      ctx.save();
      ctx.translate(pk.x, drawY);
      const haloR = (pk.kind === "bomb" ? 38 : 34) * pulse;
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, haloR);
      grad.addColorStop(0, "rgba(255, 250, 220, 0.65)");
      grad.addColorStop(0.55, m.rgba);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, haloR, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.rotate(t * (pk.kind === "bomb" ? 0.55 : -0.65));
      ctx.strokeStyle = m.col;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.arc(0, 0, pk.kind === "bomb" ? 31 : 27, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (m.img) {
        ctx.save();
        ctx.rotate(tilt);
        ctx.shadowColor = m.col;
        ctx.shadowBlur = 14;
        ctx.drawImage(m.img, -m.size * 0.5, -m.size * 0.5, m.size, m.size);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(10, 14, 28, 0.92)";
        ctx.strokeStyle = m.col;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, pk.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      ctx.font = "900 9.5px system-ui, sans-serif";
      const tw = ctx.measureText(m.tag).width + 10;
      ctx.fillStyle = "rgba(8, 12, 24, 0.86)";
      ctx.strokeStyle = m.col;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-tw * 0.5, 22, tw, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff8dc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(m.tag, 0, 29.5);
      ctx.restore();
    }
  }

  _drawParticles(ctx, state) {
    // 1980s Kanada/Toriyama flat-cel explosions: hand-inked deep-plum cel smoke puffs & 4-point cel impact stars!
    for (const pt of state.particles) {
      const k = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.25);
      if (pt.r >= 4.2) {
        // Chunky hand-inked 1980s anime cel smoke / fireball puff
        ctx.fillStyle = k > 0.72 ? ORBITALS.creamHi : pt.color;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (0.85 + (1 - k) * 0.45), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Flat cel inner highlight crescent
        if (k > 0.35) {
          ctx.fillStyle = ORBITALS.butter;
          ctx.beginPath();
          ctx.arc(pt.x - pt.r * 0.22, pt.y - pt.r * 0.22, pt.r * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Crisp 4-point cel spark diamond
        this._drawCelStarFlare(ctx, pt.x, pt.y, pt.r * 2.3, pt.color, ORBITALS.creamHi, pt.x * 0.1);
      }
      ctx.restore();
    }
  }

  /** Dramatic life-loss explosion: triple blast shockwave, spinning hull shards & crimson breach vignette! */
  _drawPlayerHitDramatics(ctx, state) {
    const fx = state.playerDeathFx;
    if (fx) {
      const t = Math.min(1, fx.age / Math.max(0.01, fx.duration));
      ctx.save();
      // Blinding core blast flash at impact point
      if (t < 0.35) {
        const coreA = 1 - t / 0.35;
        const coreR = 24 + t * 280;
        const grad = ctx.createRadialGradient(fx.x, fx.y, 0, fx.x, fx.y, coreR);
        grad.addColorStop(0, `rgba(255, 255, 255, ${coreA * 0.95})`);
        grad.addColorStop(0.42, `rgba(253, 224, 71, ${coreA * 0.78})`);
        grad.addColorStop(0.75, `rgba(239, 68, 68, ${coreA * 0.45})`);
        grad.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, coreR, 0, Math.PI * 2); ctx.fill();
      }
      // Expanding triple shockwave rings (white -> gold -> crimson)
      const rings = [
        { rad: 18 + t * 390, col: "#ef4444", lw: 10 * (1 - t), a: (1 - t) * 0.85 },
        { rad: 10 + t * 290, col: "#fde047", lw: 6 * (1 - t), a: (1 - t) * 0.8 },
        { rad: 6 + t * 200, col: "#ffffff", lw: 4 * (1 - t), a: Math.max(0, 1 - t * 1.4) * 0.9 },
      ];
      for (const rg of rings) {
        if (rg.a <= 0.01) continue;
        ctx.globalAlpha = rg.a;
        ctx.strokeStyle = rg.col;
        ctx.lineWidth = Math.max(1.2, rg.lw);
        ctx.beginPath(); ctx.arc(fx.x, fx.y, rg.rad, 0, Math.PI * 2); ctx.stroke();
      }
      // Spinning mecha hull shards flying outward
      for (const sh of fx.shards) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t * 1.05);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-sh.w * 0.5, -sh.h * 0.4);
        ctx.lineTo(sh.w * 0.5, -sh.h * 0.15);
        ctx.lineTo(sh.w * 0.35, sh.h * 0.5);
        ctx.lineTo(-sh.w * 0.4, sh.h * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    const fl = state.playerHitFlash || 0;
    if (fl > 0) {
      ctx.save();
      // Initial stark crimson/white impact flash
      if (fl > 0.85) {
        const k = (fl - 0.85) / 0.30;
        ctx.fillStyle = `rgba(255, 235, 235, ${k * 0.58})`;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }
      // Dramatic pulsing crimson danger vignette around viewport edges
      const vigA = Math.min(0.68, fl * 0.62);
      const vg = ctx.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.5, ARENA_H * 0.28, ARENA_W * 0.5, ARENA_H * 0.5, ARENA_W * 0.65);
      vg.addColorStop(0, "rgba(220, 38, 38, 0)");
      vg.addColorStop(0.65, `rgba(185, 28, 28, ${vigA * 0.38})`);
      vg.addColorStop(1, `rgba(153, 27, 27, ${vigA})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      ctx.restore();
    }
  }

  _drawDebugOverlay(ctx, state) {
    const gapPx = measureMaxVerticalEscapeGap(state, state.player.x);
    ctx.save();
    ctx.strokeStyle = gapPx >= MIN_ESCAPE_GAP_PX ? "rgba(52, 211, 153, 0.45)" : "rgba(239, 68, 68, 0.8)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(state.player.x, PLAYER_MARGIN_Y);
    ctx.lineTo(state.player.x, ARENA_H - PLAYER_MARGIN_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(8, 12, 24, 0.88)";
    ctx.fillRect(14, ARENA_H - 44, 430, 30);
    ctx.fillStyle = gapPx >= MIN_ESCAPE_GAP_PX ? "#34d399" : "#f87171";
    ctx.font = "bold 14px monospace";
    ctx.fillText(
      `ESCAPE GAP @ X=${Math.round(state.player.x)}: ${gapPx.toFixed(0)}px (min ${MIN_ESCAPE_GAP_PX}px) | PWR LV.${state.player.power} | B=${state.enemyBullets.length}`,
      22, ARENA_H - 24
    );
    ctx.restore();
  }

  _drawHudPanelPath(ctx, x, y, w, h, cutTL = 0, cutTR = 0, cutBR = 0, cutBL = 0) {
    ctx.beginPath();
    ctx.moveTo(x + cutTL, y);
    ctx.lineTo(x + w - cutTR, y);
    ctx.lineTo(x + w, y + cutTR);
    ctx.lineTo(x + w, y + h - cutBR);
    ctx.lineTo(x + w - cutBR, y + h);
    ctx.lineTo(x + cutBL, y + h);
    ctx.lineTo(x, y + h - cutBL);
    ctx.lineTo(x, y + cutTL);
    ctx.closePath();
  }

  _drawHudStar(ctx, cx, cy, outerR, innerR, fill, stroke) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.1; ctx.stroke(); }
  }

  _drawHudGem(ctx, cx, cy, r, filled, glowPulse = 0) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.92, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.92, cy);
    ctx.closePath();
    if (filled) {
      const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, "#fef9c3");
      g.addColorStop(0.5, "#facc15");
      g.addColorStop(1, "#d97706");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = glowPulse > 0 ? "#ffffff" : "#fef08a";
      ctx.lineWidth = 1.2 + glowPulse * 0.7;
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  _drawCassetteChassis(ctx, x, y, w, h, radius = 9, accentCol = ORBITALS.coral) {
    // Hard comic-cel offset shadow in deep plum
    ctx.fillStyle = "rgba(28, 20, 48, 0.56)";
    ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w, h, radius); ctx.fill();
    // Chunky warm ivory-cream 1980s Japanese plastic hardware shell
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, ORBITALS.creamHi);
    g.addColorStop(0.55, ORBITALS.cream);
    g.addColorStop(1, ORBITALS.creamShade);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
    // Top colored manufacturer stripe clipped nicely inside bezel
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
    ctx.fillStyle = accentCol;
    ctx.fillRect(x, y, w, 4);
    ctx.restore();
    // Bold deep-plum cel ink outline
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.stroke();
    // Four tiny brass/plum cassette chassis screw rivets
    ctx.fillStyle = "#b8a682";
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 0.8;
    for (const [rx, ry] of [[x + 6, y + 9], [x + w - 6, y + 9], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 1.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  _drawHUD(ctx, state) {
    ctx.save();
    const p = state.player;
    const celTick = Math.floor(state.tick / 5);
    const leaderAccent = state.leader.accent || ORBITALS.coral;
    const isHammer = p.morph >= 0.5;
    const activeWep = isHammer
      ? (HAMMER_WEAPONS[p.hammerWeapon]?.name || "RAIL LANCE")
      : (SICKLE_WEAPONS[p.sickleWeapon]?.name || "CRESCENT FAN");

    // Soft warm-plum top feather so the cream hardware modules pop crisply over sunlit skies
    const topFade = ctx.createLinearGradient(0, 0, 0, 74);
    topFade.addColorStop(0, "rgba(28, 20, 48, 0.44)");
    topFade.addColorStop(0.7, "rgba(28, 20, 48, 0.14)");
    topFade.addColorStop(1, "rgba(28, 20, 48, 0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, ARENA_W, 74);

    // =========================================================================
    // 1. LEFT CASSETTE-FUTURISM CONSOLE: Pilot CRT · Form · Lives · Comrades · PWR · NRG
    // =========================================================================
    const lx = 10, ly = 6, lw = 550, lh = 58;
    this._drawCassetteChassis(ctx, lx, ly, lw, lh, 9, ORBITALS.coral);

    // Recessed Pilot CRT Monitor (46x46)
    const portImg = this.assets[`portrait_${state.leaderId}`];
    const px0 = lx + 12, py0 = ly + 7, ps = 44;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(px0, py0, ps, ps, 5); ctx.clip();
    ctx.fillStyle = ORBITALS.crt;
    ctx.fillRect(px0, py0, ps, ps);
    if (portImg && portImg.complete && portImg.naturalWidth > 0) {
      ctx.drawImage(portImg, px0, py0, ps, ps);
    }
    ctx.fillStyle = "rgba(75, 227, 196, 0.08)";
    for (let sy = py0; sy < py0 + ps; sy += 4) ctx.fillRect(px0, sy, ps, 1);
    ctx.restore();
    ctx.strokeStyle = (state.playerHitFlash || 0) > 0.2 ? ORBITALS.coral : ORBITALS.ink;
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.roundRect(px0, py0, ps, ps, 5); ctx.stroke();

    // Pilot Name + Active Weapon Mode CRT Badge
    const idX = lx + 64;
    ctx.font = "italic 900 13.5px system-ui, sans-serif";
    ctx.fillStyle = ORBITALS.ink;
    ctx.fillText(state.leader.name, idX, ly + 23, 128);
    if (state.ngPlus) {
      const nw = Math.min(128, ctx.measureText(state.leader.name).width);
      ctx.fillStyle = ORBITALS.coral;
      ctx.strokeStyle = ORBITALS.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(idX + nw + 6, ly + 11, 34, 14, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ORBITALS.creamHi;
      ctx.font = "900 8.5px system-ui, sans-serif";
      ctx.fillText("NG+", idX + nw + 13, ly + 21);
    }

    // Active Weapon Mode Pill (recessed deep-plum CRT display)
    const formCol = isHammer ? ORBITALS.amber : ORBITALS.mint;
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(idX, ly + 29, 166, 21, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = formCol;
    ctx.font = "900 9.5px ui-monospace, 'Cascadia Mono', monospace";
    ctx.fillText(`${isHammer ? "⚒ HAMMER" : "☭ SICKLE"} · ${activeWep}`, idX + 7, ly + 43, 152);

    // Engraved hardware seam #1
    ctx.fillStyle = "rgba(28, 20, 48, 0.22)";
    ctx.fillRect(lx + 237, ly + 10, 1.5, lh - 18);

    // COLUMN A: LIVES (Coral Cel Stars) + COMRADES (Butter Cel Gems)
    const colAX = lx + 245;
    ctx.font = "900 9.5px ui-monospace, monospace";
    ctx.fillStyle = ORBITALS.ink;
    ctx.fillText("LIVES", colAX, ly + 22);
    const maxVisLives = 5;
    const livesCount = Math.max(0, p.lives);
    const drawStars = livesCount > maxVisLives ? 4 : maxVisLives;
    for (let i = 0; i < drawStars; i++) {
      const filled = i < livesCount;
      const sx = colAX + 51 + i * 19;
      const sy = ly + 18;
      if (filled) {
        this._drawHudStar(ctx, sx, sy, 8.0, 3.6, ORBITALS.coral, ORBITALS.ink);
      } else {
        this._drawHudStar(ctx, sx, sy, 6.8, 3.0, ORBITALS.creamShade, "rgba(28, 20, 48, 0.38)");
      }
    }
    if (livesCount > maxVisLives) {
      ctx.fillStyle = ORBITALS.coral;
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.fillText(`+${livesCount - 4}`, colAX + 51 + 4 * 19 - 5, ly + 22);
    }

    const bombsCount = Math.max(0, p.bombs);
    const uniteReady = bombsCount >= 3;
    const unitePulse = uniteReady ? (celTick % 2) : 0;
    ctx.font = "900 9px ui-monospace, monospace";
    ctx.fillStyle = uniteReady ? ORBITALS.coral : ORBITALS.ink;
    ctx.fillText("COMRADE", colAX, ly + 45);
    for (let i = 0; i < MAX_COMRADES; i++) {
      const gx = colAX + 54 + i * 15;
      const gy = ly + 41;
      const filled = i < bombsCount;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 6.8);
      ctx.lineTo(gx + 6.2, gy);
      ctx.lineTo(gx, gy + 6.8);
      ctx.lineTo(gx - 6.2, gy);
      ctx.closePath();
      ctx.fillStyle = filled ? (uniteReady && unitePulse ? ORBITALS.coral : ORBITALS.butter) : ORBITALS.creamShade;
      ctx.fill();
      ctx.strokeStyle = ORBITALS.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (uniteReady) {
      ctx.fillStyle = unitePulse ? ORBITALS.coral : ORBITALS.ink;
      ctx.font = "italic 900 8.5px system-ui, sans-serif";
      ctx.fillText("UNITE!", colAX + 114, ly + 44.5);
    }

    // Engraved hardware seam #2
    ctx.fillStyle = "rgba(28, 20, 48, 0.22)";
    ctx.fillRect(lx + 400, ly + 10, 1.5, lh - 18);

    // COLUMN B: Physical Segmented LED VU Bars for PWR & NRG
    const colBX = lx + 408;
    ctx.font = "900 9.5px ui-monospace, monospace";
    ctx.fillStyle = ORBITALS.ink;
    ctx.fillText(`PWR ${p.power}`, colBX, ly + 22);
    // Recessed dark-plum VU trough for PWR
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(colBX + 42, ly + 11, 86, 14, 3); ctx.fill(); ctx.stroke();
    for (let i = 1; i <= MAX_POWER_LEVEL; i++) {
      const bx = colBX + 45 + (i - 1) * 16.4;
      const by = ly + 13.5;
      ctx.fillStyle = i <= p.power
        ? (p.power === MAX_POWER_LEVEL ? ORBITALS.butter : ORBITALS.mint)
        : "rgba(255, 255, 255, 0.10)";
      ctx.fillRect(bx, by, 13.5, 9);
    }

    // Energy 5-segment cassette deck LED meter
    const enPct = Math.max(0, Math.min(1, (p.energy ?? 100) / (p.maxEnergy || 100)));
    const enCol = p.energyDepleted
      ? (celTick % 2 === 0 ? ORBITALS.coral : ORBITALS.butter)
      : p.shieldActive ? ORBITALS.sky
      : enPct < 0.25 ? ORBITALS.amber : ORBITALS.mint;
    ctx.font = "900 9.5px ui-monospace, monospace";
    ctx.fillStyle = p.energyDepleted ? ORBITALS.coral : ORBITALS.ink;
    ctx.fillText(p.energyDepleted ? "LOW" : "NRG", colBX, ly + 45);
    const ex = colBX + 35, ey = ly + 34, ew = 93, eh = 14;
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = p.energyDepleted ? ORBITALS.coral : ORBITALS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(ex, ey, ew, eh, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = enCol;
    ctx.fillRect(ex + 2, ey + 2, (ew - 4) * enPct, eh - 4);
    ctx.fillStyle = ORBITALS.crt;
    for (let seg = 1; seg < 5; seg++) {
      ctx.fillRect(ex + (ew * seg) / 5 - 1, ey + 1, 2, eh - 2);
    }

    // =========================================================================
    // 2. CENTER BROADCAST COUNTER: SCORE + OVA-88 · 24FPS
    // =========================================================================
    const cx = 570, cy = 6, cw = 186, ch = 54;
    this._drawCassetteChassis(ctx, cx, cy, cw, ch, 9, ORBITALS.amber);

    // Recessed plum LED display screen
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(cx + 10, cy + 10, cw - 20, ch - 18, 5); ctx.fill(); ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "900 8.5px ui-monospace, monospace";
    ctx.fillStyle = ORBITALS.mint;
    ctx.fillText("OVA-88 · SCORE", cx + cw * 0.5, cy + 21);
    ctx.font = "900 20px ui-monospace, 'Cascadia Mono', monospace";
    ctx.fillStyle = ORBITALS.butter;
    ctx.fillText(String(state.score).padStart(7, "0"), cx + cw * 0.5, cy + 41);

    if (state.chain >= 2) {
      const mult = state.getMultiplier ? state.getMultiplier() : 1;
      const pw = 128, ph = 20;
      const px = cx + (cw - pw) * 0.5, py = cy + ch + 4;
      ctx.fillStyle = mult >= 4 ? ORBITALS.coral : ORBITALS.butter;
      ctx.strokeStyle = ORBITALS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = mult >= 4 ? ORBITALS.creamHi : ORBITALS.ink;
      ctx.font = "italic 900 10.5px system-ui, sans-serif";
      ctx.fillText(`CHAIN ${state.chain}  ×${mult}`, cx + cw * 0.5, py + 13.5);
    }
    ctx.textAlign = "left";

    // =========================================================================
    // 3. RIGHT TACTICAL CRT CONSOLE: BOSS MONITOR OR STAGE TAPE PROGRESS
    // =========================================================================
    const rx = 766, ry = 6, rw = 504, rh = 58;
    const boss = state.enemies.find((e) => e.isBoss || e.isMidBoss);
    this._drawCassetteChassis(ctx, rx, ry, rw, rh, 9, boss ? ORBITALS.coral : ORBITALS.mint);

    // Inner recessed CRT bezel
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(rx + 10, ry + 8, rw - 20, rh - 16, 5); ctx.fill(); ctx.stroke();

    if (boss) {
      const bossPortKey = boss.kind === "baron" ? "portrait_baron"
        : boss.kind === "hydra" ? "portrait_hydra"
        : boss.kind === "leviathan" ? "portrait_leviathan"
        : boss.kind === "reformist" ? "portrait_reformist"
        : null;
      const bPort = bossPortKey ? this.assets[bossPortKey] : null;
      const hasPort = Boolean(bPort && bPort.complete && bPort.naturalWidth > 0);
      const bPadR = hasPort ? 62 : 18;
      const bBarX = rx + 18;
      const bBarW = rw - 18 - bPadR;

      if (hasPort) {
        const bpx = rx + rw - 54, bpy = ry + 11, bps = 36;
        ctx.save();
        ctx.beginPath(); ctx.roundRect(bpx, bpy, bps, bps, 4); ctx.clip();
        ctx.drawImage(bPort, bpx, bpy, bps, bps);
        ctx.restore();
        ctx.strokeStyle = ORBITALS.coral;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(bpx, bpy, bps, bps, 4); ctx.stroke();
      }

      const tagTxt = boss.isBoss ? "⚠ BOSS" : "MID-BOSS";
      const tagW = boss.isBoss ? 54 : 62;
      ctx.fillStyle = boss.isBoss ? ORBITALS.coral : ORBITALS.amber;
      ctx.beginPath(); ctx.roundRect(bBarX, ry + 12, tagW, 14, 3); ctx.fill();
      ctx.fillStyle = ORBITALS.ink;
      ctx.font = "900 9px ui-monospace, monospace";
      ctx.fillText(tagTxt, bBarX + 6, ry + 22);

      const maxPhases = boss.maxPhases || 2;
      const curPhase = Math.max(1, boss.phase || 1);
      const pipsW = maxPhases * 14 + 30;
      ctx.fillStyle = ORBITALS.creamHi;
      ctx.font = "italic 900 12px system-ui, sans-serif";
      ctx.fillText(boss.label || boss.kind.toUpperCase(), bBarX + tagW + 8, ry + 23, Math.max(90, bBarW - tagW - pipsW - 14));

      const pipEndX = bBarX + bBarW;
      for (let ph = 1; ph <= maxPhases; ph++) {
        const px = pipEndX - (maxPhases - ph) * 14 - 7;
        const py = ry + 19;
        const alive = ph >= curPhase;
        this._drawHudGem(ctx, px, py, 5.0, alive, alive && ph === curPhase ? 0.6 : 0);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = ORBITALS.sakura;
      ctx.font = "900 9px ui-monospace, monospace";
      ctx.fillText(`P${curPhase}/${maxPhases}`, pipEndX - maxPhases * 14 - 6, ry + 22.5);
      ctx.textAlign = "left";

      // Chunky 1980s Boss HP Bar inside CRT monitor
      const hpPct = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      const by = ry + 31, bh = 14;
      ctx.fillStyle = "#2b1c40";
      ctx.beginPath(); ctx.roundRect(bBarX, by, bBarW, bh, 3); ctx.fill();
      const hpGrad = ctx.createLinearGradient(bBarX, by, bBarX + bBarW, by);
      hpGrad.addColorStop(0, ORBITALS.coral);
      hpGrad.addColorStop(0.55, ORBITALS.amber);
      hpGrad.addColorStop(1, ORBITALS.butter);
      ctx.fillStyle = hpGrad;
      ctx.beginPath(); ctx.roundRect(bBarX + 1.5, by + 1.5, Math.max(0, (bBarW - 3) * hpPct), bh - 3, 2); ctx.fill();
      // Phase boundary notches
      ctx.fillStyle = ORBITALS.crt;
      for (let k = 1; k < maxPhases; k++) {
        ctx.fillRect(bBarX + (bBarW * k) / maxPhases - 1, by, 2.2, bh);
      }
      ctx.strokeStyle = ORBITALS.cream;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bBarX, by, bBarW, bh, 3); ctx.stroke();
    } else {
      // 1980s Orbital Navigation CRT Progress Monitor
      const dur = state.stage?.duration || 245;
      const pct = Math.min(1, state.stageTime / dur);
      const zNames = enemySetKey(state) === "s5" ? state.stage?.counterZoneNames : state.stage?.zoneNames;
      const zName = zNames?.[state.zoneIndex] || "ZONE 1";
      const stageTag = state.stageIndex === 4
        ? (state.ngPlusBranch === "counter" ? "STG 04B" : "STG 04A")
        : `STG 0${state.stageIndex || 1}`;
      const barCol = state.stageIndex === 3 ? ORBITALS.butter : state.stageIndex === 2 ? ORBITALS.mint : ORBITALS.sky;
      const rBarX = rx + 20, rBarW = rw - 40;

      ctx.fillStyle = barCol;
      ctx.beginPath(); ctx.roundRect(rBarX, ry + 12, 58, 15, 3); ctx.fill();
      ctx.fillStyle = ORBITALS.ink;
      ctx.font = "900 9.5px ui-monospace, monospace";
      ctx.fillText(stageTag, rBarX + 7, ry + 23);

      ctx.fillStyle = ORBITALS.creamHi;
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText(zName, rBarX + 68, ry + 23.5, rBarW - 148);

      // Blinking REC ● 24FPS stamp + percentage
      ctx.textAlign = "right";
      ctx.fillStyle = celTick % 2 === 0 ? ORBITALS.coral : "#7a2c38";
      ctx.font = "900 9.5px ui-monospace, monospace";
      ctx.fillText("REC ●", rBarX + rBarW - 40, ry + 23);
      ctx.fillStyle = ORBITALS.butter;
      ctx.font = "900 12px ui-monospace, monospace";
      ctx.fillText(`${Math.round(pct * 100)}%`, rBarX + rBarW, ry + 23.5);
      ctx.textAlign = "left";

      // Segmented Tape Progress Track
      const py = ry + 32, ph = 12;
      ctx.fillStyle = "#2b1c40";
      ctx.beginPath(); ctx.roundRect(rBarX, py, rBarW, ph, 3); ctx.fill();
      ctx.fillStyle = barCol;
      ctx.beginPath(); ctx.roundRect(rBarX + 1.5, py + 1.5, Math.max(0, (rBarW - 3) * pct), ph - 3, 2); ctx.fill();
      ctx.fillStyle = ORBITALS.crt;
      for (let t = 1; t < 20; t++) {
        ctx.fillRect(rBarX + (rBarW * t) / 20, py, 1.5, ph);
      }
      if (pct > 0.01 && pct < 0.99) {
        const bx = rBarX + rBarW * pct;
        ctx.fillStyle = ORBITALS.creamHi;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(bx, py + ph * 0.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    // =========================================================================
    // 4. ACTIVE CRIMSONLAND PERKS STRIP (tucked cleanly under Left Console)
    // =========================================================================
    if (p.perks?.length > 0) {
      let pkX = 14;
      const pkY = 69;
      for (const entry of p.perks) {
        const pid = typeof entry === "string" ? entry : entry.id;
        const pk = CRIMSON_PERKS[pid];
        if (!pk) continue;
        const rem = typeof entry === "object" ? Math.max(0, entry.timer) : (pk.duration || 20);
        const maxT = typeof entry === "object" ? Math.max(0.1, entry.maxTimer || pk.duration || 20) : (pk.duration || 20);
        const pct = Math.max(0, Math.min(1, rem / maxT));
        const lowPulse = rem <= 4.0 && celTick % 2 === 0;
        ctx.font = "900 9.5px ui-monospace, monospace";
        const label = `${pk.name} ${rem.toFixed(1)}s`;
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = lowPulse ? ORBITALS.coral : ORBITALS.cream;
        ctx.strokeStyle = ORBITALS.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(pkX, pkY, tw, 20, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ORBITALS.crt;
        ctx.fillRect(pkX + 4, pkY + 14.5, tw - 8, 3);
        ctx.fillStyle = lowPulse ? ORBITALS.butter : pk.color;
        ctx.fillRect(pkX + 4, pkY + 14.5, (tw - 8) * pct, 3);
        ctx.fillStyle = lowPulse ? ORBITALS.creamHi : ORBITALS.ink;
        ctx.fillText(label, pkX + 8, pkY + 11.5);
        pkX += tw + 6;
      }
    }

    ctx.restore();
  }

  _drawBanner(ctx, state) {
    const bn = state.banner;
    if (!bn) return;
    const alpha = Math.min(1, bn.timer * 2.5, (bn.duration - bn.timer) * 4 + 0.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    // 1980s OVA Title Card Ribbon (warm plum band + cream & coral pinstripes!)
    ctx.fillStyle = "rgba(28, 20, 48, 0.88)";
    ctx.fillRect(0, ARENA_H * 0.42 - 46, ARENA_W, 100);
    ctx.fillStyle = ORBITALS.cream;
    ctx.fillRect(0, ARENA_H * 0.42 - 46, ARENA_W, 4);
    ctx.fillRect(0, ARENA_H * 0.42 + 50, ARENA_W, 4);
    ctx.fillStyle = ORBITALS.coral;
    ctx.fillRect(0, ARENA_H * 0.42 - 42, ARENA_W, 2.5);
    ctx.fillRect(0, ARENA_H * 0.42 + 47.5, ARENA_W, 2.5);

    ctx.textAlign = "center";
    ctx.font = "italic 900 34px system-ui, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.strokeText(bn.text, ARENA_W * 0.5, ARENA_H * 0.42 + 2);
    ctx.fillStyle = ORBITALS.butter;
    ctx.fillText(bn.text, ARENA_W * 0.5, ARENA_H * 0.42 + 2);
    if (bn.sub) {
      ctx.fillStyle = ORBITALS.creamHi;
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.fillText(bn.sub, ARENA_W * 0.5, ARENA_H * 0.42 + 34);
    }
    ctx.restore();
  }

  /**
   * Full-Canvas 1988 Japanese Mecha Anime OVA Cutscene Player (Orbitals Aesthetic)!
   * Renders widescreen hand-painted gouache cel art with Ken Burns camera motion,
   * OVA-88 REC ● 24FPS broadcast stamp, chunky cassette-futurism dialogue console,
   * and warm vintage yellow outlined VHS/LaserDisc anime subtitles + 35mm film pass.
   */
  renderCutscene(cutscene, activeDevice = "keyboard") {
    if (!cutscene) return;
    const ctx = this.ctx;
    const { data, lineIndex, charCount, elapsed } = cutscene;
    const lineElapsed = cutscene.lineElapsed ?? elapsed;
    const line = data.lines[lineIndex];
    if (!line) return;

    const bgKey = line.bgKey || data.bgKey;
    const episodeText = line.episode || data.episode;
    const titleText = line.title || data.title;
    const slideFade = Math.min(1, lineElapsed / 0.35);
    const celTick = Math.floor(elapsed * 12);

    ctx.save();
    ctx.fillStyle = ORBITALS.crtDeep;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // 1. Widescreen 1980s Hand-Painted OVA Artwork with smooth Ken Burns pan/zoom!
    const bgImg = this.assets[bgKey];
    const panT = Math.min(1, lineElapsed / 9.5);
    const dir = lineIndex % 2 === 0 ? 1 : -1;
    const pf = line.panFrom || { x: data.panFrom.x * dir, y: data.panFrom.y, scale: data.panFrom.scale };
    const pt = line.panTo || { x: data.panTo.x * dir, y: data.panTo.y, scale: data.panTo.scale };
    const scale = pf.scale + (pt.scale - pf.scale) * panT;
    const px = pf.x + (pt.x - pf.x) * panT;
    const py = pf.y + (pt.y - pf.y) * panT;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = slideFade;
      ctx.translate(ARENA_W * 0.5 + px, ARENA_H * 0.47 + py);
      ctx.scale(scale, scale);
      ctx.drawImage(bgImg, -ARENA_W * 0.5, -ARENA_H * 0.5, ARENA_W, ARENA_H);
      ctx.restore();
    }

    // Warm plum 35mm cinema lens vignette
    const vig = ctx.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.44, 240, ARENA_W * 0.5, ARENA_H * 0.48, 760);
    vig.addColorStop(0, "rgba(28, 20, 48, 0)");
    vig.addColorStop(1, "rgba(28, 20, 48, 0.58)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // 2. Vintage 1988 OVA Top Broadcast Header Bar
    ctx.fillStyle = "rgba(26, 19, 46, 0.94)";
    ctx.fillRect(0, 0, ARENA_W, 56);
    ctx.fillStyle = ORBITALS.cream;
    ctx.fillRect(0, 54, ARENA_W, 2.5);
    ctx.fillStyle = ORBITALS.coral;
    ctx.fillRect(0, 51.5, ARENA_W, 2.5);

    ctx.fillStyle = ORBITALS.mint;
    ctx.font = "900 12px ui-monospace, 'Cascadia Mono', monospace";
    ctx.fillText(`OVA-88 // ${episodeText}`, 28, 23);
    ctx.fillStyle = ORBITALS.creamHi;
    ctx.font = "italic 900 21px system-ui, sans-serif";
    ctx.fillText(titleText, 28, 46);

    // Top-right vintage 1988 LaserDisc REC ● 24FPS stamp
    const recOn = celTick % 2 === 0;
    ctx.textAlign = "right";
    ctx.fillStyle = recOn ? ORBITALS.coral : "#7a2c38";
    ctx.font = "900 12px ui-monospace, monospace";
    ctx.fillText("● REC  24FPS  STEREO HI-FI", ARENA_W - 210, 34);
    ctx.textAlign = "left";

    // 3. Bottom Chunky Cassette-Futurism Dialogue Console + Expressive 1980s Cel Portrait
    const boxY = ARENA_H - 196;
    const boxH = 176;
    const boxX = 34;
    const boxW = ARENA_W - 68;

    this._drawCassetteChassis(ctx, boxX, boxY, boxW, boxH, 12, ORBITALS.coral);

    // Recessed deep-plum LaserDisc CRT screen inside the cream bezel
    ctx.fillStyle = ORBITALS.crt;
    ctx.strokeStyle = ORBITALS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(boxX + 10, boxY + 10, boxW - 20, boxH - 20, 7); ctx.fill(); ctx.stroke();

    // Portrait frame (left for hero pilot, right for villain!)
    const pSize = 144;
    const isRight = line.side === "right";
    const portX = isRight ? boxX + boxW - pSize - 18 : boxX + 18;
    const portY = boxY + 16;
    const pImg = this.assets[line.speaker.portrait];
    if (pImg) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(portX, portY, pSize, pSize, 6); ctx.clip();
      ctx.drawImage(pImg, portX, portY, pSize, pSize);
      ctx.fillStyle = "rgba(75, 227, 196, 0.06)";
      for (let sy = portY; sy < portY + pSize; sy += 4) ctx.fillRect(portX, sy, pSize, 1);
      ctx.restore();
      ctx.strokeStyle = ORBITALS.cream;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(portX, portY, pSize, pSize, 6); ctx.stroke();
    }

    // Speaker Nameplate + Callsign
    const textX = isRight ? boxX + 28 : boxX + pSize + 38;
    const textMaxW = boxW - pSize - 74;
    ctx.fillStyle = ORBITALS.coral;
    ctx.font = "900 18px system-ui, sans-serif";
    ctx.fillText(line.speaker.name, textX, boxY + 40);
    const nameW = ctx.measureText(line.speaker.name).width;

    ctx.fillStyle = ORBITALS.mint;
    ctx.font = "800 12.5px ui-monospace, monospace";
    ctx.fillText(`// ${line.speaker.callsign}`, textX + nameW + 14, boxY + 39);

    // Warm cream divider line
    ctx.fillStyle = "rgba(244, 236, 214, 0.28)";
    ctx.fillRect(textX, boxY + 50, textMaxW, 1.5);

    // Vintage 1980s LaserDisc Anime Subtitles (warm butter-yellow with crisp deep-plum ink contour!)
    const shownText = line.text.slice(0, Math.floor(charCount));
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillStyle = ORBITALS.ink;
    this._drawWrappedText(ctx, shownText, textX + 2, boxY + 86, textMaxW, 31);
    ctx.fillStyle = "#ffe992";
    this._drawWrappedText(ctx, shownText, textX, boxY + 84, textMaxW, 31);

    // Auto-playing cinema scene footer
    const skipHint = activeDevice === "gamepad" ? "AUTO-PLAYING  •  [START / A] SKIP" : "AUTO-PLAYING  •  [ENTER / SPACE] SKIP";
    ctx.fillStyle = ORBITALS.creamShade;
    ctx.font = "800 12.5px ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `REEL ${lineIndex + 1}/${data.lines.length}   •   ${skipHint}`,
      textX + textMaxW,
      boxY + boxH - 18
    );
    ctx.textAlign = "left";
    ctx.restore();

    // Apply 35mm analog film grain & warm coral optical halation to cutscenes too!
    if (this.look === "orbitals") this._applyOrbitalsFilmPass(ctx, Math.floor(elapsed * 60));
  }
}
