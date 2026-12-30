import * as THREE from 'three';
import { Post } from './world/post';
import { buildMaterials } from './world/materials';
import { Kit } from './world/kit';
import { buildShell, buildExterior } from './world/world';
import { furnish } from './world/furnish';
import { Lighting } from './world/lighting';
import { placeModels } from './world/models';
import { Audio } from './engine/audio';
import { Player } from './game/player';
import { Game } from './game/game';
import { Friends } from './game/friends';
import { People } from './game/people';
import { Lady } from './game/lady';
import { Girl } from './game/girl';
import { Omar } from './game/omar';
import { Den } from './game/den';
import { HomeSky, weather } from './game/sky';
import { Touch } from './game/touch';
import { Combat } from './game/hit';
import { Life } from './game/life';
import { Squishies } from './game/squishy';
import { Outing } from './game/outing';
import { Phone } from './game/phone';
import { Talk } from './game/talk';
import { Body } from './game/body';
import { AI } from './game/ai';
import type { Settings } from './game/ui';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const loading = document.createElement('div'); loading.className = 'loading'; loading.innerHTML = '<div class="ar">إيجار قديم</div><div>Building the flat…</div>';
document.body.append(loading);

setTimeout(boot, 30);

function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.85; // true-to-life colours (post.ts)
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070c');
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120); scene.add(camera);

  const M = buildMaterials();
  const kit = new Kit(scene, M.shadow);
  const doors = buildShell(kit, M);
  const F = furnish(kit, M);
  kit.finalize();
  const homeSky = new HomeSky(scene, buildExterior(scene)); // the window views follow Cairo's live time and weather
  const L = new Lighting(scene, renderer, F.fixtures, camera);
  placeModels(scene, F.models).then(() => L.bakeShadows());
  const A = new Audio();
  const P = new Player(camera, kit.colliders);
  const G = new Game(F, doors, L, A, P, kit.colliders, camera);
  G.squish = new Squishies(scene, G, P, A); // before anyone builds a walking map: the sofra is solid
  G.squish.onBurst = it => { if (it.holder === 'girl') G.girl?.toothpasteFace(); };
  G.friends = new Friends(scene, G, P, A, kit.colliders);
  G.people = new People(scene, G, P, A, L, doors, kit.colliders);
  G.lady = new Lady(scene, G, P, A, kit.colliders);
  G.girl = new Girl(scene, G, P, A, kit.colliders);
  G.omar = new Omar(scene, G, P, A);
G.den = new Den(scene, G, P, A, kit.colliders);
  G.combat = new Combat(scene, G, P, A);
  G.life = new Life(scene, G, P, A, L);
  G.outing = new Outing(scene, G, P, A, renderer);
  G.phone = new Phone(G, P, A, canvas); // I: your own phone, anywhere
  G.talk = new Talk(G, P, A); // Enter: say something to whoever you're looking at (the chat AI answers)
  G.body = new Body(scene, G, P); // energy, calories, weight and your shape

  const post = new Post(renderer, scene, camera); // camera-like finish: bloom, anti-aliasing, grade (world/post.ts)
  const hi = { on: true }; // High quality: full resolution, bloom, anti-aliasing
  let liteNow = false; // bloom and anti-aliasing paused while the AI is writing

  const ui = G.ui;
  const applySettings = (s: Settings) => {
    A.setVolumes(s.master, s.music); P.sensitivity = s.sensitivity; P.headBob = s.headBob;
    renderer.toneMappingExposure = 0.85 * s.brightness; scene.environmentIntensity = 0.05 * s.brightness;
    hi.on = s.quality === 'high'; liteNow = false; post.setQuality(hi.on);
    renderer.setPixelRatio(s.quality === 'high' ? Math.min(devicePixelRatio, 1.5) : 0.8);
    post.setSize(innerWidth, innerHeight);
  };
  applySettings(ui.settings); ui.onSettings = applySettings;

  const touch = new Touch(P, G, ui, canvas);
  ui.onLock = () => { P.enabled = true; if (!touch.active) canvas.requestPointerLock()?.catch?.(() => {}); };
  ui.onUnlock = () => { P.enabled = false; if (document.pointerLockElement) document.exitPointerLock(); };
  ui.onTitle = () => { G.paused = true; };
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && ui.inGame && !ui.open && !touch.active && !G.modal() && !G.phone?.open) { P.enabled = false; ui.pause(); }
  });
  // hitting: hold the left mouse button (or Q) to wind up, release to swing
  addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement && ui.inGame && !ui.open && !G.modal()) G.combat?.press(); });
  addEventListener('mouseup', e => { if (e.button === 0) G.combat?.release(); });
  addEventListener('keydown', e => { if (e.code === 'KeyQ' && !e.repeat && ui.inGame && !ui.open && !G.modal() && !G.phone?.open) G.combat?.press(); });
  addEventListener('keyup', e => { if (e.code === 'KeyQ') G.combat?.release(); });
  canvas.addEventListener('click', () => { if (G.phone?.open && !touch.active) { G.phone.hide(); return; } if (ui.inGame && !ui.open && !touch.active && !G.modal()) ui.onLock(); });
  addEventListener('pointerdown', () => {
    if (!A.started) A.start(F.clock.pos, F.fridge.pos.clone().setY(1), Object.fromEntries(Object.entries(F.taps).map(([k, v]) => [k, v.pos])), F.tv.pos, F.radio.pos);
  }, { capture: true });
  addEventListener('keydown', e => {
    if (G.modal() || G.phone?.open) return; // the phone, the squishy screen / drive-thru menu have their own keys
    if (e.code === 'Tab') { e.preventDefault(); if (ui.inGame) { if (ui.open) ui.close(); else ui.inventory(); } return; }
    if (!ui.inGame) return;
    if (e.code === 'KeyJ') { if (ui.open) ui.close(); else ui.board(); }
    else if (e.code === 'Escape' && ui.open) ui.close();
    else if (ui.open) return;
    else if (e.code === 'KeyE') G.interact();
    else if (e.code === 'KeyF') G.toggleFlashlight();
    else if (e.code === 'KeyG') { if (G.outing?.active) G.outing.homeAsk(); else G.friends?.drop(); }
    else if (e.code === 'KeyR') G.life?.eat();
    else if (e.code === 'KeyH') ui.hintPanel();
  });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); });

  // teach running once the player has walked a bit
  let taughtRun = false;
  const clock = new THREE.Clock();
  let slowFor = 0, frameAvg = 16, frameN = 0;
  const loop = () => {
    const dt = Math.min(0.05, clock.getDelta());
    if (!G.paused) P.update(dt); else P.update(0);
    G.update(dt); G.phone?.update(dt); G.talk?.update(dt); G.body?.update(dt); homeSky.update(dt, !G.outing?.active);
    L.outdoor = G.outing?.active ? G.outing.skyLight(renderer) : null;
    L.update(dt, P.pos);
    A.listener(camera); A.update(P.pos, F.windows);
    if (!taughtRun && P.distance > 12) { taughtRun = true; ui.teach('run'); }
    touch.update();
    // while the chat AI writes an answer someone is waiting for, draw fewer frames so the graphics chip has time to think
    // (in a conversation you're standing still anyway); background chatter only halves it
    frameN++;
    // while the AI writes, the graphics chip is shared: fewer frames, and no bloom or edge smoothing until it's done
    const lite = hi.on && AI.busy; if (lite !== liteNow) { liteNow = lite; post.setQuality(hi.on && !lite); }
    const every = AI.busyTalk ? (G.talk?.open ? 6 : 4) : AI.busy ? 2 : 1;
    if (frameN % every === 0) post.render(dt * every);
    G.phone?.afterRender(); // the camera app's viewfinder copies the frame right after it's drawn
    // adaptive quality: drop to Low if the laptop can't hold ~45 fps
    frameAvg = frameAvg * 0.95 + dt * 1000 * 0.05;
    if (hi.on && !AI.busy && ui.inGame && !G.paused) { slowFor = frameAvg > 22 ? slowFor + dt : 0; if (slowFor > 4) { ui.settings.quality = 'low'; applySettings(ui.settings); ui.toast('Graphics set to Low to keep things smooth (change it in Settings).'); } }
    requestAnimationFrame(loop);
  };
  // title backdrop: slow look across the reception
  P.pos.set(11.5, 0, 8.6); P.yaw = 0.9; P.pitch = -0.05;
  loading.remove();
  ui.title();
  loop();

  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__tlt = { G, P, L, scene, renderer, touch, AI, post, weather, teleport: (x: number, z: number, yaw = 0, pitch = 0) => { P.pos.set(x, 0, z); P.yaw = yaw; P.pitch = pitch; } };
}
