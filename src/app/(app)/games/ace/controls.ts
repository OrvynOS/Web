"use client";

/**
 * Driving input from the keyboard, a gamepad, touch buttons or tilting the phone, merged into
 * one state the race reads every tick.
 */

export interface DriveState {
  throttle: boolean;
  brake: boolean;
  steer: number;
  nitro: boolean;
  drift: boolean;
  /** Back on the track: sent once per press. */
  reset: boolean;
}

export class Controls {
  keys = new Set<string>();
  touch: DriveState = { throttle: false, brake: false, steer: 0, nitro: false, drift: false, reset: false };
  /** A reset asked for (R or the button), taken by the next tick. */
  private resetAsked = false;
  askReset() {
    this.resetAsked = true;
  }
  tilt: number | null = null;
  tiltOn = false;
  private smooth = 0;
  private off: (() => void)[] = [];

  attach() {
    const down = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      if ((e.key === "r" || e.key === "R") && !e.repeat) this.resetAsked = true;
      this.keys.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
    const blur = () => this.keys.clear();
    const orient = (e: DeviceOrientationEvent) => {
      if (!this.tiltOn) return;
      // landscape: beta is the left-right tilt; portrait: gamma
      const landscape = Math.abs(window.orientation as number) === 90 || window.innerWidth > window.innerHeight;
      const a = landscape ? (e.beta ?? 0) * ((window.orientation as number) === -90 ? -1 : 1) : (e.gamma ?? 0);
      this.tilt = Math.max(-1, Math.min(1, a / 28));
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("deviceorientation", orient);
    this.off.push(() => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("deviceorientation", orient);
    });
  }

  detach() {
    for (const f of this.off) f();
    this.off = [];
  }

  /** Phone tilt steering needs permission on iOS; ask on a tap. */
  async enableTilt(): Promise<boolean> {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof D?.requestPermission === "function") {
      try {
        if ((await D.requestPermission()) !== "granted") return false;
      } catch {
        return false;
      }
    }
    this.tiltOn = true;
    return true;
  }

  read(): DriveState {
    const k = this.keys;
    let steer = 0;
    if (k.has("arrowleft") || k.has("a")) steer -= 1;
    if (k.has("arrowright") || k.has("d")) steer += 1;
    let throttle = k.has("arrowup") || k.has("w");
    let brake = k.has("arrowdown") || k.has("s");
    let nitro = k.has("shift") || k.has("n");
    let drift = k.has(" ") || k.has("control");

    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) {
      if (!g) continue;
      const x = g.axes[0] ?? 0;
      if (Math.abs(x) > 0.12) steer = x;
      if ((g.buttons[7]?.value ?? 0) > 0.2 || g.buttons[0]?.pressed) throttle = true;
      if ((g.buttons[6]?.value ?? 0) > 0.2 || g.buttons[1]?.pressed) brake = true;
      if (g.buttons[2]?.pressed || g.buttons[5]?.pressed) nitro = true;
      if (g.buttons[3]?.pressed || g.buttons[4]?.pressed) drift = true;
    }

    const t = this.touch;
    if (t.steer) steer = t.steer;
    if (this.tiltOn && this.tilt != null) steer = Math.abs(this.tilt) > 0.06 ? this.tilt : 0;
    throttle ||= t.throttle;
    brake ||= t.brake;
    nitro ||= t.nitro;
    drift ||= t.drift;

    // keys are all-or-nothing: ease them so the wheel doesn't snap
    this.smooth += (steer - this.smooth) * 0.35;
    if (Math.abs(this.smooth) < 0.02) this.smooth = 0;
    const reset = this.resetAsked;
    this.resetAsked = false;
    return { throttle: throttle && !brake, brake, steer: this.smooth, nitro, drift, reset };
  }
}
