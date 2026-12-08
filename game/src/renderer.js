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

import { ARENA_H, ARENA_W, CRIMSON_PERKS, HAMMER_WEAPONS, MAX_POWER_LEVEL, MIN_ESCAPE_GAP_PX, PLAYER_HITBOX_R, PLAYER_MARGIN_Y, SICKLE_WEAPONS } from "./constants.js";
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
  lime: { outer: "rgba(45, 255, 115, 0.48)", mid: "#2eff7b", core: "#f0fff4" },
  gold: { outer: "rgba(255, 196, 36, 0.48)", mid: "#ffc824", core: "#fffce6" },
  magenta: { outer: "rgba(255, 45, 138, 0.50)", mid: "#ff2e8c", core: "#ffeef6" },
  cyan: { outer: "rgba(45, 232, 255, 0.48)", mid: "#36ecff", core: "#f0fdff" },
};

const HAND_LEFT_FRAMES = [0, 1, 2, 3, 4, 3, 7];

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
    this.stars = Array.from({ length: 95 }, (_, i) => ({
      x: (i * 197) % ARENA_W,
      y: (i * 131 + 43) % ARENA_H,
      s: 1 + (i % 3),
      spd: 35 + (i % 5) * 32,
      alpha: 0.22 + (i % 5) * 0.14,
    }));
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
      cutin_marx: `${this.assetBase}/cutin_marx.webp`,
      cutin_lenin: `${this.assetBase}/cutin_lenin.webp`,
      cutin_mao: `${this.assetBase}/cutin_mao.webp`,
      cutin_rosa: `${this.assetBase}/cutin_rosa.webp`,
      cutin_camus: `${this.assetBase}/cutin_camus.webp`,
      portrait_marx: `${this.assetBase}/portrait_marx.webp`,
      portrait_lenin: `${this.assetBase}/portrait_lenin.webp`,
      portrait_mao: `${this.assetBase}/portrait_mao.webp`,
      portrait_rosa: `${this.assetBase}/portrait_rosa.webp`,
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
    this._drawCutin(ctx, state);
    this._drawRadioComm(ctx, state);
    this._drawSubtitle(ctx, state);
    this._drawHUD(ctx, state);
    this._drawBanner(ctx, state);
    if (inGattaiVideo) this._drawRevolutionRobot(ctx, state);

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
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    // Outer soft flame cone
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, coreCol);
    grad.addColorStop(0.45, outerCol);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.6);
    ctx.quadraticCurveTo(len * 0.55, -width * 0.35, len, 0);
    ctx.quadraticCurveTo(len * 0.55, width * 0.35, 0, width * 0.6);
    ctx.closePath();
    ctx.fill();
    // Bright white-hot inner plasma core
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.25);
    ctx.lineTo(len * 0.52, 0);
    ctx.lineTo(0, width * 0.25);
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

    // Natural living flight bob + firing recoil kickback!
    const bobY = Math.sin(p.hoverPhase) * (p.morph < 0.5 ? 2.6 : 4.2);
    const drawX = p.x - p.recoil;
    const drawY = p.y + bobY;

    const exactFrame = p.morph * 7.0;
    const f0 = Math.min(7, Math.floor(exactFrame));
    const f1 = Math.min(7, f0 + 1);
    const frac = exactFrame - f0;
    const isMorphing = p.morph > 0.01 && p.morph < 0.99;

    const drawSize = 114 + p.morph * 22;
    const tilt = p.bank * (0.16 * (1 - p.morph) + 0.06 * p.morph);

    // LIVE FLICKERING PROCEDURAL AFTERBURNER PLUMES (reacts to boost/brake!)
    const flicker = 0.82 + 0.34 * Math.sin(state.tick * 1.45) * Math.cos(state.tick * 0.9);
    const boostScale = Math.max(0.55, 1.0 + p.thrust * 0.65);
    if (p.morph < 0.45) {
      for (const [jx, jy] of L.planeJets) {
        const len = (36 + p.power * 4) * boostScale * flicker;
        this._drawDynamicThrusterFlame(ctx, drawX + jx, drawY + jy, len, 13 * boostScale, L.thrusterColor, L.thrusterCore, Math.PI + tilt * 0.5);
      }
    } else if (p.morph > 0.55) {
      for (const [jx, jy] of L.robotJets) {
        const len = 30 * (0.9 + 0.25 * Math.sin(state.tick * 1.3 + jx));
        this._drawDynamicThrusterFlame(ctx, drawX + jx, drawY + jy, len, 11, L.thrusterColor, L.thrusterCore, Math.PI * 0.68);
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

    // Crisp muzzle flash burst on every shot!
    if (p.muzzleFlash > 0) {
      const mf = p.muzzleFlash / 0.065;
      ctx.save();
      ctx.globalAlpha = mf * 0.85;
      ctx.fillStyle = L.glow;
      ctx.beginPath();
      ctx.arc(drawX + 46, drawY, 12 * mf, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(drawX + 48, drawY, 6 * mf, 0, Math.PI * 2);
      ctx.fill();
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

        const img = this.assets.revolution_robot;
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
      const img = this.assets.revolution_robot;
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
        if (this.assets.revolution_robot) ctx.drawImage(this.assets.revolution_robot, -162, -162, 324, 324);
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
    for (const st of state.scoreStars) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.age * 8);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 9 : 3.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

  }

  _drawPlayerBullets(ctx, state) {
    for (const b of state.playerBullets) {
      ctx.save();
      ctx.fillStyle = b.color;
      if (b.beam) {
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 12;
        ctx.fillRect(b.x - 24, b.y - b.r * 0.55, 48, b.r * 1.1);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(b.x - 20, b.y - b.r * 0.24, 40, b.r * 0.48);
      } else {
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.r * 1.9, b.r * 0.72, Math.atan2(b.vy, b.vx), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.r * 1.1, b.r * 0.36, Math.atan2(b.vy, b.vx), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

  }

  _drawEnemyBullets(ctx, state) {
    for (const b of state.enemyBullets) {
      const pal = BULLET_PALETTE[b.color] || BULLET_PALETTE.lime;
      if (b.parryable) {
        // Gleaming gold-and-cyan rotating PARRYABLE orb — unmistakably signals Iron Curtain Parry!
        const pulse = 0.88 + 0.18 * Math.sin(state.tick * 0.45);
        ctx.save();
        ctx.translate(b.x, b.y);
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r * 2.4 * pulse);
        aura.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        aura.addColorStop(0.4, "rgba(253, 224, 71, 0.82)");
        aura.addColorStop(0.75, "rgba(56, 242, 255, 0.36)");
        aura.addColorStop(1, "rgba(56, 242, 255, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 2.4 * pulse, 0, Math.PI * 2); ctx.fill();

        // Rotating gold diamond parry ring
        ctx.save();
        ctx.rotate(state.tick * 0.14);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3;
        const dr = b.r * 1.32;
        ctx.setLineDash([b.r * 1.1, b.r * 0.55]);
        ctx.beginPath(); ctx.arc(0, 0, dr * 1.3, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.65, 0, Math.PI * 2); ctx.fill();
        ctx.translate(-b.x, -b.y);
        drawParryShotArt(ctx, this.assets, b, state);
        ctx.translate(b.x, b.y);
        ctx.fillStyle = "#fde047";
        ctx.font = "900 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PARRY", 0, -b.r - 16);
        ctx.restore();
      } else if (b.shape === "coin") {
        // Spinning golden Wall Street bullion coin!
        const spinW = Math.max(0.38, Math.abs(Math.cos(b.age * 8 + b.x * 0.02)));
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.85, 0, Math.PI * 2); ctx.fill();
        ctx.scale(spinW, 1);
        ctx.fillStyle = "#f59e0b";
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fffbeb";
        ctx.font = `900 ${Math.round(b.r * 1.35)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 0.5);
        ctx.restore();
      } else if (b.shape === "needle") {
        // Sleek velocity-aligned arcade laser dart!
        const ang = Math.atan2(b.vy, b.vx);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.ellipse(0, 0, b.r * 2.4, b.r * 1.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.beginPath();
        ctx.moveTo(b.r * 2.1, 0);
        ctx.lineTo(-b.r * 1.6, -b.r * 0.85);
        ctx.lineTo(-b.r * 0.9, 0);
        ctx.lineTo(-b.r * 1.6, b.r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.core;
        ctx.beginPath(); ctx.ellipse(b.r * 0.2, 0, b.r * 0.95, b.r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (b.shape === "diamond") {
        // Emerald ticker-tape crystal diamond!
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.age * 5);
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.85, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.beginPath();
        ctx.moveTo(0, -b.r * 1.35); ctx.lineTo(b.r * 1.35, 0);
        ctx.lineTo(0, b.r * 1.35); ctx.lineTo(-b.r * 1.35, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.core;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.52, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = pal.outer;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.95, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.core;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.62, 0, Math.PI * 2); ctx.fill();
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
    const boxW = 470;
    const boxH = 92;
    const bx = 22 - (1 - k) * 90;
    const by = ARENA_H - boxH - 22;

    ctx.save();
    ctx.globalAlpha = k * 0.96;
    ctx.fillStyle = "rgba(8, 12, 26, 0.90)";
    ctx.strokeStyle = data.speaker.color;
    ctx.lineWidth = 2;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx, by, boxW, boxH);

    // Portrait thumbnail with live cockpit radio scanlines
    const pImg = this.assets[data.speaker.portrait];
    const px = bx + 8;
    const py = by + 8;
    const ps = boxH - 16;
    if (pImg) {
      ctx.drawImage(pImg, px, py, ps, ps);
      ctx.fillStyle = "rgba(56, 242, 255, 0.08)";
      for (let sy = py; sy < py + ps; sy += 4) ctx.fillRect(px, sy, ps, 1);
      ctx.strokeStyle = data.speaker.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, py, ps, ps);
    }

    // Speaker tag + animated live radio waveform bars
    const tx = px + ps + 12;
    ctx.fillStyle = data.speaker.color;
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.fillText(`● COMMS — ${data.speaker.name}`, tx, by + 22);

    for (let i = 0; i < 6; i++) {
      const barH = 4 + Math.abs(Math.sin(state.tick * 0.35 + i * 1.3)) * 10;
      ctx.fillStyle = "#38f2ff";
      ctx.fillRect(bx + boxW - 52 + i * 7, by + 22 - barH, 4, barH);
    }

    // Typewriter-wrapped radio text
    const visibleChars = Math.min(data.text.length, Math.floor(elapsed * 58));
    const shown = data.text.slice(0, visibleChars);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 13.5px system-ui, sans-serif";
    this._drawWrappedText(ctx, shown, tx, by + 44, boxW - ps - 30, 19);
    ctx.restore();
  }

  /** Set by main.js: subtitle = hero one-liner {name, color, text, until}, songToast = {title, until} (ms clock). */
  _drawSubtitle(ctx, state) {
    const now = performance.now();
    const sub = this.subtitle;
    ctx.save();
    ctx.textBaseline = "middle";
    if (sub && now < sub.until) {
      ctx.globalAlpha = Math.min(1, (sub.until - now) / 250);
      ctx.font = "italic 700 17px system-ui, sans-serif";
      const tag = `${sub.name}: `;
      const tagW = ctx.measureText(tag).width;
      const w = tagW + ctx.measureText(sub.text).width + 28;
      const left = state.radioComm ? 500 : 0; // keep clear of the radio box
      const x = Math.max(left + 4, (left + ARENA_W - w) / 2);
      const y = ARENA_H - 34;
      ctx.fillStyle = "rgba(6, 9, 20, 0.72)";
      ctx.fillRect(x, y - 16, w, 32);
      ctx.fillStyle = sub.color;
      ctx.fillRect(x, y - 16, 4, 32);
      ctx.fillText(tag, x + 14, y + 1);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(sub.text, x + 14 + tagW, y + 1);
    }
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
    const powerCol = leaderId === "lenin" ? "#38bdf8" : leaderId === "mao" ? "#34d399" : leaderId === "camus" ? "#60a5fa" : "#f43f5e";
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
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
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

  _drawCutin(ctx, state) {
    const c = state.cutin;
    if (!c) return;
    const port = this.assets[`portrait_${c.leaderId}`] || this.assets[`cutin_${c.leaderId}`];
    if (!port) return;
    const t = 1 - c.timer / c.duration;
    let alpha = 1;
    let slideX = 0;
    if (t < 0.14) {
      const k = t / 0.14; slideX = -(1 - k) * 140; alpha = k;
    } else if (t > 0.78) {
      const k = (t - 0.78) / 0.22; slideX = -k * 120; alpha = 1 - k;
    }

    // Compact, non-blocking top-left anime callout card (keeps 92%+ of the battlefield & bullets completely clear!)
    const cardX = 16 + slideX;
    const cardY = (state.player?.perks?.length > 0) ? 98 : 74;
    const cardW = 368;
    const cardH = 58;
    ctx.save();
    ctx.globalAlpha = alpha * 0.90;

    // Angled sleek HUD card with translucent glass fill
    ctx.beginPath();
    ctx.moveTo(cardX, cardY);
    ctx.lineTo(cardX + cardW, cardY);
    ctx.lineTo(cardX + cardW - 14, cardY + cardH);
    ctx.lineTo(cardX, cardY + cardH);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(12, 10, 24, 0.80)";
    ctx.fillRect(cardX, cardY, cardW, cardH);

    // Crisp portrait/cut-in thumbnail inset on the left side of the card
    if (port && port.complete && port.naturalWidth > 0) {
      ctx.drawImage(port, cardX + 2, cardY + 2, 54, 54);
    }
    const grad = ctx.createLinearGradient(cardX + 54, 0, cardX + cardW, 0);
    grad.addColorStop(0, "rgba(234, 181, 56, 0.16)");
    grad.addColorStop(1, "rgba(12, 10, 24, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(cardX + 54, cardY, cardW - 54, cardH);
    ctx.restore();

    // Thin gold top/left accent stroke
    ctx.strokeStyle = "rgba(250, 204, 21, 0.82)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX, cardY);
    ctx.lineTo(cardX + cardW, cardY);
    ctx.lineTo(cardX + cardW - 14, cardY + cardH);
    ctx.lineTo(cardX, cardY + cardH);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#fde047";
    ctx.font = "900 10px system-ui, sans-serif";
    ctx.fillText("COMRADE CALLOUT", cardX + 66, cardY + 20);

    ctx.fillStyle = "#fff7e0";
    ctx.font = "italic 900 17px system-ui, sans-serif";
    ctx.fillText(c.title, cardX + 66, cardY + 43, cardW - 86);
    ctx.restore();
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

  _drawHUD(ctx, state) {
    ctx.save();
    const p = state.player;
    const leaderAccent = state.leader.accent || "#ef4444";
    const isHammer = p.morph >= 0.5;
    const activeWep = isHammer
      ? (HAMMER_WEAPONS[p.hammerWeapon]?.name || "RAIL LANCE")
      : (SICKLE_WEAPONS[p.sickleWeapon]?.name || "CRESCENT FAN");

    // Soft top vignette feather so the floating anime cockpit wings stay razor-legible over bright skies
    const topFade = ctx.createLinearGradient(0, 0, 0, 74);
    topFade.addColorStop(0, "rgba(4, 7, 16, 0.76)");
    topFade.addColorStop(0.68, "rgba(4, 7, 16, 0.30)");
    topFade.addColorStop(1, "rgba(4, 7, 16, 0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, ARENA_W, 74);

    // =========================================================================
    // 1. LEFT COCKPIT WING: Pilot Portrait · Weapon Form · Lives · Comrades · Power · Energy
    // =========================================================================
    const lx = 10, ly = 6, lw = 548, lh = 56;
    const leftGrad = ctx.createLinearGradient(lx, ly, lx, ly + lh);
    leftGrad.addColorStop(0, "rgba(11, 16, 34, 0.90)");
    leftGrad.addColorStop(1, "rgba(7, 10, 22, 0.84)");
    this._drawHudPanelPath(ctx, lx, ly, lw, lh, 6, 0, 14, 4);
    ctx.fillStyle = leftGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(234, 181, 56, 0.62)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Signature pilot color accent bar along top-left bevel
    ctx.fillStyle = leaderAccent;
    ctx.fillRect(lx + 6, ly, 168, 2.5);

    // Pilot Portrait Inset (46x46 beveled anime frame)
    const portImg = this.assets[`portrait_${state.leaderId}`];
    const px0 = lx + 7, py0 = ly + 5, ps = 46;
    ctx.save();
    this._drawHudPanelPath(ctx, px0, py0, ps, ps, 4, 4, 4, 4);
    ctx.clip();
    ctx.fillStyle = "#0b1124";
    ctx.fillRect(px0, py0, ps, ps);
    if (portImg && portImg.complete && portImg.naturalWidth > 0) {
      ctx.drawImage(portImg, px0, py0, ps, ps);
    }
    // Subtle anime CRT cockpit scanline sheen
    ctx.fillStyle = "rgba(56, 242, 255, 0.08)";
    for (let sy = py0; sy < py0 + ps; sy += 4) ctx.fillRect(px0, sy, ps, 1);
    ctx.restore();
    this._drawHudPanelPath(ctx, px0, py0, ps, ps, 4, 4, 4, 4);
    ctx.strokeStyle = (state.playerHitFlash || 0) > 0.2 ? "#ef4444" : leaderAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Pilot Name + Form/Weapon Pill (strictly clamped to x=62..230 so it never crowds gauges)
    const idX = lx + 61;
    ctx.font = "italic 900 13.5px system-ui, sans-serif";
    ctx.fillStyle = "#fff6e0";
    ctx.fillText(state.leader.name, idX, ly + 22, 128);
    if (state.ngPlus) {
      const nw = Math.min(128, ctx.measureText(state.leader.name).width);
      ctx.fillStyle = "rgba(244, 63, 94, 0.28)";
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(idX + nw + 6, ly + 10, 34, 14, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fda4af";
      ctx.font = "900 8.5px system-ui, sans-serif";
      ctx.fillText("NG+", idX + nw + 13, ly + 20);
    }

    // Active Weapon Mode Badge
    const formCol = isHammer ? "#fb923c" : "#38f2ff";
    const formBg = isHammer ? "rgba(251, 146, 60, 0.16)" : "rgba(56, 242, 255, 0.14)";
    ctx.fillStyle = formBg;
    ctx.strokeStyle = isHammer ? "rgba(251, 146, 60, 0.55)" : "rgba(56, 242, 255, 0.50)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(idX, ly + 29, 168, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = formCol;
    ctx.font = "900 9.5px system-ui, sans-serif";
    ctx.fillText(`${isHammer ? "⚒ HAMMER" : "☭ SICKLE"} · ${activeWep}`, idX + 7, ly + 42.5, 154);

    // Subtle vertical cockpit divider #1
    ctx.fillStyle = "rgba(234, 181, 56, 0.24)";
    ctx.fillRect(lx + 236, ly + 8, 1, lh - 16);

    // COLUMN A (x=254..410): LIVES (top) + COMRADES (bottom) — stacked cleanly, zero overlap!
    const colAX = lx + 245;
    // Row 1: LIVES (up to 5 crisp glowing crimson-rose stars; >5 gracefully shows +N)
    ctx.font = "900 9.5px system-ui, sans-serif";
    ctx.fillStyle = "#fda4af";
    ctx.fillText("LIVES", colAX, ly + 21);
    const maxVisLives = 5;
    const livesCount = Math.max(0, p.lives);
    const drawStars = livesCount > maxVisLives ? 4 : maxVisLives;
    for (let i = 0; i < drawStars; i++) {
      const filled = i < livesCount;
      const sx = colAX + 54 + i * 19;
      const sy = ly + 17;
      if (filled) {
        this._drawHudStar(ctx, sx, sy, 7.6, 3.4, "#fb7185", "#ffe4e6");
      } else {
        this._drawHudStar(ctx, sx, sy, 6.8, 3.0, "rgba(15, 23, 42, 0.72)", "rgba(148, 163, 184, 0.28)");
      }
    }
    if (livesCount > maxVisLives) {
      ctx.fillStyle = "#ffe4e6";
      ctx.font = "900 10.5px system-ui, sans-serif";
      ctx.fillText(`+${livesCount - 4}`, colAX + 54 + 4 * 19 - 5, ly + 21);
    }

    // Row 2: COMRADES (3 beveled golden diamond gems + pulsing UNITE glow at 3/3!)
    const bombsCount = Math.max(0, p.bombs);
    const uniteReady = bombsCount >= 3;
    const unitePulse = uniteReady ? 0.5 + 0.5 * Math.sin(state.tick * 0.22) : 0;
    ctx.font = "900 9px system-ui, sans-serif";
    ctx.fillStyle = uniteReady ? "#fde047" : "#eab538";
    ctx.fillText("COMRADE", colAX, ly + 44);
    for (let i = 0; i < 3; i++) {
      const gx = colAX + 60 + i * 21;
      const gy = ly + 40;
      if (i < bombsCount && uniteReady) {
        ctx.save();
        ctx.shadowColor = "#fde047";
        ctx.shadowBlur = 7 + unitePulse * 6;
        this._drawHudGem(ctx, gx, gy, 7.8, true, unitePulse);
        ctx.restore();
      } else {
        this._drawHudGem(ctx, gx, gy, 7.4, i < bombsCount, 0);
      }
    }
    if (uniteReady) {
      ctx.fillStyle = `rgba(254, 240, 138, ${(0.72 + unitePulse * 0.28).toFixed(2)})`;
      ctx.font = "italic 900 8.5px system-ui, sans-serif";
      ctx.fillText("UNITE!", colAX + 116, ly + 43.5);
    } else if (bombsCount > 3) {
      ctx.fillStyle = "#fde047";
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.fillText(`+${bombsCount - 3}`, colAX + 118, ly + 44);
    }

    // Subtle vertical cockpit divider #2
    ctx.fillStyle = "rgba(234, 181, 56, 0.24)";
    ctx.fillRect(lx + 402, ly + 8, 1, lh - 16);

    // COLUMN B (x=420..548): POWER (top) + ENERGY (bottom) — slanted mecha bars!
    const colBX = lx + 410;
    ctx.font = "900 9.5px system-ui, sans-serif";
    ctx.fillStyle = p.power === MAX_POWER_LEVEL ? "#fde047" : "#7dd3fc";
    ctx.fillText(`PWR ${p.power}`, colBX, ly + 21);
    for (let i = 1; i <= MAX_POWER_LEVEL; i++) {
      const bx = colBX + 43 + (i - 1) * 19;
      const by = ly + 11;
      const bw = 15, bh = 11;
      ctx.beginPath();
      ctx.moveTo(bx + 3, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw - 3, by + bh);
      ctx.lineTo(bx, by + bh);
      ctx.closePath();
      if (i <= p.power) {
        ctx.fillStyle = p.power === MAX_POWER_LEVEL ? "#fde047" : "#38f2ff";
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
        ctx.fill();
        ctx.strokeStyle = "rgba(100, 116, 139, 0.35)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }

    // Energy 5-segment slanted reactor gauge
    const enPct = Math.max(0, Math.min(1, (p.energy ?? 100) / (p.maxEnergy || 100)));
    const enCol = p.energyDepleted
      ? (Math.floor(state.tick / 5) % 2 === 0 ? "#ef4444" : "#fca5a5")
      : p.shieldActive ? "#a5f3fc"
      : enPct < 0.25 ? "#f59e0b" : "#38f2ff";
    ctx.font = "900 9.5px system-ui, sans-serif";
    ctx.fillStyle = p.energyDepleted ? "#fca5a5" : "#bae6fd";
    ctx.fillText(p.energyDepleted ? "LOW" : "NRG", colBX, ly + 44);
    const ex = colBX + 35, ey = ly + 34, ew = 86, eh = 12;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex + 4, ey);
    ctx.lineTo(ex + ew, ey);
    ctx.lineTo(ex + ew - 4, ey + eh);
    ctx.lineTo(ex, ey + eh);
    ctx.closePath();
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = enCol;
    ctx.fillRect(ex, ey, ew * enPct, eh);
    // 4 crisp dividers splitting bar into 5 chunks (each = 1/5 LT Rapid Burst cost)
    ctx.strokeStyle = "rgba(6, 10, 22, 0.82)";
    ctx.lineWidth = 1.6;
    for (let seg = 1; seg < 5; seg++) {
      const sx = ex + (ew * seg) / 5;
      ctx.beginPath(); ctx.moveTo(sx + 2, ey); ctx.lineTo(sx - 2, ey + eh); ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(ex + 4, ey);
    ctx.lineTo(ex + ew, ey);
    ctx.lineTo(ex + ew - 4, ey + eh);
    ctx.lineTo(ex, ey + eh);
    ctx.closePath();
    ctx.strokeStyle = p.energyDepleted ? "#ef4444" : "rgba(56, 242, 255, 0.78)";
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // =========================================================================
    // 2. CENTER TELEMETRY CREST: Score & Floating Combo Multiplier
    // =========================================================================
    const cx = 568, cy = 6, cw = 186, ch = 50;
    const centerGrad = ctx.createLinearGradient(cx, cy, cx, cy + ch);
    centerGrad.addColorStop(0, "rgba(14, 18, 36, 0.92)");
    centerGrad.addColorStop(1, "rgba(8, 10, 22, 0.84)");
    this._drawHudPanelPath(ctx, cx, cy, cw, ch, 12, 12, 12, 12);
    ctx.fillStyle = centerGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(234, 181, 56, 0.72)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Thin crimson-gold highlight crest along top center
    ctx.fillStyle = "#eab538";
    ctx.fillRect(cx + 32, cy, cw - 64, 2.2);

    ctx.textAlign = "center";
    ctx.font = "900 9px system-ui, sans-serif";
    ctx.fillStyle = "#eab538";
    ctx.fillText("SCORE", cx + cw * 0.5, cy + 16);
    ctx.font = "900 20px ui-monospace, 'Cascadia Mono', monospace";
    ctx.fillStyle = "#fff8e1";
    ctx.fillText(String(state.score).padStart(7, "0"), cx + cw * 0.5, cy + 39);

    if (state.chain >= 2) {
      const mult = state.getMultiplier ? state.getMultiplier() : 1;
      const pillCol = mult >= 4 ? "#fde047" : "#38f2ff";
      const pw = 122, ph = 18;
      const px = cx + (cw - pw) * 0.5, py = cy + ch + 3;
      ctx.fillStyle = "rgba(8, 12, 26, 0.88)";
      ctx.strokeStyle = pillCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pillCol;
      ctx.font = "italic 900 10.5px system-ui, sans-serif";
      ctx.fillText(`CHAIN ${state.chain}  ×${mult}`, cx + cw * 0.5, py + 12.5);
    }
    ctx.textAlign = "left";

    // =========================================================================
    // 3. RIGHT TACTICAL WING: Boss Threat Gauge (with Portrait + Phase Pips) OR Stage Radar
    // =========================================================================
    const rx = 764, ry = 6, rw = 506, rh = 56;
    const boss = state.enemies.find((e) => e.isBoss || e.isMidBoss);
    const rightGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    if (boss) {
      rightGrad.addColorStop(0, "rgba(34, 10, 18, 0.92)");
      rightGrad.addColorStop(1, "rgba(14, 7, 16, 0.86)");
    } else {
      rightGrad.addColorStop(0, "rgba(11, 16, 34, 0.90)");
      rightGrad.addColorStop(1, "rgba(7, 10, 22, 0.84)");
    }
    this._drawHudPanelPath(ctx, rx, ry, rw, rh, 0, 6, 4, 14);
    ctx.fillStyle = rightGrad;
    ctx.fill();
    ctx.strokeStyle = boss ? "rgba(248, 113, 113, 0.78)" : "rgba(234, 181, 56, 0.62)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (boss) {
      const bossPortKey = boss.kind === "baron" ? "portrait_baron"
        : boss.kind === "hydra" ? "portrait_hydra"
        : boss.kind === "leviathan" ? "portrait_leviathan"
        : boss.kind === "reformist" ? "portrait_reformist"
        : null;
      const bPort = bossPortKey ? this.assets[bossPortKey] : null;
      const hasPort = Boolean(bPort && bPort.complete && bPort.naturalWidth > 0);
      const bPadR = hasPort ? 60 : 14;
      const bBarX = rx + 18;
      const bBarW = rw - 18 - bPadR;

      // Top danger accent bar
      ctx.fillStyle = boss.isBoss ? "#ef4444" : "#f59e0b";
      ctx.fillRect(rx + rw - 180, ry, 174, 2.5);

      // Boss Portrait Thumbnail (far right of Right Wing!)
      if (hasPort) {
        const bpx = rx + rw - 52, bpy = ry + 5, bps = 46;
        ctx.save();
        this._drawHudPanelPath(ctx, bpx, bpy, bps, bps, 4, 4, 4, 4);
        ctx.clip();
        ctx.drawImage(bPort, bpx, bpy, bps, bps);
        ctx.fillStyle = "rgba(239, 68, 68, 0.10)";
        for (let sy = bpy; sy < bpy + bps; sy += 4) ctx.fillRect(bpx, sy, bps, 1);
        ctx.restore();
        this._drawHudPanelPath(ctx, bpx, bpy, bps, bps, 4, 4, 4, 4);
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Boss Tag + Name + Phase Pips
      const tagTxt = boss.isBoss ? "⚠ BOSS" : "MID-BOSS";
      const tagCol = boss.isBoss ? "#fca5a5" : "#fde047";
      ctx.fillStyle = boss.isBoss ? "rgba(220, 38, 38, 0.35)" : "rgba(217, 119, 6, 0.32)";
      ctx.strokeStyle = tagCol;
      ctx.lineWidth = 1;
      const tagW = boss.isBoss ? 54 : 62;
      ctx.beginPath(); ctx.roundRect(bBarX, ry + 8, tagW, 15, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = tagCol;
      ctx.font = "900 9px system-ui, sans-serif";
      ctx.fillText(tagTxt, bBarX + 6, ry + 18.5);

      const maxPhases = boss.maxPhases || 2;
      const curPhase = Math.max(1, boss.phase || 1);
      const pipsW = maxPhases * 14 + 28;
      ctx.fillStyle = "#fff4d6";
      ctx.font = "italic 900 12.5px system-ui, sans-serif";
      ctx.fillText(boss.label || boss.kind.toUpperCase(), bBarX + tagW + 8, ry + 20, Math.max(90, bBarW - tagW - pipsW - 14));

      // Phase Pips (remaining phases glow bright gold/crimson!)
      const pipEndX = bBarX + bBarW;
      for (let ph = 1; ph <= maxPhases; ph++) {
        const px = pipEndX - (maxPhases - ph) * 14 - 7;
        const py = ry + 16;
        const alive = ph >= curPhase;
        this._drawHudGem(ctx, px, py, 5.2, alive, alive && ph === curPhase ? 0.6 : 0);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = "#fda4af";
      ctx.font = "900 9px system-ui, sans-serif";
      ctx.fillText(`P${curPhase}/${maxPhases}`, pipEndX - maxPhases * 14 - 6, ry + 19.5);
      ctx.textAlign = "left";

      // Slanted Multi-Layered Boss HP Bar
      const hpPct = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      const by = ry + 29, bh = 16;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bBarX + 6, by);
      ctx.lineTo(bBarX + bBarW, by);
      ctx.lineTo(bBarX + bBarW - 6, by + bh);
      ctx.lineTo(bBarX, by + bh);
      ctx.closePath();
      ctx.fillStyle = "rgba(28, 10, 16, 0.94)";
      ctx.fill();
      ctx.save();
      ctx.clip();
      const hpGrad = ctx.createLinearGradient(bBarX, by, bBarX + bBarW, by);
      if (boss.isBoss && state.stageIndex === 3) {
        hpGrad.addColorStop(0, "#f59e0b"); hpGrad.addColorStop(1, "#fef08a");
      } else if (boss.isBoss && state.stageIndex === 2) {
        hpGrad.addColorStop(0, "#0284c7"); hpGrad.addColorStop(1, "#67e8f9");
      } else {
        hpGrad.addColorStop(0, "#b91c1c"); hpGrad.addColorStop(0.55, "#ef4444"); hpGrad.addColorStop(1, "#fbbf24");
      }
      ctx.fillStyle = hpGrad;
      ctx.fillRect(bBarX, by, bBarW * hpPct, bh);
      // Glossy anime top specular highlight along HP bar
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillRect(bBarX, by + 1, bBarW * hpPct, 4);
      // Phase boundary notches
      ctx.strokeStyle = "rgba(10, 6, 14, 0.72)";
      ctx.lineWidth = 1.5;
      for (let k = 1; k < maxPhases; k++) {
        const nx = bBarX + (bBarW * k) / maxPhases;
        ctx.beginPath(); ctx.moveTo(nx + 3, by); ctx.lineTo(nx - 3, by + bh); ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(bBarX + 6, by);
      ctx.lineTo(bBarX + bBarW, by);
      ctx.lineTo(bBarX + bBarW - 6, by + bh);
      ctx.lineTo(bBarX, by + bh);
      ctx.closePath();
      ctx.strokeStyle = "#eab538";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else {
      // Stage Progress Radar
      const dur = state.stage?.duration || 245;
      const pct = Math.min(1, state.stageTime / dur);
      const zNames = enemySetKey(state) === "s5" ? state.stage?.counterZoneNames : state.stage?.zoneNames;
      const zName = zNames?.[state.zoneIndex] || "ZONE 1";
      const stageTag = state.stageIndex === 4
        ? (state.ngPlusBranch === "counter" ? "STG 04B" : "STG 04A")
        : `STG 0${state.stageIndex || 1}`;
      const barCol = state.stageIndex === 3 ? "#facc15" : state.stageIndex === 2 ? "#34d399" : "#38f2ff";
      const rBarX = rx + 20, rBarW = rw - 36;

      ctx.fillStyle = barCol;
      ctx.fillRect(rx + rw - 160, ry, 154, 2.5);

      ctx.fillStyle = "rgba(56, 242, 255, 0.14)";
      ctx.strokeStyle = barCol;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(rBarX, ry + 8, 58, 16, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = barCol;
      ctx.font = "900 9.5px system-ui, sans-serif";
      ctx.fillText(stageTag, rBarX + 7, ry + 19.5);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText(zName, rBarX + 68, ry + 20.5, rBarW - 122);

      ctx.textAlign = "right";
      ctx.fillStyle = "#fde047";
      ctx.font = "900 12px ui-monospace, monospace";
      ctx.fillText(`${Math.round(pct * 100)}%`, rBarX + rBarW, ry + 20.5);
      ctx.textAlign = "left";

      // Slanted Mission Progress Rail
      const py = ry + 31, ph = 13;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rBarX + 5, py);
      ctx.lineTo(rBarX + rBarW, py);
      ctx.lineTo(rBarX + rBarW - 5, py + ph);
      ctx.lineTo(rBarX, py + ph);
      ctx.closePath();
      ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
      ctx.fill();
      ctx.save();
      ctx.clip();
      const progGrad = ctx.createLinearGradient(rBarX, py, rBarX + rBarW, py);
      progGrad.addColorStop(0, "rgba(56, 242, 255, 0.45)");
      progGrad.addColorStop(1, barCol);
      ctx.fillStyle = progGrad;
      ctx.fillRect(rBarX, py, rBarW * pct, ph);
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fillRect(rBarX, py + 1, rBarW * pct, 3);
      // Sector ticks at 25%, 50%, 75%
      ctx.fillStyle = "rgba(226, 232, 240, 0.24)";
      for (const frac of [0.25, 0.5, 0.75]) {
        ctx.fillRect(rBarX + rBarW * frac, py, 1.2, ph);
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Glowing radar beacon at current stage position
      if (pct > 0.01 && pct < 0.99) {
        const bx = rBarX + rBarW * pct;
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = barCol;
        ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(bx, py + ph * 0.5, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // =========================================================================
    // 4. ACTIVE CRIMSONLAND PERKS STRIP (tucked neatly under Left Wing)
    // =========================================================================
    if (p.perks?.length > 0) {
      let pkX = 14;
      const pkY = 67;
      for (const entry of p.perks) {
        const pid = typeof entry === "string" ? entry : entry.id;
        const pk = CRIMSON_PERKS[pid];
        if (!pk) continue;
        const rem = typeof entry === "object" ? Math.max(0, entry.timer) : (pk.duration || 20);
        const maxT = typeof entry === "object" ? Math.max(0.1, entry.maxTimer || pk.duration || 20) : (pk.duration || 20);
        const pct = Math.max(0, Math.min(1, rem / maxT));
        const lowPulse = rem <= 4.0 && Math.floor(state.tick / 6) % 2 === 0;
        ctx.font = "800 9.5px system-ui, sans-serif";
        const label = `${pk.name} ${rem.toFixed(1)}s`;
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = lowPulse ? "rgba(127, 29, 29, 0.9)" : "rgba(8, 12, 26, 0.86)";
        ctx.strokeStyle = lowPulse ? "#fca5a5" : pk.color;
        ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.roundRect(pkX, pkY, tw, 19, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fillRect(pkX + 3, pkY + 14, tw - 6, 3);
        ctx.fillStyle = lowPulse ? "#f87171" : pk.color;
        ctx.fillRect(pkX + 3, pkY + 14, (tw - 6) * pct, 3);
        ctx.fillStyle = lowPulse ? "#fecaca" : pk.color;
        ctx.fillText(label, pkX + 7, pkY + 11);
        pkX += tw + 5;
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
    ctx.fillStyle = "rgba(8, 10, 20, 0.80)";
    ctx.fillRect(0, ARENA_H * 0.42 - 44, ARENA_W, 96);
    ctx.fillStyle = bn.color;
    ctx.fillRect(0, ARENA_H * 0.42 - 44, ARENA_W, 3);
    ctx.fillRect(0, ARENA_H * 0.42 + 49, ARENA_W, 3);

    ctx.textAlign = "center";
    ctx.fillStyle = bn.color;
    ctx.font = "900 32px system-ui, sans-serif";
    ctx.fillText(bn.text, ARENA_W * 0.5, ARENA_H * 0.42 + 2);
    if (bn.sub) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 18px system-ui, sans-serif";
      ctx.fillText(bn.sub, ARENA_W * 0.5, ARENA_H * 0.42 + 34);
    }
    ctx.restore();
  }

  /**
   * Full-Canvas 1990s Japanese Mecha Anime OVA Cutscene Player!
   * Renders widescreen cel art with Ken Burns camera motion, anime letterbox,
   * expressive cockpit/villain portrait with scanlines, typewriter dialogue, and prompt.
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

    ctx.save();
    ctx.fillStyle = "#04060e";
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // 1. Widescreen 1990s Anime Artwork with smooth Ken Burns pan/zoom per slide!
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

    // Subtle atmospheric vignette + dynamic anime speedlines along edges
    const vig = ctx.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.44, 240, ARENA_W * 0.5, ARENA_H * 0.48, 760);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(4,6,14,0.68)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    ctx.strokeStyle = "rgba(255, 250, 220, 0.08)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = ((i * 53 + elapsed * 240) % (ARENA_H - 180)) + 64;
      const len = 110 + (i % 4) * 70;
      const x0 = ((i * 313 + elapsed * 880) % (ARENA_W + 260)) - 130;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + len, y);
      ctx.stroke();
    }

    // 2. Cinema Top Letterbox Bar + Episode Title
    ctx.fillStyle = "rgba(5, 7, 15, 0.92)";
    ctx.fillRect(0, 0, ARENA_W, 56);
    ctx.fillStyle = "#eab538";
    ctx.fillRect(0, 54, ARENA_W, 2);

    ctx.fillStyle = "#eab538";
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.fillText(episodeText, 28, 24);
    ctx.fillStyle = "#fff6dc";
    ctx.font = "italic 900 21px system-ui, sans-serif";
    ctx.fillText(titleText, 28, 46);

    // 3. Bottom Retro Anime Visual-Novel / SRW Dialogue Box + Expressive Cockpit Portrait
    const boxY = ARENA_H - 194;
    const boxH = 172;
    const boxX = 36;
    const boxW = ARENA_W - 72;

    ctx.fillStyle = "rgba(7, 10, 22, 0.92)";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = line.speaker.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Corner anime accent brackets
    ctx.fillStyle = "#eab538";
    ctx.fillRect(boxX - 2, boxY - 2, 22, 4);
    ctx.fillRect(boxX + boxW - 20, boxY - 2, 22, 4);

    // Portrait frame (left for hero pilot, right for villain Monopoly Baron!)
    const pSize = 148;
    const isRight = line.side === "right";
    const portX = isRight ? boxX + boxW - pSize - 14 : boxX + 14;
    const portY = boxY + 12;
    const pImg = this.assets[line.speaker.portrait];
    if (pImg) {
      ctx.save();
      ctx.drawImage(pImg, portX, portY, pSize, pSize);
      // Subtle cockpit CRT scanlines over portrait
      ctx.fillStyle = "rgba(56, 242, 255, 0.06)";
      for (let sy = portY; sy < portY + pSize; sy += 4) ctx.fillRect(portX, sy, pSize, 1);
      ctx.strokeStyle = line.speaker.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(portX, portY, pSize, pSize);
      ctx.restore();
    }

    // Speaker Nameplate + Callsign
    const textX = isRight ? boxX + 26 : boxX + pSize + 36;
    const textMaxW = boxW - pSize - 66;
    ctx.fillStyle = line.speaker.color;
    ctx.font = "900 18px system-ui, sans-serif";
    ctx.fillText(line.speaker.name, textX, boxY + 38);
    const nameW = ctx.measureText(line.speaker.name).width;

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 12.5px system-ui, sans-serif";
    ctx.fillText(`// ${line.speaker.callsign}`, textX + nameW + 14, boxY + 37);

    // Divider line
    ctx.fillStyle = "rgba(234, 181, 56, 0.35)";
    ctx.fillRect(textX, boxY + 49, textMaxW, 1.5);

    // Typewriter Dialogue Text
    const shownText = line.text.slice(0, Math.floor(charCount));
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 22px system-ui, sans-serif";
    this._drawWrappedText(ctx, shownText, textX, boxY + 84, textMaxW, 31);

    // Auto-playing cinema scene footer (Enter/Space/Start skips cleanly WITHOUT breaking fullscreen!)
    const skipHint = activeDevice === "gamepad" ? "AUTO-PLAYING  •  [START / A] SKIP" : "AUTO-PLAYING  •  [ENTER / SPACE] SKIP";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(
      `SCENE ${lineIndex + 1}/${data.lines.length}   •   ${skipHint}`,
      textX + textMaxW,
      boxY + boxH - 16
    );
    ctx.textAlign = "left";
    ctx.restore();
  }
}
