// Geometry kit: compose furniture from primitives, merge static meshes per material,
// collect 2D colliders for the player.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface AABB { minX: number; maxX: number; minZ: number; maxZ: number; id?: string; enabled?: boolean; }

/** Box geometry with UVs in metres (so tiling textures keep real scale). */
export function boxGeo(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}

export class Kit {
  private statics = new Map<THREE.Material, THREE.BufferGeometry[]>();
  colliders: AABB[] = [];
  constructor(public scene: THREE.Scene, public shadowMat: THREE.Material) {}

  addStatic(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    if (!this.statics.has(mat)) this.statics.set(mat, []);
    this.statics.get(mat)!.push(g);
  }

  collide(minX: number, maxX: number, minZ: number, maxZ: number, id?: string) {
    const a: AABB = { minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), id, enabled: true };
    this.colliders.push(a); return a;
  }

  piece(x: number, z: number, rotY = 0, y = 0) { return new Piece(this, x, y, z, rotY); }

  finalize() {
    for (const [mat, list] of this.statics) {
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      const transparent = (mat as THREE.Material).transparent;
      mesh.castShadow = !transparent; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      (mat as THREE.Material).shadowSide = THREE.DoubleSide;
      this.scene.add(mesh);
    }
    this.statics.clear();
  }
}

type V3 = [number, number, number];

/** A placed furniture item. Local coords: x right, y up, z toward the item's "front". */
export class Piece {
  base: THREE.Matrix4;
  constructor(public kit: Kit, public x: number, public y: number, public z: number, public rotY: number) {
    this.base = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
  }
  private local(pos: V3, rot: V3 = [0, 0, 0], scl: V3 = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl));
    return this.base.clone().multiply(m);
  }
  geo(g: THREE.BufferGeometry, mat: THREE.Material, pos: V3, rot?: V3, scl?: V3) { this.kit.addStatic(g, mat, this.local(pos, rot, scl)); return this; }
  /** Box resting with its bottom at y (pos is bottom-centre). */
  box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, rot?: V3) { return this.geo(boxGeo(w, h, d), mat, [x, y + h / 2, z], rot); }
  cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 16, rot?: V3) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg); scaleUV(g, Math.PI * 2 * Math.max(rt, rb), h);
    return this.geo(g, mat, [x, y + h / 2, z], rot);
  }
  sphere(r: number, mat: THREE.Material, x = 0, y = 0, z = 0, scl: V3 = [1, 1, 1], seg = 12) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)); scaleUV(g, Math.PI * 2 * r, Math.PI * r);
    return this.geo(g, mat, [x, y, z], [0, 0, 0], scl);
  }
  torus(r: number, tube: number, mat: THREE.Material, x: number, y: number, z: number, rot: V3 = [0, 0, 0], arc = Math.PI * 2) {
    return this.geo(new THREE.TorusGeometry(r, tube, 8, 24, arc), mat, [x, y, z], rot);
  }
  /** Soft contact shadow on the floor. */
  blob(w: number, d: number, x = 0, z = 0, opacity = 1) {
    const g = new THREE.PlaneGeometry(w * 1.3, d * 1.3); g.rotateX(-Math.PI / 2);
    void opacity;
    this.kit.addStatic(g, this.kit.shadowMat, this.local([x, 0.004, z]));
    return this;
  }
  /** Collider for a local rect (handles 90° rotations exactly, others by AABB). */
  solid(w: number, d: number, x = 0, z = 0, id?: string) {
    const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => new THREE.Vector3(x + a, 0, z + b).applyMatrix4(this.base));
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
    return this.kit.collide(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), id);
  }
  /** World position of a local point. */
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.base); }
  /** Dynamic (non-merged) group placed in this piece's frame. */
  group(x = 0, y = 0, z = 0) {
    const g = new THREE.Group(); g.position.copy(this.world(x, y, z)); g.rotation.y = this.rotY; this.kit.scene.add(g); return g;
  }
}

export function scaleUV(g: THREE.BufferGeometry, su: number, sv: number) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

/** Mesh helper for dynamic parts. */
export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
