// First-person controller: pointer-lock mouse look, WASD, run, crouch, head bob, collisions.
import * as THREE from 'three';
import type { AABB } from '../world/kit';

export class Player {
  pos = new THREE.Vector3(17.6, 0, 7.6);
  yaw = Math.PI * 0.75; pitch = -0.1;
  vel = new THREE.Vector3();
  keys = new Set<string>();
  crouch = false; running = false;
  /** Set by the body (body.ts): out of energy you can't sprint; a lot heavier, you're slower. */
  canRun = true; speedMul = 1;
  height = 1.62; private eye = 1.62;
  bobT = 0; stride = 0; distance = 0;
  sensitivity = 1; headBob = true;
  enabled = false;
  /** Fixed eye height while hiding (under a bed, in a wardrobe). */
  eyeOverride: number | null = null;
  /** Can look around but not move (hiding, being grabbed). */
  frozen = false;
  /** Extra camera height (scooter ramps) and roll (leaning into turns). */
  lift = 0; roll = 0;
  onStep?: (run: boolean) => void;
  readonly radius = 0.22;
  /** Touch joystick: x = strafe, y = forward, each -1..1. */
  touchMove = { x: 0, y: 0 }; touchRun = false;

  constructor(public camera: THREE.PerspectiveCamera, private colliders: AABB[]) {
    addEventListener('keydown', e => { this.keys.add(e.code); if (e.code === 'KeyC') this.crouch = !this.crouch; });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('mousemove', e => {
      if (!this.enabled || document.pointerLockElement == null) return;
      this.yaw -= e.movementX * 0.0022 * this.sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022 * this.sensitivity, -1.45, 1.45);
    });
    addEventListener('blur', () => this.keys.clear());
  }

  update(dt: number) {
    const k = this.keys;
    const f = THREE.MathUtils.clamp((k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + this.touchMove.y, -1, 1), s = THREE.MathUtils.clamp((k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.touchMove.x, -1, 1);
    this.running = this.enabled && (k.has('ShiftLeft') || k.has('ShiftRight') || this.touchRun) && !this.crouch && f > 0.3 && this.canRun;
    const speed = (this.crouch ? 0.9 : this.running ? 3.1 : 1.6) * this.speedMul;
    const dir = new THREE.Vector3();
    if (this.enabled && !this.frozen && (f || s)) {
      const fw = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), rt = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      dir.addScaledVector(fw, f).addScaledVector(rt, s); if (dir.length() > 1) dir.normalize(); dir.multiplyScalar(speed);
    }
    this.vel.lerp(dir, Math.min(1, dt * 10));
    const step = this.vel.clone().multiplyScalar(dt);
    this.move(step.x, 0); this.move(0, step.z);
    const moved = Math.hypot(step.x, step.z);
    this.distance += moved;
    this.stride += moved;
    const strideLen = this.running ? 0.95 : this.crouch ? 0.55 : 0.72;
    if (this.stride > strideLen) { this.stride = 0; this.onStep?.(this.running); }
    this.bobT += moved * (Math.PI * 2 / (strideLen * 2));
    const target = this.eyeOverride ?? (this.crouch ? 1.0 : this.height);
    this.eye += (target - this.eye) * Math.min(1, dt * 8);
    const speedN = this.vel.length() / 3;
    const bob = this.headBob ? Math.sin(this.bobT * 2) * 0.035 * speedN : 0;
    const sway = this.headBob ? Math.cos(this.bobT) * 0.02 * speedN : 0;
    this.camera.position.set(this.pos.x, this.eye + bob + this.lift, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, sway * 0.3 + this.roll, 'YXZ');
  }

  private move(dx: number, dz: number) {
    const nx = this.pos.x + dx, nz = this.pos.z + dz, r = this.radius;
    for (const c of this.colliders) {
      if (c.enabled === false) continue;
      if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) return;
    }
    this.pos.x = nx; this.pos.z = nz;
  }

  forward() { return new THREE.Vector3(); }
}
