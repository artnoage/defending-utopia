/**
 * First-class Gamepad / Controller Manager (inspired by Papifa's controller support).
 * Supports Xbox, PlayStation, Switch Pro, 8BitDo, and standard USB/Bluetooth controllers:
 *  - Smooth radial-deadzone Left Analog Stick + crisp 8-way D-Pad
 *  - Full menu navigation (Title screen, Cutscene advance/skip, Pause menu)
 *  - Dual-Rumble haptics on transforms, mega bombs, boss breaks, and hits
 *  - Live button/stick state snapshot for the interactive on-screen Controller Tester
 */

const DEADZONE = 0.18;
const MENU_REPEAT_MS = 210;

export class GamepadManager {
  constructor() {
    this.activeIndex = null;
    this.activeId = "";
    this.connected = false;
    this.rumbleEnabled = true;
    this.lastUsedDevice = "keyboard"; // "keyboard" | "gamepad"
    this._prevButtons = [];
    this._waitRelease = new Set();
    this._lastNavAt = 0;
    this._prevNavDir = 0;
    this._prevNavDirY = 0;

    if (typeof window !== "undefined") {
      window.addEventListener("gamepadconnected", (e) => {
        if (this.activeIndex === null) {
          this.activeIndex = e.gamepad.index;
          this.activeId = e.gamepad.id || "Standard Controller";
          this.connected = true;
          this.lastUsedDevice = "gamepad";
        }
      });
      window.addEventListener("gamepaddisconnected", (e) => {
        if (this.activeIndex === e.gamepad.index) {
          this.activeIndex = null;
          this.activeId = "";
          this.connected = false;
          this._prevButtons = [];
        }
      });
    }
  }

  _readPad() {
    if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
      return null;
    }
    const pads = navigator.getGamepads() || [];
    if (this.activeIndex !== null && pads[this.activeIndex]?.connected) {
      this.connected = true;
      return pads[this.activeIndex];
    }
    for (const p of pads) {
      if (p && p.connected) {
        this.activeIndex = p.index;
        this.activeId = p.id || `Controller ${p.index + 1}`;
        this.connected = true;
        return p;
      }
    }
    this.connected = false;
    this.activeIndex = null;
    this.activeId = "";
    return null;
  }

  _btnVal(pad, idx) {
    const b = pad?.buttons?.[idx];
    if (!b) return 0;
    return typeof b.value === "number" ? b.value : b.pressed ? 1 : 0;
  }

  _btnDown(pad, idx, thresh = 0.45) {
    const b = pad?.buttons?.[idx];
    if (!b) return false;
    return Boolean(b.pressed || (typeof b.value === "number" && b.value > thresh));
  }

  getShortName() {
    if (!this.connected) return "No Controller";
    const id = this.activeId.toLowerCase();
    if (id.includes("dualsense") || id.includes("ps5")) return "DualSense";
    if (id.includes("dualshock") || id.includes("ps4") || id.includes("sony")) return "PlayStation Pad";
    if (id.includes("xbox") || id.includes("xinput") || id.includes("microsoft")) return "Xbox Controller";
    if (id.includes("pro controller") || id.includes("nintendo")) return "Switch Pro";
    if (id.includes("8bitdo")) return "8BitDo Pad";
    return `Controller ${(this.activeIndex ?? 0) + 1}`;
  }

  rumble(strong = 0.5, weak = 0.35, durationMs = 140) {
    if (!this.rumbleEnabled) return;
    const pad = this._readPad();
    const act = pad?.vibrationActuator;
    if (!act || typeof act.playEffect !== "function") return;
    try {
      act.playEffect("dual-rumble", {
        startDelay: 0,
        duration: durationMs,
        strongMagnitude: Math.max(0, Math.min(1, strong)),
        weakMagnitude: Math.max(0, Math.min(1, weak)),
      }).catch?.(() => {});
    } catch {
      // Ignore browsers/controllers that reject dual-rumble
    }
  }

  /**
   * Suppress any currently-held action buttons (especially A/B used to confirm menus or skip cutscenes)
   * until the player physically releases them, so holding A to proceed never triggers a Comrade call
   * on frame 1 of gameplay!
   */
  latchHeldButtons() {
    const pad = this._readPad();
    for (const idx of [0, 1, 2, 3, 5, 6, 7]) {
      const th = idx === 6 || idx === 7 ? 0.3 : 0.45;
      if (this._prevButtons[idx] || (pad && this._btnDown(pad, idx, th))) {
        this._waitRelease.add(idx);
      }
    }
  }

  /**
   * Poll active gamepad once per animation frame.
   * Returns normalized analog movement, gameplay actions, edge-triggered menu actions,
   * and a live snapshot for the interactive controller diagram.
   */
  poll(nowMs = performance.now()) {
    const pad = this._readPad();
    const empty = {
      connected: false,
      label: "No Controller",
      moveX: 0,
      moveY: 0,
      fire: false,
      fireEdge: false,
      shield: false,
      shieldEdge: false,
      rapidBurstEdge: false,
      focus: false,
      transform: false,
      transformEdge: false,
      bomb: false,
      bombEdge: false,
      pauseEdge: false,
      drawerEdge: false,
      confirmEdge: false,
      cancelEdge: false,
      navX: 0,
      navY: 0,
      anyInput: false,
      snapshot: null,
    };
    if (!pad) {
      this._prevButtons = [];
      return empty;
    }

    const down = (i, th = 0.45) => this._btnDown(pad, i, th);
    const edge = (i, th = 0.45) => down(i, th) && !this._prevButtons[i];

    // Clear any latched button once it has been physically released
    for (const idx of Array.from(this._waitRelease)) {
      const th = idx === 6 || idx === 7 ? 0.3 : 0.45;
      if (!down(idx, th)) this._waitRelease.delete(idx);
    }
    const gDown = (i, th = 0.45) => down(i, th) && !this._waitRelease.has(i);
    const gEdge = (i, th = 0.45) => edge(i, th) && !this._waitRelease.has(i);

    // Left analog stick with circular deadzone & smooth rescaling
    const rawLx = pad.axes?.[0] ?? 0;
    const rawLy = pad.axes?.[1] ?? 0;
    const mag = Math.hypot(rawLx, rawLy);
    let ax = 0;
    let ay = 0;
    if (mag > DEADZONE) {
      const scaled = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
      ax = (rawLx / mag) * scaled;
      ay = (rawLy / mag) * scaled;
    }

    // D-Pad (12=Up, 13=Down, 14=Left, 15=Right)
    const dUp = down(12);
    const dDown = down(13);
    const dLeft = down(14);
    const dRight = down(15);
    let moveX = ax;
    let moveY = ay;
    if (dLeft || dRight || dUp || dDown) {
      moveX = (dRight ? 1 : 0) - (dLeft ? 1 : 0);
      moveY = (dDown ? 1 : 0) - (dUp ? 1 : 0);
      if (moveX !== 0 && moveY !== 0) {
        moveX *= 0.7071;
        moveY *= 0.7071;
      }
    }

    // Tactile Button-Mashing Controller Layout:
    //  X (2) / RT (7) -> Fire (tap/mash rapidly for faster shots at higher energy drain, or hold steady!)
    //  B (1)          -> Energy Shield (absorbs bullets while draining energy; Back in menus)
    //  Y (3) / RB (5) -> Transform (Plane <-> Mecha)
    //  A (0)          -> Mega Bomb in battle (Confirm on Title / Pause menus)
    //  LT (6)         -> Rapid Burst Shot (super-rapid 5-shot salvo draining 1/5 of Energy Bar!)
    //  LB (4)         -> Precision Focus / Slow-Dodge (reveals hitbox core)
    //  Start (9)      -> Pause / Skip Cutscene
    //  Select (8)     -> Test Tools Drawer
    const a = gDown(0);
    const b = gDown(1);
    const x = gDown(2);
    const y = gDown(3);
    const lb = down(4);
    const rb = gDown(5);
    const lt = gDown(6, 0.3);
    const rt = gDown(7, 0.3);
    const select = down(8);
    const start = down(9);

    const fireEdge = gEdge(2) || gEdge(7, 0.3);
    const shieldEdge = gEdge(1);
    const rapidBurstEdge = gEdge(6, 0.3);
    const transformEdge = gEdge(3) || gEdge(5);
    const bombEdge = gEdge(0);
    const pauseEdge = edge(9);
    const drawerEdge = edge(8);
    const confirmEdge = edge(0);
    const cancelEdge = edge(1);

    // Menu navigation with clean repeat rate
    const rawNavX = dRight || ax > 0.55 ? 1 : dLeft || ax < -0.55 ? -1 : 0;
    const rawNavY = dDown || ay > 0.55 ? 1 : dUp || ay < -0.55 ? -1 : 0;
    let navX = 0;
    let navY = 0;
    if (rawNavX !== 0 && (rawNavX !== this._prevNavDir || nowMs - this._lastNavAt > MENU_REPEAT_MS)) {
      navX = rawNavX;
      this._lastNavAt = nowMs;
    }
    if (rawNavY !== 0 && (rawNavY !== this._prevNavDirY || nowMs - this._lastNavAt > MENU_REPEAT_MS)) {
      navY = rawNavY;
      this._lastNavAt = nowMs;
    }
    this._prevNavDir = rawNavX;
    this._prevNavDirY = rawNavY;

    const anyInput =
      Math.abs(moveX) > 0.05 ||
      Math.abs(moveY) > 0.05 ||
      a || b || x || y || lb || rb || lt || rt || start || select;
    if (anyInput) this.lastUsedDevice = "gamepad";

    const nextPrev = [];
    for (let i = 0; i < Math.max(16, pad.buttons.length); i++) {
      nextPrev[i] = down(i, i === 6 || i === 7 ? 0.3 : 0.45);
    }
    this._prevButtons = nextPrev;

    return {
      connected: true,
      label: this.getShortName(),
      moveX,
      moveY,
      fire: x || rt,
      fireEdge,
      shield: b,
      shieldEdge,
      rapidBurstEdge,
      focus: lb,
      transform: y || rb,
      transformEdge,
      bomb: a,
      bombEdge,
      pauseEdge,
      drawerEdge,
      confirmEdge,
      cancelEdge,
      navX,
      navY,
      anyInput,
      snapshot: {
        id: this.activeId,
        label: this.getShortName(),
        lx: rawLx,
        ly: rawLy,
        buttons: {
          a, b, x, y, lb, rb, lt, rt,
          ltVal: this._btnVal(pad, 6),
          rtVal: this._btnVal(pad, 7),
          start, select,
          up: dUp, down: dDown, left: dLeft, right: dRight,
        },
      },
    };
  }
}
