// Real photo textures: scanned surfaces from Poly Haven (CC0, see CREDITS.md), 1k JPGs in public/textures/<set>/.
// Each set has a colour photo, a normal map (the surface's bumps) and a roughness map (where it's shiny or matte).
// Images are loaded once and shared; each material gets its own repeat so a photo covers its real-world size.
import * as THREE from 'three';

export type PhotoSet = 'asphalt_02' | 'interlocking_concrete_pavers' | 'worn_plaster_wall' | 'yellow_plaster_02' | 'brushed_concrete' | 'white_plaster_02' | 'marble_01';
type Kind = 'diff' | 'nor_gl' | 'rough';

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
const url = (set: PhotoSet, kind: Kind) => `${import.meta.env.BASE_URL}textures/${set}/${set}_${kind}_1k.jpg`;

function shared(set: PhotoSet, kind: Kind): THREE.Texture {
  const key = `${set}/${kind}`;
  let t = cache.get(key);
  if (!t) {
    t = loader.load(url(set, kind));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (kind === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return t;
}
/** One map of a set, repeated `rx` × `ry` times across the surface's UVs (copies share the image on the GPU). */
export function photoTex(set: PhotoSet, kind: Kind, rx: number, ry: number): THREE.Texture {
  const t = shared(set, kind).clone(); t.repeat.set(rx, ry); return t;
}
/** A material made from a set. tint multiplies the photo's colour. */
export function photoMat(set: PhotoSet, rx: number, ry: number, o: THREE.MeshStandardMaterialParameters & { normal?: number } = {}): THREE.MeshStandardMaterial {
  const { normal = 1, ...rest } = o;
  return new THREE.MeshStandardMaterial({
    map: photoTex(set, 'diff', rx, ry), normalMap: photoTex(set, 'nor_gl', rx, ry), normalScale: new THREE.Vector2(normal, normal),
    roughnessMap: photoTex(set, 'rough', rx, ry), roughness: 1, ...rest,
  });
}

const images = new Map<string, Promise<HTMLImageElement>>();
/** The colour photo itself, for painting into canvases (building fronts). */
export function photoImage(set: PhotoSet): Promise<HTMLImageElement> {
  let p = images.get(set);
  if (!p) {
    p = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url(set, 'diff'); });
    images.set(set, p);
  }
  return p;
}
