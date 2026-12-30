// The painter in the study: a furious, foul-mouthed girl with explosive neon hair, sitting at the desk and painting
// with a 60-colour acrylic set. The painting really fills up stroke by stroke; when it's "ruined" she scribbles
// over it, rips it off and starts again. She screams once, the first time you bother her; after that she just grumbles.
// E on the desk bothers her. She never gets up.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak } from './people';
import type { Target } from './hit';
import { Nav, Mover } from './friends';
import type { AABB } from '../world/kit';
import { SOFRA, type Sq } from './squishy';

const SEAT = new THREE.Vector3(23.5, 0, 6.72);            // her chair, facing the desk (+x)
const PAPER = new THREE.Vector3(24.08, 0.764, 6.72);        // taped to the desk in front of her
const ROOM = { x0: 20.5, x1: 24.5, z0: 5.3, z1: 9.3 };    // study
const RANTS = [
  'THIS STUPID PAINT WON\'T DRY!',
  'WHAT THE HELL IS THIS COLOR?!',
  'DAMN IT! I RUINED IT AGAIN!',
  'SIXTY COLORS AND NOT ONE OF THEM IS THE RIGHT GREEN!',
  'OH, CRAP! CRAP, CRAP, CRAP!',
  'SHUT UP! I AM CREATING!',
  'WHAT THE #@%&!',
  'THIS BRUSH IS A PIECE OF JUNK!',
  'UGH! EVERYTHING IN THIS FLAT IS SO STUPID!',
];
const AT_YOU = [
  'GET OUT OF MY ROOM, YOU NOSY IDIOT!',
  'STOP STARING AT ME, WEIRDO!',
  'WHAT?! WHAT DO YOU WANT?! GO AWAY!',
  'DON\'T TOUCH MY PAINTS OR I SWEAR...!',
  'DID I SAY YOU COULD COME IN?! NO! OUT!',
];
const PLAY_LINES = ['HEHEHE. CRUNCHY.', 'THIS IS THE ONLY THING THAT CALMS ME DOWN.', 'SQUIIISH... AAAH. SO SATISFYING.', 'DON\'T LOOK AT ME. I\'M SQUISHING.', 'IT RISES SO SLOWLY... I LOVE IT.', 'CRUNCH CRUNCH CRUNCH! HAHAHA!'];
const OPENERS = [
  'UGH, WHAT?! CAN\'T YOU SEE I\'M PAINTING?! ...FINE. WHAT DO YOU WANT?!',
  'YOU AGAIN?! KNOCK NEXT TIME, IDIOT! WELL?! SPIT IT OUT!',
  'OH GREAT, A VISITOR. JUST WHAT I NEEDED. WHAT?!',
];
// 60 acrylic colours: 48 hues across light/mid/dark, plus neutrals, metallics and neons
const PALETTE: string[] = [];
for (let h = 0; h < 16; h++) for (const [s, l] of [[85, 62], [80, 48], [70, 32]]) PALETTE.push(`hsl(${h * 22.5},${s}%,${l}%)`);
PALETTE.push('#ffffff', '#f2ead3', '#c8c8c8', '#808080', '#3a3a3a', '#000000', '#d4af37', '#c0c0c0', '#b87333', '#ff1fae', '#39ff14', '#00e5ff');

const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(g, m); me.position.set(x, y, z); return me; };
const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return { t, cv }; };

export function buildGirl() {
  const root = new THREE.Group(); root.position.copy(SEAT); root.rotation.y = Math.PI / 2; // local +z faces the desk
  // her chair: a beaten-up swivel chair
  const chairM = std('#1d1d22', { roughness: 0.5 });
  root.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18), chairM, 0, 0.47, 0));
  root.add(mesh(new THREE.BoxGeometry(0.44, 0.5, 0.06), chairM, 0, 0.78, -0.24));
  root.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), std('#9aa0a6', { metalness: 1, roughness: 0.3 }), 0, 0.23, 0));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const leg = mesh(new THREE.BoxGeometry(0.04, 0.03, 0.28), chairM, Math.sin(a) * 0.13, 0.04, Math.cos(a) * 0.13); leg.rotation.y = a; root.add(leg); }

  const skin = std('#d9a07a', { roughness: 0.6 });
  // tie-dye shirt splattered with paint
  const shirt = tex(256, 256, c => {
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 180);
    ['#ff2d95', '#ffd400', '#2dff9b', '#2d7bff', '#b02dff', '#ff2d95'].forEach((col, i) => g.addColorStop(i / 5, col));
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) { c.fillStyle = PALETTE[Math.floor(Math.random() * PALETTE.length)]; c.beginPath(); c.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 7, 0, 7); c.fill(); }
  }).t;
  const jeans = tex(128, 128, c => { c.fillStyle = '#3d5a8c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e8e4da'; for (let i = 0; i < 6; i++) c.fillRect(20 + Math.random() * 80, Math.random() * 120, 18, 4); for (let i = 0; i < 30; i++) { c.fillStyle = PALETTE[Math.floor(Math.random() * 60)]; c.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); } }).t;
  const body = new THREE.Group(); body.position.y = 0.52; root.add(body);
  const torso = mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 14), std('#ffffff', { map: shirt }), 0, 0.3, 0.02); torso.rotation.x = 0.25; body.add(torso);
  const seated: THREE.Mesh[] = [], legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const thigh = mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.42, 10), std('#ffffff', { map: jeans }), s * 0.09, 0.02, 0.2); thigh.rotation.x = Math.PI / 2; body.add(thigh);
    const shin = mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.44, 10), std('#ffffff', { map: jeans }), s * 0.09, -0.24, 0.41); body.add(shin);
    const shoe = mesh(new THREE.BoxGeometry(0.12, 0.1, 0.27), std(s < 0 ? '#39ff14' : '#ff1fae', { roughness: 0.4 }), s * 0.09, -0.47, 0.46); body.add(shoe); // mismatched neon sneakers
    seated.push(thigh, shin, shoe);
    // standing legs, for when she runs
    const leg = new THREE.Group(); leg.position.set(s * 0.09, 0.02, 0.02); leg.visible = false; body.add(leg);
    leg.add(mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.8, 10), std('#ffffff', { map: jeans }), 0, -0.4, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.27), std(s < 0 ? '#39ff14' : '#ff1fae', { roughness: 0.4 }), 0, -0.8, 0.05));
    legs.push(leg);
  }
  const head = new THREE.Group(); head.position.set(0, 0.68, 0.13); body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.1, 20, 16), skin));
  const black = std('#111111'), white = std('#ffffff', { roughness: 0.3 });
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), white, s * 0.038, 0.02, 0.085));
    head.add(mesh(new THREE.SphereGeometry(0.009, 6, 5), black, s * 0.038, 0.02, 0.105));
    head.add(mesh(new THREE.TorusGeometry(0.024, 0.004, 4, 12), black, s * 0.038, 0.02, 0.092)); // heavy eyeliner
    const brow = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), std('#ff1fae'), s * 0.04, 0.058, 0.093); brow.rotation.z = s * 0.5; head.add(brow); // furious pink brows
    head.add(mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16), std('#d4af37', { metalness: 1, roughness: 0.25 }), s * 0.1, -0.05, 0.0).rotateY(Math.PI / 2) as THREE.Mesh); // big hoops
    head.add(mesh(new THREE.SphereGeometry(0.012, 6, 5), std('#ff8fbf'), s * 0.06, -0.02, 0.075)); // flushed cheeks
  }
  head.add(mesh(new THREE.ConeGeometry(0.013, 0.03, 6).rotateX(Math.PI / 2), skin, 0, -0.005, 0.105));
  head.add(mesh(new THREE.TorusGeometry(0.008, 0.0025, 4, 10), std('#c0c0c0', { metalness: 1 }), 0.008, -0.022, 0.108)); // nose ring
  const mouth = mesh(new THREE.SphereGeometry(1, 14, 10), std('#4a0b18'), 0, -0.05, 0.088); mouth.scale.set(0.025, 0.012, 0.015); head.add(mouth);
  // CRAZY hair: an explosion of neon spikes and corkscrews
  const hair = new THREE.Group(); head.add(hair);
  const neon = ['#ff1fae', '#39ff14', '#00e5ff', '#b02dff', '#ffd400', '#ff6a00'];
  for (let i = 0; i < 46; i++) {
    const u = Math.random(), th = Math.random() * Math.PI * 2, ph = Math.acos(1 - u * 1.25); // upper/back of the head
    const dir = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    if (dir.z > 0.55 && dir.y < 0.5) continue; // keep the face clear
    const len = 0.12 + Math.random() * 0.2;
    const spike = mesh(new THREE.ConeGeometry(0.025 + Math.random() * 0.015, len, 6), std(neon[i % neon.length], { roughness: 0.5 }));
    spike.position.copy(dir.clone().multiplyScalar(0.085 + len / 2)); spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    hair.add(spike);
  }
  for (let i = 0; i < 8; i++) { // corkscrew curls
    const a = i / 8 * Math.PI * 2, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 20; k++) { const t = k / 20; pts.push(new THREE.Vector3(Math.cos(a) * (0.09 + t * 0.12) + Math.cos(t * 18) * 0.02, 0.04 + t * 0.12 - t * t * 0.2, Math.sin(a) * (0.09 + t * 0.12) - 0.03 + Math.sin(t * 18) * 0.02)); }
    hair.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.009, 5), std(neon[(i + 2) % neon.length])));
  }
  // arms: right one paints, left one slams the desk
  const arms: THREE.Group[] = []; const fore: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.19, 0.48, 0.06); body.add(sh);
    sh.add(mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.26, 10), skin, 0, -0.13, 0));
    const f = new THREE.Group(); f.position.y = -0.26; sh.add(f);
    f.add(mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.24, 10), skin, 0, -0.12, 0));
    f.add(mesh(new THREE.SphereGeometry(0.038, 10, 8), skin, 0, -0.25, 0));
    for (let k = 0; k < 4; k++) f.add(mesh(new THREE.SphereGeometry(0.008, 6, 5), std(PALETTE[k * 13 % 60]), (k - 1.5) * 0.012, -0.24, 0.035)); // painted nails
    arms.push(sh); fore.push(f);
  }
  // the brush in her right hand
  const brush = new THREE.Group(); brush.position.set(0, -0.27, 0.02); fore[1].add(brush);
  brush.add(mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.22, 6), std('#c9302c'), 0, -0.05, 0));
  brush.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 6), std('#c0c0c0', { metalness: 1 }), 0, -0.17, 0));
  const tip = mesh(new THREE.ConeGeometry(0.008, 0.035, 6).rotateX(Math.PI), std('#ff1fae'), 0, -0.2, 0); brush.add(tip);
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, body, head, hair, mouth, arms, fore, tip, seated, legs };
}

function buildDeskKit(scene: THREE.Scene) {
  // the painting (a live canvas) taped to the desk
  const { t: paperT, cv } = tex(512, 384, c => { c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, 512, 384); });
  const paper = mesh(new THREE.PlaneGeometry(0.42, 0.31), new THREE.MeshStandardMaterial({ map: paperT, roughness: 0.9 }));
  paper.rotation.x = -Math.PI / 2; paper.position.copy(PAPER); scene.add(paper);
  for (const [dx, dz] of [[-0.19, -0.13], [0.19, -0.13], [-0.19, 0.13], [0.19, 0.13]]) { const tape = mesh(new THREE.PlaneGeometry(0.05, 0.02), std('#efe2b0')); tape.rotation.x = -Math.PI / 2; tape.position.set(PAPER.x + dx, PAPER.y + 0.001, PAPER.z + dz); scene.add(tape); }
  // the acrylic set: an open box with 60 tubes, 10 x 6
  const box = new THREE.Group(); box.position.set(24.03, 0.762, 6.06); box.rotation.y = Math.PI / 2; scene.add(box);
  box.add(mesh(new THREE.BoxGeometry(0.42, 0.012, 0.26), std('#1c1c1c'), 0, 0.006, 0));
  const lid = tex(256, 128, c => { c.fillStyle = '#111'; c.fillRect(0, 0, 256, 128); PALETTE.forEach((col, i) => { c.fillStyle = col; c.fillRect(8 + (i % 20) * 12, 8 + Math.floor(i / 20) * 12, 10, 10); }); c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.fillText('ACRYLIC  60', 30, 100); }).t;
  const lidM = mesh(new THREE.PlaneGeometry(0.42, 0.26), std('#ffffff', { map: lid })); lidM.position.set(0, 0.13, -0.15); lidM.rotation.x = -0.35; box.add(lidM);
  const tubeG = new THREE.CylinderGeometry(0.008, 0.01, 0.06, 8).rotateZ(Math.PI / 2), capG = new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8).rotateZ(Math.PI / 2);
  PALETTE.forEach((col, i) => {
    const x = -0.17 + (i % 10) * 0.038, z = -0.1 + Math.floor(i / 10) * 0.04;
    box.add(mesh(tubeG, std('#e8e8e8', { metalness: 0.6, roughness: 0.35 }), x, 0.022, z));
    box.add(mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.025, 8).rotateZ(Math.PI / 2), std(col), x - 0.008, 0.022, z)); // colour band
    box.add(mesh(capG, std(col, { roughness: 0.4 }), x + 0.035, 0.022, z));
  });
  // palette with blobs, water jar, spare brushes
  const pal = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.008, 24), std('#d9c3a0'), 24.02, 0.766, 7.03); pal.scale.set(1.2, 1, 0.8); scene.add(pal);
  for (let i = 0; i < 9; i++) scene.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), std(PALETTE[(i * 7) % 60], { roughness: 0.25 }), 24.02 + Math.cos(i) * 0.08, 0.773, 7.03 + Math.sin(i) * 0.05));
  const jar = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), new THREE.MeshStandardMaterial({ color: '#7a6a8c', transparent: true, opacity: 0.6, roughness: 0.1 }), 23.98, 0.815, 7.2); scene.add(jar);
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 6), std(['#c9302c', '#2a6fb0', '#e0b020'][i]), 23.98 + (i - 1) * 0.012, 0.9, 7.2); b.rotation.z = (i - 1) * 0.2; scene.add(b); }
  return { paperT, cv };
}

export class Girl {
  private m = buildGirl(); private kit: { paperT: THREE.CanvasTexture; cv: HTMLCanvasElement };
  private now = 0; private dead = false; private talkCd = 0; private rantT = 6; private yellT = 0; private inRoom = false;
  private strokeT = 0; private strokes = 0; private color = PALETTE[0]; private bx = 256; private by = 192; private fury = 0; private slamT = 0;

  private nav: Nav; private mv = new Mover(SEAT); private runner = new THREE.Group(); private running: 'no' | 'back' | 'sofra' | 'play' = 'no'; private seatSpot: THREE.Vector3;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, colliders: AABB[]) {
    scene.add(this.m.root, this.runner); this.kit = buildDeskKit(scene);
    this.nav = new Nav(colliders); this.seatSpot = this.nav.nearFree(SEAT.x - 0.5, SEAT.z);
    this.makeSplat();
  }

  // ------------------------------------------------------------------------------------------- squishy break at the sofra
  private playT = 55 + Math.random() * 30; private sq: Sq | null = null; private playDur = 0; private sqT = 0; private sqHold = 0; private sqCount = 0; private playLineT = 0;
  private fromPlay = false; private splat = new THREE.Group(); private splatT = 0; private sofraSpot = new THREE.Vector3();
  private makeSplat() {
    const goo = new THREE.MeshStandardMaterial({ color: '#bff3ff', roughness: 0.08, metalness: 0.2, emissive: '#3a8aa0', emissiveIntensity: 0.6 });
    const spots = [[0.03, 0.03, 0.095, 0.03], [-0.04, 0.0, 0.09, 0.034], [0.0, -0.045, 0.092, 0.026], [0.06, -0.01, 0.07, 0.022], [-0.02, 0.08, 0.07, 0.03], [0.05, 0.1, 0.02, 0.035], [-0.07, 0.06, 0.03, 0.03]];
    for (const s of spots) { const b = new THREE.Mesh(new THREE.SphereGeometry(s[3], 10, 8), goo); b.position.set(s[0] * 1.15, s[1], s[2] + 0.012); b.scale.set(1.5, 1.2, 0.6); this.splat.add(b); }
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05 + Math.random() * 0.05, 4, 8), goo); d.position.set(-0.07 + i * 0.035, -0.08, 0.085); this.splat.add(d); } // drips down her chin
    const pos = new Float32Array(80 * 3); for (let i = 0; i < 80; i++) pos.set([(Math.random() - 0.5) * 0.2, (Math.random() - 0.4) * 0.2, 0.06 + Math.random() * 0.05], i * 3);
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.splat.add(new THREE.Points(gg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.012 })));
    this.splat.visible = false; this.m.head.add(this.splat);
  }
  /** Her glitter toothpaste squishy burst in her face. */
  toothpasteFace() {
    this.splat.visible = true; this.splatT = 45;
    this.yell('AAAAAAAAH! IT EXPLODED! IT\'S IN MY FACE! IN MY HAIR! STICKY GLITTER TOOTHPASTE EVERYWHERE!!!');
    this.playDur = Math.min(this.playDur, 3.5); this.sqHold = 0;
  }
  private leaveDesk() {
    const m = this.m; this.running = 'sofra'; this.mv.pos.copy(this.seatSpot); this.mv.yaw = -Math.PI / 2;
    this.runner.add(m.body); m.body.position.set(0, 0.84, 0); m.body.rotation.set(0, 0, 0); this.runner.visible = true;
    m.seated.forEach(x => (x.visible = false)); m.legs.forEach(l => (l.visible = true));
    this.sofraSpot.copy(this.nav.nearFree(SOFRA.x - 0.78, SOFRA.z));
    this.yell(['Squishy break. Nobody touch my painting.', 'I need my squishies.', 'Time to squish something.'][Math.floor(Math.random() * 3)], false, true);
  }
  private standFromSofra() {
    const m = this.m; if (this.sq) { this.g.squish?.girlReturn(this.sq); this.sq = null; }
    m.body.position.set(0, 0.84, 0); m.body.rotation.set(0, 0, 0); m.legs.forEach(l => (l.rotation.x = 0));
  }
  private updatePlay(dt: number) {
    const m = this.m, t = this.now;
    this.runner.position.set(this.sofraSpot.x, 0, this.sofraSpot.z); this.mv.pos.copy(this.sofraSpot); this.mv.yaw = Math.atan2(SOFRA.x - this.sofraSpot.x, SOFRA.z - this.sofraSpot.z); this.runner.rotation.y = this.mv.yaw;
    m.body.position.y = 0.2; m.legs.forEach(l => (l.rotation.x = -1.45)); // sitting cross-legged-ish on the cushion
    if (!this.sq) { this.sq = this.g.squish?.girlTake() ?? null; if (this.sq) { this.runner.add(this.sq.root); this.sq.root.position.set(0, 0.5, 0.3); this.sq.root.rotation.set(0, Math.PI / 2, 0); this.sqT = 1; } else { this.playDur = Math.min(this.playDur, 2); } }
    this.playDur -= dt; this.playLineT -= dt; this.sqT -= dt;
    const it = this.sq;
    if (it) {
      if (this.sqHold > 0) { this.sqHold -= dt; it.press = this.sqHold > 0; }
      else if (this.sqT <= 0) {
        this.sqCount++; this.sqT = 1.4 + Math.random() * 1.2;
        this.sqHold = it.kind === 'paste' && this.sqCount >= 3 ? 2.2 : 0.4 + Math.random() * 0.7; // three squeezes in, she goes too hard on the toothpaste
        if (it.kind === 'paste' && this.sqCount === 3) this.yell('Harder... harder... I want to see the glitter come out...', false, true);
      }
      if (this.playLineT <= 0 && this.yellT <= 0) { this.playLineT = 7 + Math.random() * 5; this.yell(PLAY_LINES[Math.floor(Math.random() * PLAY_LINES.length)], false, true); }
    }
    // pose: hunched over the squishy, both hands squeezing
    const squeezing = !!it?.press;
    m.body.rotation.x = 0.25; m.body.rotation.z = Math.sin(t * 1.2) * 0.03;
    m.head.rotation.x = this.yellT > 1.6 ? -0.3 : 0.5; m.head.rotation.y = Math.sin(t * 0.7) * 0.15;
    const yelling = this.yellT > 1.6; m.mouth.scale.set(0.028, yelling ? 0.035 + Math.abs(Math.sin(t * 24)) * 0.012 : 0.012, 0.015);
    const L = m.arms[0], R = m.arms[1], FL = m.fore[0], FR = m.fore[1];
    L.rotation.set(-1.15, 0, squeezing ? -0.35 : -0.2); R.rotation.set(-1.15, 0, squeezing ? 0.35 : 0.2); FL.rotation.x = FR.rotation.x = squeezing ? -0.9 : -0.6;
    if (this.playDur <= 0) {
      this.standFromSofra(); this.running = 'back'; this.fromPlay = true;
      if (!this.splat.visible) this.yell(['Okay. I am calm now.', 'Squishy break over. Back to painting.'][Math.floor(Math.random() * 2)], false, true);
    }
  }

  // ------------------------------------------------------------------------------------------- back to the desk
  private sitDown() {
    const m = this.m; this.running = 'no';
    m.root.add(m.body); m.body.position.set(0, 0.52, 0); m.body.rotation.set(0, 0, 0);
    m.seated.forEach(x => (x.visible = true)); m.legs.forEach(l => { l.visible = false; l.rotation.x = 0; });
  }
  private updateRun(dt: number) {
    const m = this.m, t = this.now; let moving = false;
    if (this.running === 'play') { this.updatePlay(dt); return; }
    if (this.running === 'sofra') { if (this.mv.walk(this.nav, this.sofraSpot, dt, 1.4, 0.15)) { this.running = 'play'; this.playDur = 22 + Math.random() * 10; this.sqCount = 0; this.sqHold = 0; this.playLineT = 3; this.A.thud(this.sofraSpot.clone().setY(0.2), 0.3, 120); return; } moving = true; }
    if (this.running === 'back') {
      if (this.mv.walk(this.nav, this.seatSpot, dt, 1.3, 0.2)) { this.sitDown(); this.fromPlay = false; return; }
      moving = true;
    }
    this.runner.position.set(this.mv.pos.x, moving ? Math.abs(Math.sin(t * 12)) * 0.05 : 0, this.mv.pos.z); this.runner.rotation.y = this.mv.yaw;
    const sp = 7; if (this.running === 'sofra') { m.body.position.y = 0.84; }
    m.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * sp + i * Math.PI) * 0.8 : 0; });
    m.body.rotation.x = 0; m.body.rotation.z = Math.sin(t * sp) * 0.05;
    m.head.rotation.x = -0.2; m.head.rotation.y = Math.sin(t * 10) * 0.35; // looking back over her shoulder
    m.hair.rotation.z = Math.sin(t * 20) * 0.15;
    const yelling = this.yellT > 1.6;
    m.mouth.scale.set(0.028, yelling ? 0.035 + Math.abs(Math.sin(t * 24)) * 0.012 : 0.02, 0.015);
    const L = m.arms[0], R = m.arms[1], FL = m.fore[0], FR = m.fore[1];
    { L.rotation.set(Math.sin(t * 7) * 0.5, 0, -0.1); R.rotation.set(-Math.sin(t * 7) * 0.5, 0, 0.1); FL.rotation.x = FR.rotation.x = -0.3; }
  }
  reset() { if (this.sq) { this.g.squish?.girlReturn(this.sq); this.sq = null; } this.splat.visible = false; this.splatT = 0; this.playT = 55 + Math.random() * 30; if (this.running !== 'no') { this.standFromSofra(); this.sitDown(); } this.runner.rotation.set(0, 0, 0); this.runner.visible = true; this.dead = !!this.g.s.flags['dead-girl']; this.m.root.visible = !this.dead; this.m.root.rotation.x = 0; this.talkCd = 0; this.rantT = 6; this.yellT = 0; this.inRoom = false; this.screamed = this.greeted = false; this.newPaper(); }

  /** E on the desk. */
  deskPrompt() { return this.dead ? 'Examine · the abandoned painting' : 'Bother · Karma, the angry painter'; }
  targets(): Target[] {
    return [{
      id: 'girl', radius: 0.5, alive: () => !this.dead, center: () => this.running !== 'no' ? this.mv.pos.clone().setY(1.25) : SEAT.clone().setY(1.1),
      hit: hard => {
        if (!hard) { this.g.ui.endChoice(); this.yell('DID YOU JUST HIT ME?! YOU ABSOLUTE MANIAC! GET OUT!', true, false, true); return; }
        this.g.ui.endChoice(); this.yell('AAAH! MY MASTERPIECE WAS NEVER FINISHED...!', false, false, true);
        if (this.sq) { this.g.squish?.girlReturn(this.sq); this.sq = null; }
        this.dead = true; this.g.s.flags['dead-girl'] = true; this.g.combat?.kill(this.running !== 'no' ? this.runner : this.m.root, this.running !== 'no' ? 1.55 : 1.25); this.g.autosave();
      },
    }];
  }
  bother() {
    if (this.running === 'sofra' || this.running === 'play') { this.g.ui.say('Her chair is empty. She went to the sofra in the TV lounge to play with her squishies.'); return; }
    if (this.running !== 'no') { this.g.ui.say('Her chair is empty. She\'s on her way back from her squishies.'); return; }
    if (this.dead) { this.g.ui.say('A half-finished painting, sixty open tubes of paint, and nobody screaming. It is very quiet in here now.'); return; } if (this.talkCd > 26) this.yell(AT_YOU[Math.floor(Math.random() * AT_YOU.length)], true); else this.talk(); }

  /** She talks to you: an opener, then you pick what to say. */
  private talk() {
    this.talkCd = 30;
    this.yell(OPENERS[Math.floor(Math.random() * OPENERS.length)], true);
    const opts = ['Nice painting!', 'Have you seen the kitty?', 'Can I borrow a color?', 'Why are you so angry?'];
    setTimeout(() => this.g.ui.choose('Karma is waiting. Say something:', opts, i => {
      if (i === 0) this.yell('NICE?! IT\'S A DISASTER! ...WAIT, YOU REALLY THINK SO? ...DON\'T LOOK AT IT! GET OUT!');
      else if (i === 1) {
        const k = this.g.friends?.kittyStatus() ?? 'baked';
        this.yell(k === 'baked' ? 'THE CAT?! THAT GRUMPY OLD COOK BAKED IT! THIS HOUSE IS INSANE!'
          : k === 'carried' ? 'IT\'S IN YOUR ARMS, GENIUS! WOW!'
          : k === 'Study Bedroom' ? 'IT\'S UNDER MY FEET RIGHT NOW, IDIOT! TAKE IT AWAY!'
          : `THAT STUPID CAT WALKED ACROSS MY PALETTE! LAST I SAW IT WAS IN THE ${k.toUpperCase()}! NOW GO!`);
      }
      else if (i === 2) this.yell('SIXTY COLORS AND YOU WANT TO STEAL ONE?! ...TAKE THE BEIGE. NOBODY USES THE BEIGE. NOW GET OUT!');
      else if (i === 3) this.yell('BECAUSE THE PAINT WON\'T DRY, THE LADY IN THE BIG BEDROOM WON\'T STOP SCREAMING, AND THE DELIVERY GUYS COME EVERY MINUTE! THAT\'S WHY!');
      else this.yell('OH, NOW YOU\'RE SILENT?! WEIRDO!');
    }, 12000), 900);
  }

  /** She screams (the shriek and the shouting) once, the first time; after that she says the same things in her normal voice, unless she is hurt. */
  private screamed = false; private greeted = false;
  private yell(line: string, slam = false, quiet = false, hurt = false) {
    if (!quiet && this.screamed && !hurt) { quiet = true; line = line.replace(/A{3,}H+/g, 'Ah').replace(/([A-Z])\1{2,}/g, '$1'); }
    if (!quiet) this.screamed = true;
    if (quiet) {
      speak(line.toLowerCase(), { who: 'Karma', lang: 'en', pitch: 1.5, rate: 1.15, volume: 0.6 });
      if (this.mv.pos.distanceTo(this.P.pos) < 6 || this.isIn()) this.g.ui.say(`Karma: "${line.charAt(0) + line.slice(1).toLowerCase()}"`);
      return;
    }
    const dur = 1.0 + Math.random() * 0.8;
    this.yellT = dur + 1.6; this.rantT = 10 + Math.random() * 12;
    this.A.ladyScream(this.running !== 'no' ? this.mv.pos.clone().setY(1.4) : PAPER.clone().setY(1.1), Math.min(dur, 1.2), 1.25);
    setTimeout(() => speak(line.replace(/#@%&/g, 'beep').toLowerCase(), { who: 'Karma', lang: 'en', pitch: 1.6, rate: 1.4, volume: 1 }), dur * 600);
    this.g.ui.say(`${this.running === 'play' ? (this.mv.pos.distanceTo(this.P.pos) < 6 ? 'Karma, at the sofra' : 'Karma, from the lounge') : this.running !== 'no' ? (this.mv.pos.distanceTo(this.P.pos) < 6 ? 'Karma, running' : 'Karma, somewhere in the flat') : this.isIn() ? 'Karma' : 'Karma screaming in the study'}: "${line}"`);
    if (slam) { this.slamT = 0.35; setTimeout(() => this.A.thud(PAPER.clone().setY(0.8), 0.7, 90), 180); }
  }
  private isIn() { const p = this.P.pos; return p.x > ROOM.x0 && p.x < ROOM.x1 && p.z > ROOM.z0 && p.z < ROOM.z1; }

  // ------------------------------------------------------------------------------------------- painting
  private newPaper() { const c = this.kit.cv.getContext('2d')!; c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, 512, 384); this.kit.paperT.needsUpdate = true; this.strokes = 0; this.fury = 0; }
  private paint() {
    const c = this.kit.cv.getContext('2d')!;
    if (Math.random() < 0.12) this.color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    c.strokeStyle = this.color; c.fillStyle = this.color; c.lineCap = 'round'; c.globalAlpha = 0.92;
    const r = Math.random();
    if (r < 0.08) { c.beginPath(); c.arc(this.bx, this.by, 10 + Math.random() * 25, 0, 7); c.fill(); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(this.bx + (Math.random() - 0.5) * 80, this.by + (Math.random() - 0.5) * 80, 2 + Math.random() * 5, 0, 7); c.fill(); } } // splat
    else {
      c.lineWidth = 4 + Math.random() * 14; c.beginPath(); c.moveTo(this.bx, this.by);
      for (let i = 0; i < 3; i++) { this.bx = THREE.MathUtils.clamp(this.bx + (Math.random() - 0.5) * 120, 20, 492); this.by = THREE.MathUtils.clamp(this.by + (Math.random() - 0.5) * 90, 20, 364); c.lineTo(this.bx, this.by); }
      c.stroke();
    }
    c.globalAlpha = 1; this.kit.paperT.needsUpdate = true; this.strokes++;
    (this.m.tip.material as THREE.MeshStandardMaterial).color.set(this.color);
  }
  private ruin() { // furious black scribble over everything
    const c = this.kit.cv.getContext('2d')!; c.strokeStyle = '#000'; c.lineWidth = 9; c.beginPath(); c.moveTo(30, 30);
    for (let i = 0; i < 40; i++) c.lineTo(30 + Math.random() * 452, 30 + Math.random() * 324);
    c.stroke(); this.kit.paperT.needsUpdate = true;
  }

  /** On the TV sofa with the family (the den runs her there): her desk chair is empty meanwhile. */
  away = false;
  get free() { return !this.dead && this.running === 'no' && !this.away; }
  get home() { return this.seatSpot.clone(); }
  setAway(on: boolean) { this.away = on; this.m.body.visible = !on; this.m.seated.forEach(x => (x.visible = !on)); }
  update(dt: number) {
    const s = this.g.s; if (!s || this.g.paused || s.ended || this.dead || this.away) return;
    this.now += dt; this.rantT -= dt; this.yellT -= dt; this.slamT -= dt;
    const inRoom = this.isIn();
    this.talkCd -= dt;
    if (inRoom && !this.inRoom && this.running === 'no' && !this.greeted) { this.greeted = true; this.talk(); } // only the first time you walk in
    this.inRoom = inRoom;
    this.splatT -= dt; if (this.splatT <= 0 && this.splat.visible) { this.splat.visible = false; this.yell('Finally got the glitter out of my eyebrows.', false, true); }
    if (this.running === 'no') { this.playT -= dt; if (this.playT <= 0) { this.playT = 70 + Math.random() * 50; if (this.g.squish?.active) this.yell('HEY! WHO IS PLAYING WITH MY SQUISHIES?! THOSE ARE MINE! I CAN HEAR THE CRUNCHING!', true); else if (this.g.squish) this.leaveDesk(); } }
    if (this.running !== 'no') { this.updateRun(dt); return; }
    // paint while not screaming; fury builds until she scribbles it out and rips the sheet off
    const yelling = this.yellT > 1.6;
    this.strokeT -= dt;
    if (!yelling && this.strokeT <= 0) {
      this.strokeT = 0.25 + Math.random() * 0.3; this.paint();
      if (this.strokes > 70 + Math.random() * 40) {
        this.ruin(); this.yell('Ugh. This one is garbage. New sheet.', false, true);
        setTimeout(() => { this.A.click(PAPER.clone().setY(0.9), 1500, 0.8); this.A.click(PAPER.clone().setY(0.9), 900, 0.8); this.newPaper(); }, 1800);
        this.strokes = -999; // wait for the fresh sheet
      }
    }
    // pose
    const m = this.m, t = this.now;
    m.body.rotation.z = yelling ? Math.sin(t * 28) * 0.03 : Math.sin(t * 1.3) * 0.02;
    m.body.rotation.x = yelling ? -0.15 : 0.12; // leans back to scream, hunches to paint
    m.head.rotation.x = yelling ? -0.35 : 0.45; m.head.rotation.y = yelling ? Math.sin(t * 9) * 0.3 : Math.sin(t * 0.8) * 0.15;
    m.hair.rotation.z = yelling ? Math.sin(t * 22) * 0.12 : Math.sin(t * 2) * 0.02; m.hair.scale.setScalar(yelling ? 1.08 : 1);
    m.mouth.scale.set(0.028, yelling ? 0.035 + Math.abs(Math.sin(t * 24)) * 0.012 : 0.008, 0.015);
    const [L, R] = m.arms, [FL, FR] = m.fore;
    if (yelling) { R.rotation.set(-2.4 + Math.sin(t * 12) * 0.4, 0, 0.3); FR.rotation.x = -0.6; } // brush waved in the air
    else { R.rotation.set(-0.95 + Math.sin(t * 7) * 0.12, 0, Math.sin(t * 5) * 0.15 - 0.05); FR.rotation.x = -0.9 + Math.cos(t * 7) * 0.15; } // painting strokes
    if (this.slamT > 0) { L.rotation.set(-1.0 + (0.35 - this.slamT) * 2, 0, -0.1); FL.rotation.x = -0.2; }
    else if (yelling) { L.rotation.set(-2.2 + Math.sin(t * 14 + 1) * 0.4, 0, -0.4); FL.rotation.x = -0.5; } // fist shaking
    else { L.rotation.set(-0.7, 0, -0.1); FL.rotation.x = -1.0; } // elbow on the desk
  }
}
