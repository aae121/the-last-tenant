// The slipper: hit anyone in the flat. A quick tap is a slap (they yell and get cross); hold and release for a HARD hit,
// and they're done: they topple over with stars round their head, a little ghost floats up, and they vanish in a puff.
// Cartoon style, no blood. The dead stay gone (saved as flags).
// Desktop: left mouse button (or Q), hold to wind up. Touch: hold the Hit button.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';

export interface Target {
  id: string;
  /** Point to aim at (chest or head). */
  center(): THREE.Vector3;
  radius: number;
  alive(): boolean;
  /** hard = the knock-out blow. */
  hit(hard: boolean): void;
}

const HARD_AT = 0.55; // seconds of wind-up for a hard hit
const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });

interface Fx { root: THREE.Object3D; t: number; fall: boolean; stars: THREE.Group; ghost?: THREE.Group; puff?: THREE.Mesh[]; headY: number }

export class Combat {
  private slipper = new THREE.Group(); private charge = -1; private pressAt = 0; private swingT = 0; private showT = 0;
  private fx: Fx[] = []; private bar: HTMLElement;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio) {
    // a plastic Egyptian house slipper (shibshib), held in the right hand
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.17, 4, 10).scale(1, 0.18, 1).rotateX(Math.PI / 2), std('#2b6fd6', { roughness: 0.5 }));
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 14, Math.PI), std('#1f4fa0', { roughness: 0.5 })); strap.position.set(0, 0.005, -0.04); strap.rotation.x = 0;
    this.slipper.add(sole, strap); this.slipper.position.set(0.32, -0.3, -0.55); this.slipper.visible = false;
    P.camera.add(this.slipper);
    this.bar = document.createElement('div'); this.bar.className = 'charge hidden'; this.bar.innerHTML = '<i></i><span>HARD HIT</span>'; document.body.append(this.bar);
  }

  /** Everyone around who's up and about (talking to people uses the same list). */
  all(): Target[] { return this.targets(); }
  private targets(): Target[] {
    const g = this.g;
    return [...(g.people?.targets() ?? []), ...(g.friends?.targets() ?? []), ...(g.lady?.targets() ?? []), ...(g.girl?.targets() ?? []), ...(g.omar?.targets() ?? []), ...(g.outing?.targets() ?? [])].filter(t => t.alive());
  }

  /** Mouse down / Q down / Hit button down: start winding up. */
  press() { if (this.g.paused || this.charge >= 0 || this.g.friends?.carrying) return; this.charge = 0; this.pressAt = performance.now(); this.showT = 99; this.slipper.visible = true; }
  /** Release: swing. */
  release() {
    if (this.charge < 0) return;
    const hard = (performance.now() - this.pressAt) / 1000 >= HARD_AT; this.charge = -1; this.swingT = 0.25; this.showT = 0.7; this.bar.classList.add('hidden');
    this.A.swish();
    const cam = this.P.camera, ray = new THREE.Ray(); cam.getWorldPosition(ray.origin); cam.getWorldDirection(ray.direction);
    let best: Target | null = null, bestD = 2.1;
    for (const t of this.targets()) {
      const c = t.center(), d = c.distanceTo(ray.origin);
      if (d < bestD && ray.distanceToPoint(c) < t.radius && c.clone().sub(ray.origin).dot(ray.direction) > 0 && !this.g.occluded(ray, d)) { best = t; bestD = d; }
    }
    if (!best) return;
    const at = best.center();
    setTimeout(() => {
      this.A.smack(at); if (hard) { this.A.thud(at, 0.9, 60); this.shake(0.05); }
      best!.hit(hard);
    }, 90);
  }

  private shake(k: number) { let n = 0; const iv = setInterval(() => { this.P.pitch += (Math.random() - 0.5) * k; this.P.yaw += (Math.random() - 0.5) * k; if (++n > 8) clearInterval(iv); }, 30); }

  /** Knock-out: topple (unless lying down already), stars, a ghost rising, then a puff and gone. */
  kill(root: THREE.Object3D, headY: number, fall = true) {
    root.rotation.order = 'YXZ';
    const stars = new THREE.Group(); stars.position.set(0, headY + 0.18, 0); root.add(stars);
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: '#ffd84a', toneMapped: false })); const a = i / 5 * Math.PI * 2; s.position.set(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17); stars.add(s); }
    this.fx.push({ root, t: 0, fall, stars, headY });
  }

  private ghost(at: THREE.Vector3) {
    const g = new THREE.Group(); g.position.copy(at);
    const m = new THREE.MeshBasicMaterial({ color: '#f4f8ff', transparent: true, opacity: 0.85, depthWrite: false });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), m); g.add(body);
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.22, 16, 1, true), m); skirt.position.y = -0.1; skirt.rotation.x = Math.PI; g.add(skirt);
    const eye = new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: 0.9 });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eye); e.position.set(s * 0.05, 0.04, 0.14); g.add(e); }
    const mo = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eye); mo.scale.set(1, 1.4, 0.6); mo.position.set(0, -0.03, 0.145); g.add(mo);
    this.scene.add(g); return g;
  }

  private teachT = 3;
  update(dt: number) {
    this.teachT -= dt;
    if (this.teachT <= 0 && dt > 0) { this.teachT = 1; if (this.targets().some(t => t.center().distanceTo(this.P.pos) < 3)) this.g.ui.teach('hit'); }
    // wind-up
    if (this.charge >= 0) {
      if (this.g.paused) { this.charge = -1; this.bar.classList.add('hidden'); }
      else {
        this.charge = (performance.now() - this.pressAt) / 1000; const k = Math.min(1, this.charge / HARD_AT);
        this.bar.classList.remove('hidden'); this.bar.classList.toggle('full', k >= 1); (this.bar.firstChild as HTMLElement).style.width = (k * 100) + '%';
        this.slipper.position.set(0.32 + k * 0.08, -0.3 + k * 0.15, -0.55 + k * 0.1); this.slipper.rotation.set(-0.4 - k * 0.9, -0.3, 0.2 + (k >= 1 ? Math.sin(performance.now() / 30) * 0.05 : 0));
      }
    } else if (this.swingT > 0) {
      this.swingT -= dt; const k = 1 - this.swingT / 0.25;
      this.slipper.position.set(0.4 - k * 0.38, -0.15 - k * 0.12, -0.45 - k * 0.2); this.slipper.rotation.set(-1.3 + k * 2.0, -0.3 + k * 0.6, 0.2);
    } else if (this.showT > 0) {
      this.showT -= dt; this.slipper.position.lerp(new THREE.Vector3(0.32, -0.42, -0.55), Math.min(1, dt * 8)); this.slipper.rotation.set(-0.3, -0.3, 0.2);
      if (this.showT <= 0) this.slipper.visible = false;
    }
    // knock-outs
    for (const f of this.fx) {
      f.t += dt;
      if (f.fall && f.t < 0.7) { const k = Math.min(1, f.t / 0.6); f.root.rotation.x = -(k * k) * Math.PI / 2; f.root.position.y = Math.sin(k * Math.PI) * 0.08; }
      f.stars.rotation.y += dt * 5; f.stars.children.forEach((s, i) => { s.rotation.y += dt * 6; s.position.y = Math.sin(f.t * 6 + i) * 0.03; });
      if (f.t > 1.1 && !f.ghost) { f.ghost = this.ghost(f.stars.getWorldPosition(new THREE.Vector3())); this.A.whisper(f.ghost.position.clone()); }
      if (f.ghost) {
        const k = (f.t - 1.1) / 3; f.ghost.position.y += dt * 0.65; f.ghost.position.x += Math.sin(f.t * 3) * dt * 0.15; f.ghost.rotation.y = Math.sin(f.t * 2) * 0.4;
        f.ghost.children.forEach(c => { const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial; m.opacity = Math.max(0, (c === f.ghost!.children[0] || c === f.ghost!.children[1] ? 0.85 : 0.9) * (1 - k)); });
      }
      if (f.t > 3.4 && !f.puff) { // poof
        const at = f.stars.getWorldPosition(new THREE.Vector3()); f.root.visible = false; this.A.thud(at, 0.4, 200);
        f.puff = []; const pm = new THREE.MeshBasicMaterial({ color: '#d8d4cc', transparent: true, opacity: 0.8, depthWrite: false });
        for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), pm.clone()); p.position.set(at.x + (Math.random() - 0.5) * 0.9, 0.15 + Math.random() * 0.3, at.z + (Math.random() - 0.5) * 0.9); this.scene.add(p); f.puff.push(p); }
      }
      if (f.puff) f.puff.forEach(p => { p.scale.multiplyScalar(1 + dt * 1.5); p.position.y += dt * 0.3; const m = p.material as THREE.MeshBasicMaterial; m.opacity = Math.max(0, m.opacity - dt * 0.6); });
    }
    this.fx = this.fx.filter(f => {
      if (f.t < 5.5) return true;
      f.root.remove(f.stars); if (f.ghost) this.scene.remove(f.ghost); f.puff?.forEach(p => this.scene.remove(p)); return false;
    });
  }
}

/** A short pained yell for anyone who just got slapped. */
export const OUCH = ['OW!', 'OUCH!', 'AAAH! MY HEAD!'];
