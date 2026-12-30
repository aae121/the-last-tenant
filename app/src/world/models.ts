// Realistic furniture: CC0 glTF models from Poly Haven (polyhaven.com), loaded after the flat is built.
// Each model is recoloured to match the furniture in the flat (e.g. crimson velvet with a gilded frame),
// fitted to the footprint of the piece it replaces, and dropped into place. Colliders and hotspots stay in furnish.ts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** How to recolour a model's base-colour texture. Light pixels count as fabric, dark pixels as frame. */
export interface Recolor {
  fabric: string;          // tint for the light (upholstery) parts
  frame?: string;          // tint for the dark (wood) parts; omitted = keep the original wood
  gilt?: boolean;          // frame becomes metallic gold
  split?: number;          // luminance that separates fabric from frame (0..1)
  whole?: boolean;         // tint everything with `fabric`, keeping only the shading
}

export interface Placement {
  id: string;              // Poly Haven asset id (folder under public/models)
  x: number; z: number; rotY: number; y?: number;
  size: [number, number, number]; // target width, height, depth in metres (uniform scale, fits inside)
  recolor?: Recolor;
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Group>>();
const matCache = new Map<string, THREE.Material>();

function load(id: string) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(`./models/${id}/${id}.gltf`).then(g => g.scene));
  return cache.get(id)!;
}

function imageCanvas(img: CanvasImageSource & { width: number; height: number }) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(img, 0, 0);
  return { c, ctx, data: ctx.getImageData(0, 0, c.width, c.height) };
}

function copyTexSettings(src: THREE.Texture, dst: THREE.Texture, srgb: boolean) {
  dst.flipY = src.flipY; dst.wrapS = src.wrapS; dst.wrapT = src.wrapT; dst.channel = src.channel;
  dst.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; dst.anisotropy = 4; dst.needsUpdate = true;
}

function recolorMaterial(src: THREE.MeshStandardMaterial, r: Recolor): THREE.MeshStandardMaterial {
  const m = src.clone();
  const map = src.map;
  if (!map?.image) { m.color.set(r.fabric); return m; }
  const { c, ctx, data } = imageCanvas(map.image as HTMLImageElement);
  const metal = r.gilt ? imageCanvas(map.image as HTMLImageElement) : null;
  const fab = new THREE.Color(r.fabric), frm = r.frame ? new THREE.Color(r.frame) : null;
  const split = r.split ?? 0.36;
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255;
    const L = 0.299 * R + 0.587 * G + 0.114 * B;
    let t = r.whole ? 1 : Math.min(1, Math.max(0, (L - split + 0.05) / 0.1)); // 1 = fabric, 0 = frame
    t = t * t * (3 - 2 * t);
    const shadeF = Math.min(1.25, L / 0.62), shadeW = Math.min(1.3, L / 0.3);
    let oR = fab.r * shadeF, oG = fab.g * shadeF, oB = fab.b * shadeF;
    let wR = R, wG = G, wB = B;
    if (frm) { wR = frm.r * shadeW; wG = frm.g * shadeW; wB = frm.b * shadeW; }
    oR = oR * t + wR * (1 - t); oG = oG * t + wG * (1 - t); oB = oB * t + wB * (1 - t);
    // canvas holds sRGB: convert the linear tint back
    d[i] = Math.min(255, Math.pow(oR, 1 / 2.2) * 255); d[i + 1] = Math.min(255, Math.pow(oG, 1 / 2.2) * 255); d[i + 2] = Math.min(255, Math.pow(oB, 1 / 2.2) * 255);
    if (metal) { const v = (1 - t) * 255; metal.data.data[i] = metal.data.data[i + 1] = metal.data.data[i + 2] = v; }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(c); copyTexSettings(map, tex, true); m.map = tex; m.color.set('#ffffff');
  if (metal) {
    metal.ctx.putImageData(metal.data, 0, 0);
    const mt = new THREE.CanvasTexture(metal.c); copyTexSettings(map, mt, false);
    m.metalnessMap = mt; m.metalness = 1;
  }
  return m;
}

function prepare(root: THREE.Object3D, id: string, r?: Recolor) {
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true; mesh.receiveShadow = true;
    const swap = (mat: THREE.Material) => {
      const std = mat as THREE.MeshStandardMaterial;
      if (!r || !std.isMeshStandardMaterial || std.transparent || /glass|fringe/i.test(std.name)) return mat;
      const key = id + '|' + std.name + '|' + JSON.stringify(r);
      if (!matCache.has(key)) matCache.set(key, recolorMaterial(std, r));
      return matCache.get(key)!;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}

/** Load and place every model; resolves once all are in the scene (so shadows can be re-baked). */
export async function placeModels(scene: THREE.Scene, list: Placement[]) {
  await Promise.all(list.map(async p => {
    let src: THREE.Group;
    try { src = await load(p.id); } catch (e) { console.warn('model failed', p.id, e); return; }
    const obj = src.clone(true);
    prepare(obj, p.id, p.recolor);
    const box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3());
    const s = Math.min(p.size[0] / sz.x, p.size[1] / sz.y, p.size[2] / sz.z);
    const holder = new THREE.Group();
    obj.scale.setScalar(s);
    const c = box.getCenter(new THREE.Vector3());
    obj.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    holder.add(obj);
    holder.position.set(p.x, p.y ?? 0, p.z); holder.rotation.y = p.rotY;
    scene.add(holder);
  }));
}
