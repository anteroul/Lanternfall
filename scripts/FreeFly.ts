import { Script, input } from 'messier';

/**
 * A free camera for looking around the valley: WASD / arrows to fly where it looks, Q / E down and up, Shift to go
 * faster; hold the right mouse button (or click to lock the pointer) and move the mouse to look.
 */
export default class FreeFly extends Script {
  /** Meters per second. */
  speed = 25;
  /** Speed while Shift is held. */
  fast = 120;
  /** Degrees turned per pixel of mouse movement. */
  sensitivity = 0.15;
  private _yaw = 0;
  private _pitch = 0;

  start(): void {
    const [pitch, yaw] = this.transform.getEulerDeg();
    this._pitch = pitch;
    this._yaw = yaw;
  }

  update(dt: number): void {
    if (input.pressed('MouseLeft')) input.lockPointer();
    if (input.isDown('MouseRight') || input.pointerLocked) {
      const [dx, dy] = input.mouseDelta;
      this._yaw -= dx * this.sensitivity;
      this._pitch = Math.max(-89, Math.min(89, this._pitch - dy * this.sensitivity));
      this.transform.setEulerDeg(this._pitch, this._yaw, 0);
    }
    const speed = (input.isDown('ShiftLeft', 'ShiftRight') ? this.fast : this.speed) * dt;
    const forward = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) - (input.isDown('KeyS', 'ArrowDown') ? 1 : 0);
    const right = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) - (input.isDown('KeyA', 'ArrowLeft') ? 1 : 0);
    const up = (input.isDown('KeyE') ? 1 : 0) - (input.isDown('KeyQ') ? 1 : 0);
    const m = this.transform.worldMatrix;
    const p = this.transform.position;
    // The camera looks along its local −Z; its right is local +X.
    for (let i = 0; i < 3; i++) p[i] += (right * m[i] - forward * m[8 + i]) * speed + (i === 1 ? up * speed : 0);
    this.transform.position = p;
  }
}
