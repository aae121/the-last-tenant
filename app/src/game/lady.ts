// Mom, in the master bed: buried under a mountain of blankets, hair in rollers. She screams once, the first time
// something sets her off (you walking in, a poke), and after that just talks. Every so often she climbs out wrapped
// in a blanket and does things around the flat: the laundry, folding clothes, the dishes, a rest on the sofa. Then
// back to bed. Delivery riders bring her orders.
import * as THREE from 'three';
import type { Game } from './game';
import type { Player } from './player';
import type { Audio } from '../engine/audio';
import { speak } from './people';
import { Nav, Mover } from './friends';
import type { AABB } from '../world/kit';
import type { Target } from './hit';
import { ROOMS } from '../world/world';

const HEAD = new THREE.Vector3(30.1, 0.8, -0.8);       // on the pillow, headboard against the east wall
const ROOM = { x0: 26, x1: 30.6, z0: -3.4, z1: 1.8 };   // master bedroom
const LINES: [string, string][] = [
  ['AAAAAAAAAAAAAH!', 'Aaaaaaaaaaaah!'],
  ['OH MY GOD! OH MY GOD!', 'Oh my god! Oh my god!'],
  ['IT\'S FREEZING! WHO OPENED THE WINDOW?!', 'It\'s freezing! Who opened the window?!'],
  ['GET OUT! GET OUUUUT!', 'Get out! Get out!'],
  ['ANOTHER BLANKET! BRING ME ANOTHER BLANKET!', 'Another blanket! Bring me another blanket!'],
  ['AAAAH! CLOSE THE DOOOOR!', 'Aaaah! Close the door!'],
];

const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(g, m); me.position.set(x, y, z); return me; };
function pattern(draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!; draw(c);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}

function buildLady() {
  const root = new THREE.Group(); root.position.copy(HEAD);
  // blankets: a lumpy mountain, layer on layer, running from her chin down the bed (-x)
  const fabrics = [
    pattern(c => { c.fillStyle = '#b8325a'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#f4c2d0'; for (let i = 0; i < 18; i++) { c.beginPath(); c.arc(Math.random() * 128, Math.random() * 128, 6, 0, 7); c.fill(); } }),       // pink floral
    pattern(c => { c.fillStyle = '#2d4f8a'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#d9b64a'; for (let i = 0; i < 128; i += 32) { c.fillRect(i, 0, 6, 128); c.fillRect(0, i, 128, 6); } }),                                  // blue plaid
    pattern(c => { c.fillStyle = '#6b4a2e'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#8c6a48'; c.lineWidth = 3; for (let i = 0; i < 128; i += 10) { c.beginPath(); c.moveTo(0, i); c.lineTo(128, i + 5); c.stroke(); } }),  // brown wool
    pattern(c => { c.fillStyle = '#c9a227'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#7a1f1f'; for (let y = 0; y < 128; y += 16) for (let x = (y / 16 % 2) * 16; x < 128; x += 32) c.fillRect(x, y, 16, 16); }),                // mustard check
    pattern(c => { c.fillStyle = '#7d1022'; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * 128, Math.random() * 128, 30, 2); }),                // red velvet
    pattern(c => { c.fillStyle = '#e9e2cf'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#b9ae92'; c.lineWidth = 4; for (let x = 0; x < 128; x += 16) for (let y = 0; y < 128; y += 16) { c.beginPath(); c.arc(x + 8, y + 8, 5, 0, 7); c.stroke(); } }), // crochet
  ];
  const pile = new THREE.Group(); root.add(pile);
  const layers: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.SphereGeometry(1, 20, 12);
    const pos = g.attributes.position as THREE.BufferAttribute; // lumpy folds
    for (let v = 0; v < pos.count; v++) { const y = pos.getY(v); const k = 1 + Math.sin(pos.getX(v) * 7 + i) * 0.06 + Math.cos(pos.getZ(v) * 9 + i * 2) * 0.05; pos.setXYZ(v, pos.getX(v) * k, Math.max(y, -0.15) * k, pos.getZ(v) * k); }
    g.computeVertexNormals();
    const m = mesh(g, std('#ffffff', { map: fabrics[i % fabrics.length] }), -0.95 - Math.random() * 0.15, -0.2 + i * 0.035, (Math.random() - 0.5) * 0.15);
    m.scale.set(0.78 - i * 0.03, 0.14 + Math.random() * 0.04, 0.82 - i * 0.025); m.rotation.y = (Math.random() - 0.5) * 0.4;
    pile.add(m); layers.push(m);
  }
  // the edge she clutches at her chin
  const hem = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 14).rotateX(Math.PI / 2), std('#ffffff', { map: fabrics[0] }), -0.2, -0.02, 0); pile.add(hem);
  // pillows
  for (const z of [-0.2, 0.2]) { const pl = mesh(new THREE.SphereGeometry(1, 16, 10), std('#f2ede4'), 0.12, -0.1, z); pl.scale.set(0.18, 0.13, 0.26); root.add(pl); }
  // her face, peeking out, mouth wide open
  const head = new THREE.Group(); head.position.set(0, 0.04, 0); head.rotation.z = -0.55; root.add(head);
  const skin = std('#c9906a', { roughness: 0.6 });
  const face = mesh(new THREE.SphereGeometry(0.11, 20, 16), skin); face.scale.set(1, 1.1, 0.95); head.add(face);
  const hair = mesh(new THREE.SphereGeometry(0.125, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), std('#2a1b14', { roughness: 0.95 }), 0.015, 0.02, 0); hair.rotation.z = -(Math.PI / 2 - 0.35); head.add(hair);
  const roller = std('#ff6fb1', { roughness: 0.4 });
  for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; const r = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10).rotateX(Math.PI / 2), roller, 0.05 + Math.cos(a) * 0.09, 0.03 + Math.sin(a) * 0.11, (i % 2 ? 1 : -1) * 0.03); head.add(r); }
  const white = std('#ffffff', { roughness: 0.3 }), black = std('#111111');
  // she faces up/out of the bed toward -x; her features sit on the -x side of the head
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.027, 10, 8), white, -0.088, 0.035, s * 0.04));
    head.add(mesh(new THREE.SphereGeometry(0.01, 6, 5), black, -0.112, 0.035, s * 0.04));
    const brow = mesh(new THREE.BoxGeometry(0.01, 0.012, 0.045), std('#2a1b14'), -0.098, 0.075, s * 0.042); brow.rotation.x = -s * 0.5; head.add(brow); // raised in panic
  }
  const mouth = mesh(new THREE.SphereGeometry(1, 14, 10), std('#4a0b10'), -0.096, -0.045, 0); mouth.scale.set(0.02, 0.04, 0.03); head.add(mouth);
  head.add(mesh(new THREE.ConeGeometry(0.015, 0.03, 6).rotateZ(Math.PI / 2), skin, -0.11, 0.005, 0));
  // her nightgown, only seen when she sits up
  const torso = mesh(new THREE.CapsuleGeometry(0.14, 0.3, 6, 14), std('#ffffff', { map: fabrics[0] }), 0, 0, 0); torso.visible = false; root.add(torso);
  // hands gripping the hem
  const hands: THREE.Mesh[] = [];
  for (const s of [-1, 1]) { const h = mesh(new THREE.SphereGeometry(0.04, 10, 8), skin, -0.2, 0.06, s * 0.14); h.scale.set(1, 0.7, 1.2); root.add(h); hands.push(h); }
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, pile, layers, head, mouth, hands, torso, fabrics };
}

/** Out of bed: a nightgown, slippers, rollers, and a blanket wrapped round her shoulders. Faces +z. */
/** Mom up and about, for trips out of the flat. */
export function buildMom() { return buildWalker(buildLady().fabrics); }
function buildWalker(fabrics: THREE.Texture[]) {
  const root = new THREE.Group();
  const skin = std('#c9906a', { roughness: 0.6 }), white = std('#ffffff', { roughness: 0.3 }), black = std('#111111');
  const feet: THREE.Mesh[] = [];
  for (const s of [-1, 1]) { const f = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24), std('#ff8fc0', { roughness: 0.95 }), s * 0.09, 0.035, 0.04); root.add(f); feet.push(f); root.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), std('#ffffff', { roughness: 1 }), s * 0.09, 0.08, 0.13)); } // fluffy slippers
  const body = new THREE.Group(); root.add(body);
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.05, 18), std('#ffffff', { map: fabrics[0] }), 0, 0.6, 0)); // nightgown
  const shawl = mesh(new THREE.SphereGeometry(1, 18, 12), std('#ffffff', { map: fabrics[1] }), 0, 1.22, -0.01); shawl.scale.set(0.3, 0.3, 0.25); body.add(shawl); // blanket round her shoulders
  const tail = mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.9, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8), std('#ffffff', { map: fabrics[1], side: THREE.DoubleSide }), 0, 0.7, -0.04); body.add(tail); // dragging down her back
  const head = new THREE.Group(); head.position.y = 1.55; body.add(head);
  const face = mesh(new THREE.SphereGeometry(0.11, 20, 16), skin); face.scale.set(1, 1.1, 0.95); head.add(face);
  const hair = mesh(new THREE.SphereGeometry(0.125, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), std('#2a1b14', { roughness: 0.95 }), 0, 0.02, -0.015); hair.rotation.x = -0.35; head.add(hair);
  const roller = std('#ff6fb1', { roughness: 0.4 });
  for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; head.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10).rotateZ(Math.PI / 2), roller, 0, 0.06 + Math.cos(a) * 0.07, -0.02 + Math.sin(a) * 0.1)); }
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.027, 10, 8), white, s * 0.04, 0.035, 0.088));
    head.add(mesh(new THREE.SphereGeometry(0.01, 6, 5), black, s * 0.04, 0.035, 0.112));
    const brow = mesh(new THREE.BoxGeometry(0.045, 0.012, 0.01), std('#2a1b14'), s * 0.042, 0.075, 0.098); brow.rotation.z = -s * 0.5; head.add(brow);
  }
  const mouth = mesh(new THREE.SphereGeometry(1, 14, 10), std('#4a0b10'), 0, -0.045, 0.096); mouth.scale.set(0.03, 0.02, 0.02); head.add(mouth);
  head.add(mesh(new THREE.ConeGeometry(0.015, 0.03, 6).rotateX(Math.PI / 2), skin, 0, 0.005, 0.11));
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) { // clutching the blanket at her chest
    const sh = new THREE.Group(); sh.position.set(s * 0.24, 1.3, 0.02); body.add(sh);
    sh.add(mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.4, 10), std('#ffffff', { map: fabrics[1] }), 0, -0.2, 0));
    sh.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), skin, 0, -0.42, 0));
    sh.rotation.set(-1.1, 0, -s * 0.9); arms.push(sh);
  }
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  return { root, body, head, mouth, arms, feet };
}

type Mode = 'bed' | 'sitUp' | 'walk' | 'pause' | 'toBed' | 'lieDown';
/** Things she gets up to do around the flat. p: where she stands (or sits), face: which way she looks there. */
type ChoreKind = 'laundry' | 'fold' | 'dishes' | 'couch' | 'stroll';
interface Chore { kind: ChoreKind; p: THREE.Vector3; face: number; dur: number; start?: string; end?: string; seat?: THREE.Vector3 }
const CHORE_LINES: Record<Exclude<ChoreKind, 'stroll'>, [string[], string[]]> = {
  laundry: [['Laundry time. Whose socks are these?', 'Another load. This family wears ten shirts a day.', 'Whites first. Then the colours. Then a coffee.'], ['There. It will smell like flowers.', 'Done. Now someone hang it, please.']],
  fold: [['So much laundry. Fold, fold, fold.', 'Omar, these are your gym shirts. All twelve of them.'], ['Folded. Nobody will notice, of course.', 'There. A tidy pile. For five minutes.']],
  dishes: [['Who left all these dishes? Every day the same.', 'A clean kitchen is a happy kitchen.'], ['Finished. The kitchen is closed.', 'Done. Don\'t touch anything.']],
  couch: [['Five minutes on the sofa. Just five.', 'Ahh. My knees thank me.'], ['Okay. Enough rest. Back to work.', 'Up we go.']],
};
const WALK_LINES = [
  'WHERE IS MY ORDER?! I ORDERED TWENTY MINUTES AGO!',
  'WHO TOOK MY SLIPPERS?! ...OH. I\'M WEARING THEM.',
  'IT\'S FREEZING IN THIS HOUSE! FREEZING!',
  'AAAAAAAAAH! A SPIDER! ...NO. IT\'S A RAISIN.',
  'I CAN\'T SLEEP WITH ALL THIS SCREAMING! WHO IS SCREAMING?!',
];
const REPLIES = [
  'DON\'T YOU YELL AT ME! I\'M FREEZING! FREEZING!',
  'YOU SHUT UP! YOU AND YOUR LIGHTS! GET OUT OF MY ROOM!',
  'AAAAAAAAAH! HE\'S YELLING AT ME! SOMEBODY HELP!',
  'I WILL SCREAM AS MUCH AS I WANT! AAAAAAAAH!',
];
const STAND = new THREE.Vector3(28.95, 0, 0.45); // beside the bed
const WASHER = new THREE.Vector3(24.25, 0.6, 0.85), SINK = new THREE.Vector3(15.98, 0.95, 7.15);
const POKED = ['Yes, habibi? I\'m resting.', 'What is it? I already screamed once today.', 'Stop poking me. I\'m not a microwave.', 'If you are hungry, there is food in the kitchen.', 'Leave me five minutes of peace, please.'];
const CHORE_NAME: Record<ChoreKind, string> = { laundry: 'doing the laundry', fold: 'folding clothes', dishes: 'washing the dishes', couch: 'resting on the sofa', stroll: '' };
/** "AAAAH! GET OUUUT!" -> "Ah! Get out!": the same words in a normal voice. */
const calmly = (s: string) => { const t = s.replace(/A{3,}H+/g, 'Ah').replace(/([A-Z])\1{2,}/g, '$1').replace(/!{2,}|\?!+/g, m => m[0]).toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1).replace(/([.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase()); };

export class Lady {
  private m = buildLady(); private w = buildWalker(this.m.fabrics);
  private nav: Nav; private mv = new Mover(STAND); private mode: Mode = 'bed';
  private screamT = 0; private nextT = 8; private inRoom = false; private now = 0;
  private sit = 0; private sitTarget = 0; private upT = 40; private goals: Chore[] = []; private pauseT = 0; private holdT = 0; private takeT = 0;
  private chore: Chore | null = null; private choreT = 0; private chores: Chore[];
  /** She screams once (the first time something sets her off); after that she just talks. */
  private screamed = false; private enteredOnce = false; private staredOnce = false;
  private dead = false;
  private bags: THREE.Mesh[] = []; private nearCd = 0; private focus = false; private stand: THREE.Vector3;

  constructor(private scene: THREE.Scene, private g: Game, private P: Player, private A: Audio, colliders: AABB[]) {
    scene.add(this.m.root, this.w.root); this.w.root.visible = false;
    this.nav = new Nav(colliders); this.stand = this.nav.nearFree(STAND.x, STAND.z);
    const at = (x: number, z: number) => this.nav.nearFree(x, z);
    this.chores = [
      { kind: 'laundry', p: at(23.6, 0.85), face: Math.PI / 2, dur: 16 },          // the washing machine in the second bathroom
      { kind: 'fold', p: at(23.35, 2.45), face: -Math.PI / 2, dur: 14 },           // the laundry basket
      { kind: 'dishes', p: at(15.3, 7.15), face: Math.PI / 2, dur: 16 },           // the kitchen sink
      { kind: 'couch', p: at(27.95, 3.05), face: 0, dur: 30, seat: new THREE.Vector3(27.95, 0, 2.25) }, // the TV lounge sofa
      { kind: 'couch', p: at(1.72, 7.8), face: Math.PI, dur: 30, seat: new THREE.Vector3(1.72, 0, 8.62) }, // the reception sofa
    ];
  }

  reset() {
    this.screamT = 0; this.nextT = 8; this.inRoom = false; this.mode = 'bed'; this.sit = this.sitTarget = 0; this.upT = 40; this.holdT = 0; this.takeT = 0;
    this.chore = null; this.screamed = this.enteredOnce = this.staredOnce = false; this.sitPose(false);
    this.dead = !!this.g.s.flags['dead-lady'];
    this.w.root.visible = false; this.w.root.rotation.x = 0; this.m.head.rotation.x = 0; this.setBedFigure(!this.dead);
    for (const b of this.bags) this.scene.remove(b); this.bags = [];
  }

  // ------------------------------------------------------------------------------------------- for the riders
  get alive() { return !this.dead; }
  targets(): Target[] {
    return [{
      id: 'lady', radius: 0.5, alive: () => !this.dead,
      center: () => this.out ? this.mv.pos.clone().setY(1.3) : HEAD.clone().add(new THREE.Vector3(-0.42 * this.sit, 0.4 * this.sit, 0)),
      hit: hard => {
        if (!hard) { this.holdT = 2; this.shout('AAAAAAAH! YOU HIT ME! SOMEBODY CALL THE POLICE!', 1.6, false, true); return; }
        this.shout('AAAAAAAAAAAAAH...!', 1.2, true, true);
        this.dead = true; this.g.s.flags['dead-lady'] = true;
        if (this.out) this.g.combat?.kill(this.w.root, 1.55);
        else { this.g.combat?.kill(this.m.head, 0, false); setTimeout(() => { this.m.hands.forEach(h => (h.visible = false)); this.m.torso.visible = false; }, 3400); }
        this.g.autosave();
      },
    }];
  }
  get out() { return this.mode !== 'bed' && this.mode !== 'sitUp' && this.mode !== 'lieDown'; }
  /** Where a rider should walk to hand her the bag. */
  deliverySpot() { return this.out ? this.mv.pos.clone() : this.stand.clone(); }
  /** A rider is close: wait for him. */
  hold() { this.holdT = Math.max(this.holdT, 0.6); }
  /** What she's up to right now (the chat AI is told). */
  doingText() {
    if (!this.out) return 'lying in bed with your hair in rollers, wrapped in a blanket';
    const c = this.mode === 'pause' ? this.chore : null;
    return c && CHORE_NAME[c.kind] ? CHORE_NAME[c.kind] : 'walking around the flat';
  }
  /** The rider hands over the order. */
  receive(rider: string, bag: string) {
    this.holdT = 3.5; if (!this.out) { this.sitTarget = 1; this.takeT = 3.5; }
    this.mutter(rider === 'talabat' ? 'Finally! Thank you. It\'s a bit cold, but thank you.' : 'My molten Nutella keto! Thank you, habibi.');
    const n = this.bags.length; if (n >= 12) return;
    const b = mesh(new THREE.BoxGeometry(0.3, 0.26, 0.24), std(bag, { roughness: 0.5 }));
    b.position.set(28.25 + Math.floor(n / 3) % 2 * 0.34, 0.13 + (n % 3) * 0.26, -1.95 + Math.floor(n / 6) * 0.3); b.rotation.y = (Math.random() - 0.5) * 0.4;
    this.scene.add(b); this.bags.push(b); // the orders pile up at the foot of the bed
  }

  /** Lying quietly in bed (the den may invite her to the TV). */
  get calm() { return this.mode === 'bed' && !this.dead && this.takeT <= 0 && this.sit < 0.1 && this.holdT <= 0; }
  bedSide() { return this.stand.clone(); }
  /** The sofa seat she is sitting on right now, if any (the den keeps it free). */
  get couchSeat() { return this.seated ? this.chore?.seat ?? null : null; }

  // ------------------------------------------------------------------------------------------- poking
  bedPrompt() { return this.dead || this.out ? 'Examine · the empty bed' : 'Poke · the lady under the blankets'; }
  /** E on the bed. */
  poke() {
    if (this.dead) { this.g.ui.say('Nine blankets, a dent in the pillow, and a pile of delivery bags. Nobody screaming. The quiet is the worst part.'); return; }
    if (this.out) { this.g.ui.say('The bed is empty, still warm under nine blankets. She\'s busy somewhere in the flat.'); return; }
    if (this.screamed) { this.sitTarget = 1; this.takeT = 2.5; this.mutter(this.pick(POKED)); return; }
    this.scream(true);
  }
  private pick<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }
  prompt(): string | null {
    this.focus = false;
    if (!this.out || this.g.paused || this.dead) return null;
    const cam = this.P.camera, ray = new THREE.Ray(); cam.getWorldPosition(ray.origin); cam.getWorldDirection(ray.direction);
    const c = this.mv.pos.clone().setY(1.1), d = c.distanceTo(ray.origin);
    if (d < 2.6 && ray.distanceToPoint(c) < 0.5 && c.clone().sub(ray.origin).dot(ray.direction) > 0 && this.nav.clear(ray.origin.x, ray.origin.z, c.x, c.z)) { this.focus = true; return this.chore && this.mode === 'pause' && this.chore.kind !== 'stroll' ? `Poke · Mom (${CHORE_NAME[this.chore.kind]})` : 'Poke · Mom'; }
    return null;
  }
  interact() {
    if (!this.focus) return false; this.holdT = 2.5;
    if (!this.couchSeat) this.mv.face(this.P.pos, 1);
    if (this.screamed) this.mutter(this.pick(POKED)); else this.scream(true);
    return true;
  }

  // ------------------------------------------------------------------------------------------- screaming
  private where() { return this.out ? this.mv.pos.clone().setY(1.5) : HEAD.clone(); }
  voicePos() { return this.where(); }
  /** The angry man is shouting at her: she screams right back (and sits up to do it if she's in bed). */
  replyToMan() {
    if (this.dead) return;
    if (!this.out) { this.sitTarget = 1; this.takeT = 3; }
    this.shout(REPLIES[Math.floor(Math.random() * REPLIES.length)], 1.5, true);
  }
  /** A scream: the first one is a real scream; after that (unless she is hurt) she says it in her normal voice. */
  private shout(line: string, dur: number, reply = false, hurt = false) {
    if (this.screamed && !hurt) { this.mutter(calmly(line)); return; }
    this.screamed = true;
    if (!reply) setTimeout(() => this.g.people?.ladyScreamed(), 900);
    this.screamT = dur + 1.4; this.nextT = 14 + Math.random() * 16;
    this.A.ladyScream(this.where(), dur);
    setTimeout(() => speak(line.replace(/A{4,}H/g, 'Aaah').toLowerCase(), { who: 'Mom', lang: 'en', pitch: 1.9, rate: 1.3, volume: 1 }), dur * 700);
    const near = this.where().distanceTo(this.P.pos) < 5;
    this.g.ui.say(`${near ? 'The screaming lady' : 'A woman screaming somewhere in the flat'}: "${line}"`);
    if (near) { let n = 0; const iv = setInterval(() => { this.P.yaw += (Math.random() - 0.5) * 0.015; if (++n > 10) clearInterval(iv); }, 40); }
  }
  /** Talking, not screaming: for things she does on her own. */
  private mutter(line: string) {
    speak(line.toLowerCase(), { who: 'Mom', lang: 'en', pitch: 1.5, rate: 1.1, volume: 0.6 });
    if (this.where().distanceTo(this.P.pos) < 6) this.g.ui.say(`Mom: "${line}"`);
  }
  private scream(close = false) {
    const i = close ? (Math.random() < 0.5 ? 3 : Math.floor(Math.random() * LINES.length)) : Math.floor(Math.random() * LINES.length);
    this.shout(LINES[i][0], 1.8 + Math.random() * 1.2);
  }
  private isIn() { const p = this.P.pos; return p.x > ROOM.x0 && p.x < ROOM.x1 && p.z > ROOM.z0 && p.z < ROOM.z1; }

  // ------------------------------------------------------------------------------------------- getting up and back to bed
  private setBedFigure(v: boolean) { this.m.head.visible = v; this.m.hands.forEach(h => (h.visible = v)); if (!v) this.m.torso.visible = false; }
  private pickGoals() {
    // one or two chores, with a little wander around the flat somewhere in between
    const pool = this.chores.filter(c => c.kind !== 'couch' || !this.g.den?.seatBusy(c.seat!));
    const list: Chore[] = []; const n = Math.random() < 0.55 ? 2 : 1;
    for (let i = 0; i < n && pool.length; i++) list.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const rooms = ROOMS.filter(r => ['lounge', 'hall', 'corridor', 'reception'].includes(r.id));
    const r = rooms[Math.floor(Math.random() * rooms.length)];
    const stroll: Chore = { kind: 'stroll', p: this.nav.randomSpot((x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), face: NaN, dur: 2.5 + Math.random() * 2 };
    list.splice(Math.floor(Math.random() * (list.length + 1)), 0, stroll);
    this.goals = list;
  }
  private seated = false;
  private sitPose(on: boolean) { this.seated = on; const w = this.w; w.body.position.y = on ? -0.48 : 0; w.feet.forEach(f => (f.visible = !on)); }
  private beginChore(c: Chore) {
    this.chore = c; this.mode = 'pause'; this.pauseT = c.dur * (0.85 + Math.random() * 0.3); this.choreT = 0;
    if (!isNaN(c.face)) this.mv.yaw = c.face;
    if (c.kind === 'stroll') return;
    if (c.kind === 'couch') { if (this.g.den?.seatBusy(c.seat!)) { this.pauseT = 0.5; return; } this.mv.pos.copy(c.seat!); this.sitPose(true); }
    if (c.kind === 'laundry') this.A.hum(WASHER.clone(), this.pauseT, 90, 1.5, 0.14, 'lowpass'); // the drum spinning
    if (Math.random() < 0.85) this.mutter(this.pick(CHORE_LINES[c.kind][0]));
  }
  private endChore() {
    const c = this.chore; this.chore = null; if (!c) return;
    if (this.seated) { this.sitPose(false); this.mv.pos.copy(c.p); }
    if (c.kind === 'laundry') { this.A.tone(WASHER.clone(), 1500, 0.25, 0.07); setTimeout(() => this.A.tone(WASHER.clone(), 1500, 0.25, 0.07), 400); }
    if (c.kind !== 'stroll' && Math.random() < 0.6) this.mutter(this.pick(CHORE_LINES[c.kind][1]));
  }

  /** On the TV sofa with the family (the den runs her there): her bed is empty meanwhile. */
  away = false;
  setAway(on: boolean) { this.away = on; this.setBedFigure(!on && !this.dead); }
  update(dt: number) {
    const s = this.g.s; if (!s || this.g.paused || s.ended || this.dead || this.away) return;
    this.now += dt; this.screamT -= dt; this.nextT -= dt; this.holdT -= dt; this.nearCd -= dt; this.takeT -= dt;
    const inRoom = this.isIn();
    // walking in on her: she screams the first time only
    if (inRoom && !this.inRoom && !this.enteredOnce && this.screamT <= 0 && !this.out) { this.enteredOnce = true; this.scream(true); }
    this.inRoom = inRoom;
    if (this.out && !this.staredOnce && this.screamT <= 0 && this.mv.pos.distanceTo(this.P.pos) < 1.6) { this.staredOnce = true; this.mutter('Yes? Can I help you? You\'re standing very close.'); }
    let moving = false;
    switch (this.mode) {
      case 'bed':
        if (this.takeT <= 0) this.sitTarget = 0;
        this.upT -= dt;
        if (this.upT <= 0 && this.takeT <= 0 && this.holdT <= 0) { this.mode = 'sitUp'; this.sitTarget = 1; this.mutter(this.pick(['Okay. Up. This house won\'t clean itself.', 'Let me get a few things done.', 'Ugh. I can\'t sleep. Let me do something useful.'])); }
        break;
      case 'sitUp':
        if (this.sit > 0.95) {
          this.mode = 'walk'; this.setBedFigure(false); this.pickGoals();
          this.mv.pos.copy(this.stand); this.mv.yaw = Math.PI; this.w.root.visible = true; this.A.thud(this.stand.clone().setY(0.2), 0.4, 70);
        }
        break;
      case 'walk':
        if (this.holdT > 0) break;
        if (this.mv.walk(this.nav, this.goals[0].p, dt, 0.75, 0.3)) this.beginChore(this.goals.shift()!);
        else moving = true;
        break;
      case 'pause': // doing the chore
        this.pauseT -= dt; this.choreT += dt;
        if (this.chore?.kind === 'dishes' && Math.random() < dt * 0.9) this.A.click(SINK.clone(), 2000 + Math.random() * 1800, 0.22); // plates clinking
        if (this.pauseT <= 0 && this.holdT <= 0) { this.endChore(); this.mode = this.goals.length ? 'walk' : 'toBed'; }
        break;
      case 'toBed':
        if (this.holdT > 0) break;
        if (this.mv.walk(this.nav, this.stand, dt, 0.75, 0.15)) {
          this.mode = 'lieDown'; this.w.root.visible = false; this.setBedFigure(true); this.sit = 1; this.sitTarget = 0;
          this.mutter('Ahh. My warm, beautiful bed.');
        } else moving = true;
        break;
      case 'lieDown':
        if (this.sit < 0.03) { this.mode = 'bed'; this.upT = 45 + Math.random() * 30; }
        break;
    }
    const m = this.m, t = this.now, yell = this.screamT > 1.4;
    // in bed: sitting up / lying down
    this.sit += (this.sitTarget - this.sit) * Math.min(1, dt * 2.2);
    const k = this.sit;
    if (m.head.visible) {
      m.head.position.set((yell ? -0.03 : 0) - 0.42 * k, 0.04 + 0.4 * k, 0);
      m.head.rotation.z = -0.55 * (1 - k);
      m.torso.visible = k > 0.05; m.torso.position.set(-0.42 * k + 0.05, 0.04 + 0.4 * k - 0.32, 0); m.torso.scale.set(1, Math.max(0.05, k), 1);
      m.hands.forEach((h, i) => { h.position.set(-0.2 - 0.4 * k, 0.06 + 0.12 * k + (yell ? Math.abs(Math.sin(t * 30 + i)) * 0.03 : 0), (i ? 1 : -1) * (0.14 + 0.06 * k)); });
    }
    m.layers.forEach((l, i) => { l.position.y = -0.2 + i * 0.035 + (yell && !this.out ? Math.sin(t * 38 + i) * 0.012 : Math.sin(t * 2 + i) * 0.003); });
    m.pile.rotation.x = yell && !this.out ? Math.sin(t * 25) * 0.015 : 0;
    m.head.rotation.y = yell ? Math.sin(t * 30) * 0.12 : Math.sin(t * 0.6) * 0.25;
    m.mouth.scale.y = yell ? 0.045 + Math.abs(Math.sin(t * 22)) * 0.012 : 0.012;
    // out of bed: walking about, doing chores, resting on the sofa
    if (this.w.root.visible) {
      const w = this.w, c = this.mode === 'pause' ? this.chore : null;
      const working = !!c && (c.kind === 'laundry' || c.kind === 'dishes' || c.kind === 'fold');
      w.root.position.set(this.mv.pos.x, this.seated ? 0.05 : moving ? Math.abs(Math.sin(t * 6)) * 0.02 : 0, this.mv.pos.z); w.root.rotation.y = this.mv.yaw;
      w.feet.forEach((f, i) => { f.position.z = 0.04 + (moving ? Math.sin(t * 6 + i * Math.PI) * 0.08 : 0); });
      w.body.rotation.z = yell ? Math.sin(t * 30) * 0.03 : Math.sin(t * 18) * 0.006;
      w.body.rotation.x = working ? 0.18 : 0;
      w.head.rotation.x = yell ? -0.3 : working ? 0.35 : 0.05;
      w.head.rotation.y = yell ? Math.sin(t * 12) * 0.25 : this.seated ? Math.sin(t * 0.4) * 0.15 : working ? Math.sin(t * 1.1) * 0.12 : Math.sin(t * 0.8) * 0.3;
      w.mouth.scale.set(0.03, yell ? 0.04 + Math.abs(Math.sin(t * 22)) * 0.012 : 0.01, 0.02);
      w.arms.forEach((a, i) => {
        const sd = i ? 1 : -1;
        if (yell) a.rotation.set(-2.6 + Math.sin(t * 14 + i) * 0.3, 0, -sd * 0.3);
        else if (working) a.rotation.set(-1.25 + Math.sin(t * (c!.kind === 'fold' ? 3 : 5) + i * 1.7) * 0.25, 0, -sd * 0.25); // scrubbing, loading, folding
        else if (this.seated) a.rotation.set(-0.55, 0, 0);
        else a.rotation.set(-1.1, 0, -sd * 0.9);
      });
    }
  }
}
