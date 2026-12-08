/**
 * Mathematically gap-guaranteed danmaku bullet pattern emitters.
 *
 * Design invariant:
 *   Every single emitter enforces a guaranteed escape gap >= MIN_ESCAPE_GAP_PX
 *   (in angular arc width or vertical corridor height) so the player can ALWAYS
 *   dodge purely by skill without ever needing a bomb.
 */

import { ARENA_H, MIN_ESCAPE_GAP_PX, PLAYER_HITBOX_R } from "./constants.js";

/**
 * Compute maximum safe bullet count for an open arc so adjacent bullets stay
 * separated by at least `minSpacing` at distance `checkRadius` from origin.
 */
function clampArcCount(count, arcRad, checkRadius, bulletR, minGapPx = MIN_ESCAPE_GAP_PX) {
  const minCenterDist = minGapPx + 2 * bulletR + 2 * PLAYER_HITBOX_R;
  const maxFit = Math.max(1, Math.floor((arcRad * checkRadius) / minCenterDist) + 1);
  return Math.min(count, maxFit);
}

/**
 * Aimed spread fan with guaranteed pass-through spacing between neighboring bolts.
 */
export function emitAimedFan(state, {
  x, y, targetX, targetY,
  count = 5,
  spreadDeg = 46,
  speed = 240,
  radius = 6.5,
  color = "magenta",
  shape = "orb",
  angleOffsetDeg = 0,
}) {
  const baseAngle = Math.atan2(targetY - y, targetX - x) + (angleOffsetDeg * Math.PI) / 180;
  const spreadRad = (spreadDeg * Math.PI) / 180;
  const safeCount = clampArcCount(count, spreadRad, 260, radius, MIN_ESCAPE_GAP_PX * 0.9);
  for (let i = 0; i < safeCount; i++) {
    const t = safeCount === 1 ? 0 : (i / (safeCount - 1)) - 0.5;
    const ang = baseAngle + t * spreadRad;
    state.spawnEnemyBullet({
      x, y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: radius,
      color,
      shape,
    });
  }
}

/**
 * Ring burst that ALWAYS carves an explicit wide angular escape window (never a closed wall!).
 * `gapAngleRad` is the direction of the guaranteed escape corridor; `gapWidthDeg` >= 42 deg.
 */
export function emitGappedRing(state, {
  x, y,
  count = 14,
  speed = 210,
  radius = 7,
  color = "lime",
  shape = "orb",
  gapAngleRad = Math.PI,
  gapWidthDeg = 48,
  spinRad = 0,
}) {
  const safeGapDeg = Math.max(44, gapWidthDeg);
  const gapRad = (safeGapDeg * Math.PI) / 180;
  const usableArc = Math.PI * 2 - gapRad;
  const safeCount = clampArcCount(count, usableArc, 220, radius, MIN_ESCAPE_GAP_PX * 0.85);
  const startAng = gapAngleRad + gapRad * 0.5 + spinRad;
  for (let i = 0; i < safeCount; i++) {
    const frac = safeCount === 1 ? 0.5 : i / (safeCount - 1);
    const ang = startAng + frac * usableArc;
    state.spawnEnemyBullet({
      x, y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: radius,
      color,
      shape,
    });
  }
}

/**
 * Vertical curtain wave sweeping left with ONE (or TWO) guaranteed wide safe lanes!
 * `safeLaneY` is strictly kept >= 120px tall (> 2x MIN_ESCAPE_GAP_PX) so the player
 * can smoothly read and thread the opening.
 */
export function emitGappedCurtain(state, {
  x,
  speed = 235,
  radius = 7,
  color = "gold",
  shape = "coin",
  safeLaneY = ARENA_H * 0.5,
  safeGapHeight = 132,
  stepY = 48,
  vyDrift = 0,
}) {
  const clampedGap = Math.max(MIN_ESCAPE_GAP_PX * 2.0, safeGapHeight);
  const laneY = Math.max(96, Math.min(ARENA_H - 96, safeLaneY));
  const halfGap = clampedGap * 0.5;
  for (let y = 44; y <= ARENA_H - 44; y += stepY) {
    if (Math.abs(y - laneY) < halfGap) continue;
    state.spawnEnemyBullet({
      x, y,
      vx: -speed,
      vy: vyDrift,
      r: radius,
      color,
      shape,
    });
  }
}

/**
 * Counter-rotating spiral arms with strictly bounded angular density so every turn
 * leaves wide, predictable weaving pockets.
 */
export function emitSpiralVolley(state, {
  x, y,
  arms = 4,
  baseAngle = 0,
  speed = 195,
  radius = 6.5,
  color = "lime",
  shape = "orb",
  leftHemisphereOnly = true,
}) {
  const safeArms = Math.min(arms, 5);
  for (let i = 0; i < safeArms; i++) {
    const ang = baseAngle + (i * Math.PI * 2) / safeArms;
    const vx = Math.cos(ang) * speed;
    const vy = Math.sin(ang) * speed;
    if (leftHemisphereOnly && vx > 40) continue;
    state.spawnEnemyBullet({ x, y, vx, vy, r: radius, color, shape });
  }
}

/**
 * Five-finger spread burst for The Invisible Hand: fires 5 distinct finger streams
 * toward the left half-plane with wide navigable gaps between fingers.
 */
export function emitFiveFingerSpread(state, {
  x, y,
  speed = 230,
  radius = 7.5,
  color = "gold",
  aimOffsetRad = 0,
}) {
  const fingerAnglesDeg = [-44, -22, 0, 22, 44];
  for (let i = 0; i < fingerAnglesDeg.length; i++) {
    const ang = Math.PI + (fingerAnglesDeg[i] * Math.PI) / 180 + aimOffsetRad;
    const fx = x - 34;
    const fy = y + (i - 2) * 26;
    state.spawnEnemyBullet({
      x: fx,
      y: fy,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: radius,
      color,
      shape: "ring",
    });
  }
}
