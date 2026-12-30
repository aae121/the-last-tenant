// Material library: PBR materials built from the procedural textures.
// Geometry UVs are in metres, so `rep` is the size of one texture tile in metres.
import * as THREE from 'three';
import * as T from './textures';
import { photoTex } from './photo';

type Std = THREE.MeshStandardMaterial;

function applyRepeat(set: T.TexSet, rep: number | [number, number], rot = 0): T.TexSet {
  const [rx, ry] = typeof rep === 'number' ? [rep, rep] : rep;
  const out: T.TexSet = { map: set.map.clone() };
  if (set.normalMap) out.normalMap = set.normalMap.clone();
  if (set.roughnessMap) out.roughnessMap = set.roughnessMap.clone();
  for (const t of [out.map, out.normalMap, out.roughnessMap]) {
    if (!t) continue;
    t.repeat.set(1 / rx, 1 / ry); t.rotation = rot; t.needsUpdate = true;
  }
  return out;
}

function std(set: T.TexSet | null, rep: number | [number, number], p: THREE.MeshStandardMaterialParameters = {}, rot = 0): Std {
  const m = new THREE.MeshStandardMaterial(p);
  if (set) {
    const s = applyRepeat(set, rep, rot);
    m.map = s.map; m.normalMap = s.normalMap ?? null; m.roughnessMap = s.roughnessMap ?? null;
    if (m.normalMap) m.normalScale.set(0.6, 0.6);
  }
  return m;
}

export interface Mats { [k: string]: THREE.Material; }

/** Built once at load (takes ~0.5 s of texture generation). */
export function buildMaterials() {
  const floorSet = T.tiles({ nx: 2, base: '#e2d2b4', vary: 0.05, grout: '#8f7f66', gw: 0.006, marble: 0.8, rough: 0.22, seed: 3, dirt: 0.4 });
  const kitchenWallSet = T.tiles({ nx: 2, ny: 4, base: '#bba98c', vary: 0.04, grout: '#a8987e', gw: 0.006, marble: 0.3, rough: 0.25, seed: 5, stagger: false });
  const bathWallSet = T.tiles({ nx: 4, ny: 4, base: '#f2f1ec', vary: 0.02, grout: '#c9c6bd', gw: 0.007, rough: 0.12, seed: 9 });
  const bathFloorSet = T.tiles({ nx: 4, base: '#ecebe6', vary: 0.03, grout: '#b8b3a8', gw: 0.008, marble: 0.2, rough: 0.3, seed: 13, dirt: 0.5 });
  const cream = T.plaster('#efe2c6', 3), offwhite = T.plaster('#ede6d6', 4), ceil = T.plaster('#f3eee4', 6, 0.02);
  const pinkwall = T.plaster('#e3d3cc', 8);
  const fabricSet = (base: string, seed: number, pile = 0, weave = 64) => T.fabric({ base, seed, pile, weave });
  const woodSet = (base: string, dark: string, seed: number, scale = 1) => T.wood({ base, dark, seed, scale });

  const M = {
    // ---- architecture
    floor: std(floorSet, 1.2, { roughness: 1 }),
    floorKitchen: std(T.tiles({ nx: 3, base: '#d6c4a4', vary: 0.06, grout: '#8a7a62', gw: 0.008, marble: 0.4, rough: 0.3, seed: 17, dirt: 0.6 }), 1.2),
    floorBath: std(bathFloorSet, 1.2),
    floorBathDiag: std(bathFloorSet, 1.2, {}, Math.PI / 4),
    wallCream: std(cream, 2.5),
    wallOff: std(offwhite, 2.5),
    wallPink: std(pinkwall, 2.5),
    ceiling: std(ceil, 3),
    trim: new THREE.MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.6 }),
    skirting: std(floorSet, 1.2, { roughness: 1 }),
    wallKitchen: std(kitchenWallSet, 0.6),
    wallBath: std(bathWallSet, 1.0),
    wallpaperPlum: std(T.botanical('#4e1f39', '#c9a04e'), 0.9),
    wallpaperDamask: std(T.damask('#3b2a20', '#9a7a45'), 0.85, { metalness: 0.15 }),
    doorWhite: std(T.wood({ base: '#f3efe7', dark: '#e6e0d4', seed: 21, rough: 0.5 }), 1.0),
    doorWood: std(woodSet('#7a4422', '#40200e', 23), 1.0, { roughness: 0.5 }),
    // ---- woods
    walnut: std(woodSet('#4a2c1a', '#1f110a', 31), 1.2, { roughness: 0.35 }),
    cherry: std(woodSet('#8a4521', '#4a200c', 33), 1.0, { roughness: 0.38 }),
    medWood: std(woodSet('#8a5a30', '#4c2e14', 35), 1.0, { roughness: 0.45 }),
    darkWood: std(woodSet('#4a2c1a', '#24140a', 37), 1.0, { roughness: 0.45 }),
    pine: std(woodSet('#d1a55c', '#9c6c2c', 39), 1.0, { roughness: 0.45 }),
    orangeVeneer: std(woodSet('#c8541e', '#8c3410', 41, 0.6), 1.2, { roughness: 0.35 }),
    teak: std(woodSet('#9a5a2a', '#5a3014', 43), 1.0, { roughness: 0.4 }),
    whiteLam: new THREE.MeshStandardMaterial({ color: '#efede7', roughness: 0.45 }),
    blackLam: new THREE.MeshStandardMaterial({ color: '#232120', roughness: 0.5 }),
    // ---- fabrics
    velvetRed: new THREE.MeshPhysicalMaterial({ color: '#5a0c1a', roughness: 0.85, sheen: 0.5, sheenColor: new THREE.Color('#9a3044'), sheenRoughness: 0.5 }),
    mauve: std(fabricSet('#a88a86', 51, 0.8), 0.4),
    cream: std(fabricSet('#e6ddcf', 53, 1.2, 40), 0.3),
    pinkVelvet: new THREE.MeshPhysicalMaterial({ color: '#c08482', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#f0b8b8') }),
    navyVelvet: new THREE.MeshPhysicalMaterial({ color: '#1d2742', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#5a6a9a') }),
    beigeFabric: std(fabricSet('#cdbfa8', 55, 0.6), 0.4),
    orangeTiger: std(T.stripes(['#e0661c', '#1b1410', '#e0661c', '#f08a2c'], 57), 0.3),
    fluffyWhite: std(fabricSet('#f4f2ee', 59, 3, 20), 0.2),
    // ---- curtains
    tealDrape: new THREE.MeshPhysicalMaterial({ color: '#122f40', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#33586e'), side: THREE.DoubleSide }),
    mauveDrape: std(fabricSet('#8e7a76', 61, 0.4), 0.4, { side: THREE.DoubleSide }),
    sheer: new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
    lace: new THREE.MeshStandardMaterial({ color: '#efe8d8', roughness: 0.9, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
    blueDrape: std(fabricSet('#1e88c8', 63), 0.4, { side: THREE.DoubleSide }),
    brownDrape: std(fabricSet('#3a2418', 65), 0.4, { side: THREE.DoubleSide }),
    leafCurtain: std(T.leafPrint(), 0.7, { side: THREE.DoubleSide }),
    navyDrape: std(fabricSet('#24345e', 67), 0.4, { side: THREE.DoubleSide }),
    peachDrape: std(fabricSet('#e3a07a', 69), 0.4, { side: THREE.DoubleSide }),
    plumDrape: new THREE.MeshPhysicalMaterial({ color: '#4b1530', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#a04070'), side: THREE.DoubleSide }),
    beigeSheer: new THREE.MeshStandardMaterial({ color: '#d9c08a', roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    darkDrape: std(fabricSet('#2a1c14', 71), 0.4, { side: THREE.DoubleSide }),
    // ---- rugs (0..1 UV rugs use their own geometry)
    rugRed: std(T.medallionRug(), 1, { roughness: 1 }),
    rugFaded: std(T.fadedRug(), 1, { roughness: 1 }),
    rugShag: std(fabricSet('#e9e1d2', 73, 4, 16), 0.3),
    rugTeal: std(fabricSet('#1f7a78', 75, 4, 16), 0.3),
    rugBeige: std(T.fadedRug(), 1, { roughness: 1, color: '#e8dcc6' }),
    runner: std(T.patchwork(), 0.75),
    runnerStripes: std(T.stripes(['#4a4a4a', '#d8d8d4', '#7a7a78', '#2a2a2a', '#b0b0ac'], 77), 0.5),
    // ---- metals & stone
    gold: new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: 0.32 }),
    brass: new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 1, roughness: 0.4 }),
    copperPipe: new THREE.MeshStandardMaterial({ color: '#b87a4b', metalness: 1, roughness: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#e8e8e8', metalness: 1, roughness: 0.12 }),
    steel: std(T.brushed('#c9ccd0'), [0.5, 0.5], { metalness: 1, roughness: 0.4 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: '#3a3c40', metalness: 0.8, roughness: 0.45 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: '#1a1a1a', metalness: 0.7, roughness: 0.5 }),
    greyMetal: new THREE.MeshStandardMaterial({ color: '#9a9c9e', metalness: 0.6, roughness: 0.5 }),
    foil: std(T.crumpled('#cfd2d6'), 0.4, { metalness: 1, roughness: 0.35 }),
    marbleBlack: std(T.tiles({ nx: 1, base: '#202020', vary: 0, grout: '#202020', gw: 0, marble: 1.2, rough: 0.12, seed: 81 }), 0.8),
    marbleGrey: std(T.tiles({ nx: 1, base: '#b9b5ad', vary: 0, grout: '#b9b5ad', gw: 0, marble: 1, rough: 0.2, seed: 83 }), 0.8),
    // ---- plastics, ceramics, misc
    ceramic: new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 0.12 }),
    plasticWhite: new THREE.MeshStandardMaterial({ color: '#eeeeea', roughness: 0.35 }),
    plasticBlack: new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.4 }),
    plasticRed: new THREE.MeshStandardMaterial({ color: '#b3161b', roughness: 0.4 }),
    plasticBlue: new THREE.MeshStandardMaterial({ color: '#1d4fa8', roughness: 0.4 }),
    plasticGreen: new THREE.MeshStandardMaterial({ color: '#7ac62a', roughness: 0.45 }),
    plasticPink: new THREE.MeshStandardMaterial({ color: '#e0306f', roughness: 0.4 }),
    plasticBrown: new THREE.MeshStandardMaterial({ color: '#4a2e1e', roughness: 0.5 }),
    plasticClear: new THREE.MeshStandardMaterial({ color: '#dfe9ee', roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }),
    rubber: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 }),
    gymBlue: new THREE.MeshStandardMaterial({ color: '#4f8fc0', roughness: 0.35 }),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe3ea', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }),
    glassGreen: new THREE.MeshStandardMaterial({ color: '#7fae8e', roughness: 0.08, transparent: true, opacity: 0.35, depthWrite: false }),
    frosted: new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.5, transparent: true, opacity: 0.8 }),
    frostedAmber: new THREE.MeshStandardMaterial({ color: '#d9a45a', roughness: 0.5, transparent: true, opacity: 0.85, emissive: '#3a2410', emissiveIntensity: 0.4 }),
    screen: new THREE.MeshStandardMaterial({ color: '#050607', roughness: 0.12, metalness: 0.2 }),
    paper: new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.9 }),
    cardboard: new THREE.MeshStandardMaterial({ color: '#b08a5a', roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#2f5a2a', roughness: 0.6, side: THREE.DoubleSide }),
    terracotta: new THREE.MeshStandardMaterial({ color: '#9a4e2e', roughness: 0.8 }),
    flowerRed: new THREE.MeshStandardMaterial({ color: '#9e1020', roughness: 0.6 }),
    flowerYellow: new THREE.MeshStandardMaterial({ color: '#e8c21a', roughness: 0.6 }),
    binBag: new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.3, metalness: 0.1 }),
    tote: new THREE.MeshStandardMaterial({ color: '#efece4', roughness: 0.95 }),
    shadow: new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.45, depthWrite: false, alphaMap: T.radialTex(), polygonOffset: true, polygonOffsetFactor: -2 }),
    beam: new THREE.MeshBasicMaterial({ color: '#8fa4d8', transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    beamSodium: new THREE.MeshBasicMaterial({ color: '#e08a3a', transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    plaque: new THREE.MeshStandardMaterial({ map: T.plaqueTexture(), roughness: 0.35 }),
    clockFace: new THREE.MeshStandardMaterial({ map: T.clockFace(), roughness: 0.6 }),
    torn: new THREE.MeshStandardMaterial({ map: T.tornPatch(), transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4 }),
  };

  // Clothes: a palette of fabrics for piles and draped garments.
  const clothes: Std[] = ['#2b2b33', '#7a3a7a', '#e2c34a', '#c43b5a', '#3a5a8a', '#e8e4dc', '#5a4a3a', '#b03030', '#2f6b5a', '#d98aa8', '#1c1c1c', '#8a7a68']
    .map((c, i) => std(fabricSet(c, 100 + i, 0.6), 0.35));

  // real plaster relief on the painted walls and ceiling (a Poly Haven scan, CC0): the paint colours stay the flat's own
  const relief = (m: Std, tile: number, k: number) => {
    m.normalMap = photoTex('white_plaster_02', 'nor_gl', 1 / tile, 1 / tile); m.normalScale.set(k, k);
    m.roughnessMap = photoTex('white_plaster_02', 'rough', 1 / tile, 1 / tile); m.roughness = 1;
  };
  relief(M.wallCream, 1.6, 0.45); relief(M.wallOff, 1.6, 0.45); relief(M.wallPink, 1.6, 0.45); relief(M.ceiling, 2.2, 0.3);

  return { ...M, clothes };
}

export type Materials = ReturnType<typeof buildMaterials>;

/** Emissive material for a light fixture's bulb/shade, toggled per fixture. */
export function bulbMaterial(color = '#ffd9a0') {
  return new THREE.MeshStandardMaterial({ color: '#fff8ee', emissive: new THREE.Color(color), emissiveIntensity: 0, roughness: 0.4 });
}
