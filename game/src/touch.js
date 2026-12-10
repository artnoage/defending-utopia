/**
 * First-class Mobile Multi-Touch Bullet-Hell Controller (Sky Force / DoDonPachi style).
 *  - Smooth 1:1 relative finger-drag steering on the playfield (your thumb NEVER covers your ship!)
 *  - Multi-touch safe: steer with left thumb while tapping TRANSFORM / BOMB / FOCUS with right thumb!
 *  - Also supports Portrait mode below-canvas touch pad so fingers stay completely clear of the action.
 */

import { ARENA_H, ARENA_W } from "./constants.js";

export function isTouchCapable() {
  if (typeof window === "undefined") return false;
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  return Boolean(coarse || (navigator?.maxTouchPoints ?? 0) > 0 || "ontouchstart" in window);
}

export class TouchController {
  constructor(targets = [], canvas = null) {
    this.canvas = canvas;
    this.active = isTouchCapable();
    this.enabled = this.active;
    this.movePointerId = null;
    this.lastX = 0;
    this.lastY = 0;
    this.pendingDx = 0; // arena pixels accumulated since last simulation step
    this.pendingDy = 0;
    this.isDragging = false;

    this.transformQueued = false;
    this.bombHeld = false;
    this.bombTapQueued = false;
    this.burstQueued = false;
    this.fireHeld = false;
    this.fireTapQueued = false;
    this.shieldHeld = false;
    this.focusHeld = false;
    this.onFirstTouch = null;
    // Phones: the ship fires on its own while the steering thumb is down (lift it to refill the bar).
    this.autoFireOnDrag = true;

    this._onPointerDown = (e) => {
      if (e.pointerType !== "touch" && !this.enabled) return;
      // Ignore taps on buttons/controls overlaid on top
      if (e.target && e.target.closest && e.target.closest("button, .overlay, .test-drawer")) return;
      this.active = true;
      this.enabled = true;
      this.onFirstTouch?.();
      if (this.movePointerId !== null) return;
      this.movePointerId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.isDragging = true;
      try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch {}
    };

    this._onPointerMove = (e) => {
      if (e.pointerId !== this.movePointerId) return;
      const rect = this.canvas?.getBoundingClientRect?.();
      const scaleX = rect && rect.width > 0 ? ARENA_W / rect.width : 1.5;
      const scaleY = rect && rect.height > 0 ? ARENA_H / rect.height : 1.5;
      // 1.18x sensitivity lets a thumb easily cross the whole arena without lifting!
      const sens = this.focusHeld ? 0.52 : 1.18;
      this.pendingDx += (e.clientX - this.lastX) * scaleX * sens;
      this.pendingDy += (e.clientY - this.lastY) * scaleY * sens;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };

    this._onPointerUp = (e) => {
      if (e.pointerId !== this.movePointerId) return;
      this.movePointerId = null;
      this.isDragging = false;
    };

    for (const el of targets) {
      if (!el) continue;
      el.addEventListener("pointerdown", this._onPointerDown, { passive: true });
      el.addEventListener("pointermove", this._onPointerMove, { passive: true });
      el.addEventListener("pointerup", this._onPointerUp, { passive: true });
      el.addEventListener("pointercancel", this._onPointerUp, { passive: true });
    }
  }

  bindActionButtons({ fireBtn, shieldBtn, burstBtn, transformBtn, bombBtn, focusBtn } = {}) {
    const tap = (el, fn) => {
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.active = true;
        this.enabled = true;
        this.onFirstTouch?.();
        fn();
      }, { passive: false });
    };
    const hold = (el, onDown, onUp) => {
      if (!el) return;
      const activeIds = new Set();
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.active = true;
        this.enabled = true;
        this.onFirstTouch?.();
        activeIds.add(e.pointerId);
        try { el.setPointerCapture?.(e.pointerId); } catch {}
        el.classList.add("pressed");
        onDown();
      }, { passive: false });
      const end = (e) => {
        if (e && typeof e.pointerId === "number") activeIds.delete(e.pointerId);
        else activeIds.clear();
        if (activeIds.size === 0) {
          el.classList.remove("pressed");
          onUp();
        }
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
      el.addEventListener("lostpointercapture", end);
    };
    tap(transformBtn, () => { this.transformQueued = true; });
    hold(bombBtn, () => { this.bombHeld = true; this.bombTapQueued = true; }, () => { this.bombHeld = false; });
    tap(burstBtn, () => { this.burstQueued = true; });
    hold(fireBtn, () => { this.fireHeld = true; this.fireTapQueued = true; }, () => { this.fireHeld = false; });
    hold(shieldBtn, () => { this.shieldHeld = true; }, () => { this.shieldHeld = false; });
    hold(focusBtn, () => { this.focusHeld = true; }, () => { this.focusHeld = false; });
  }

  consumeStepInput() {
    const dx = this.pendingDx;
    const dy = this.pendingDy;
    this.pendingDx = 0;
    this.pendingDy = 0;
    const tf = this.transformQueued;
    const bm = this.bombHeld || this.bombTapQueued;
    const br = this.burstQueued;
    const ft = this.fireTapQueued;
    this.transformQueued = false;
    this.bombTapQueued = false;
    this.burstQueued = false;
    this.fireTapQueued = false;
    return {
      touchDx: dx,
      touchDy: dy,
      isDragging: this.isDragging,
      fire: this.fireHeld || ft || (this.autoFireOnDrag && this.isDragging),
      fireEdge: ft,
      shield: this.shieldHeld,
      rapidBurst: br,
      focus: this.focusHeld,
      transform: tf,
      bomb: bm,
    };
  }

  reset() {
    this.movePointerId = null;
    this.isDragging = false;
    this.pendingDx = 0;
    this.pendingDy = 0;
    this.transformQueued = false;
    this.bombHeld = false;
    this.bombTapQueued = false;
    this.burstQueued = false;
    this.fireHeld = false;
    this.fireTapQueued = false;
    this.shieldHeld = false;
    this.focusHeld = false;
  }
}
