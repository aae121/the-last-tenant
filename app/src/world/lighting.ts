// Night lighting: moonlight + sodium street light through windows (static baked shadows),
// a small pool of point lights assigned to the nearest switched-on fixtures, and a flashlight.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Fixture } from './furnish';
import { flashlightCookie } from './textures';

export class Lighting {
  pool: THREE.PointLight[] = [];
  flashlight: THREE.SpotLight;
  fridgeLight: THREE.PointLight;
  tvLight: THREE.PointLight;
  moon: THREE.DirectionalLight;
  power = true;
  tvOn = false;
  /** Lights near this point stutter (the old woman is close). */
  flickerAt: THREE.Vector3 | null = null;
  private flick = new Map<string, number>();
  private t = 0;
  private roomEnv: THREE.Texture;
  /** Outdoors (the city, the street, the club): the sky lights and reflects in everything instead of the room. */
  outdoor: { tex: THREE.Texture; strength: number; day: number } | null = null;

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, public fixtures: Fixture[], camera: THREE.Camera) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = this.roomEnv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.16;

    this.moon = new THREE.DirectionalLight('#9fb6ff', 2.2);
    this.moon.position.set(15 + 14, 18, 3 + 20);
    this.moon.target.position.set(15, 0, 3);
    this.moon.castShadow = true;
    const sc = this.moon.shadow.camera as THREE.OrthographicCamera;
    sc.left = -20; sc.right = 20; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 70;
    this.moon.shadow.mapSize.set(2048, 2048); this.moon.shadow.bias = -0.0004; this.moon.shadow.normalBias = 0.03; this.moon.shadow.radius = 3;
    scene.add(this.moon, this.moon.target);

    // Sodium street lamps below the south windows and outside the lounge
    for (const [x, z, tx, tz, col] of [[18.3, 14, 18.3, 8.5, '#ff9a3c'], [22.5, 14, 22.5, 8.0, '#ff9a3c'], [6.5, 14, 6.5, 8.0, '#ffa64a'], [36, 4.4, 28.5, 4.4, '#d8e4ff']] as const) {
      const s = new THREE.SpotLight(col, 260, 30, 0.32, 0.6, 1.6);
      s.position.set(x, -4, z); s.target.position.set(tx, 2.7, tz);
      s.castShadow = true; s.shadow.mapSize.set(512, 512); s.shadow.bias = -0.0008; s.shadow.radius = 4;
      scene.add(s, s.target);
    }

    for (let i = 0; i < 4; i++) {
      const p = new THREE.PointLight('#fff1dc', 0, 9, 2); p.castShadow = false; this.pool.push(p); scene.add(p);
    }
    this.fridgeLight = new THREE.PointLight('#e8f4ff', 0, 3.5, 2); scene.add(this.fridgeLight);
    this.tvLight = new THREE.PointLight('#8fa8ff', 0, 6, 2); this.tvLight.position.set(2.0, 1.5, 4.8); scene.add(this.tvLight);

    this.flashlight = new THREE.SpotLight('#fff6e6', 0, 22, 0.42, 0.45, 1.4);
    this.flashlight.map = flashlightCookie();
    this.flashlight.position.set(0.18, -0.12, 0);
    this.flashlight.target.position.set(0, -0.2, -3);
    camera.add(this.flashlight, this.flashlight.target);
    this.bakeShadows();
  }

  bakeShadows() { this.renderer.shadowMap.needsUpdate = true; }

  fixtureLit(f: Fixture) { return f.on && this.power; }

  update(dt: number, player: THREE.Vector3) {
    this.t += dt;
    const fl = (f: Fixture) => { if (!this.flickerAt || f.pos.distanceTo(this.flickerAt) > 5) return 1; let v = this.flick.get(f.id) ?? 1; if (Math.random() < dt * 9) v = Math.random() < 0.3 ? 0.02 : 0.3 + Math.random() * 0.8; this.flick.set(f.id, v); return v; };
    const mult = new Map(this.fixtures.map(f => [f.id, fl(f)]));
    for (const f of this.fixtures) f.bulb.emissiveIntensity = this.fixtureLit(f) ? 2.2 * mult.get(f.id)! : 0;
    const lit = this.fixtures.filter(f => this.fixtureLit(f)).sort((a, b) => a.pos.distanceToSquared(player) - b.pos.distanceToSquared(player));
    this.pool.forEach((p, i) => {
      const f = lit[i];
      if (f && f.pos.distanceTo(player) < 14) { p.position.copy(f.pos); p.color.setHex(f.color); p.intensity = f.intensity * 0.6 * mult.get(f.id)!; }
      else p.intensity = 0;
    });
    // Room ambience: bright, neutral fill when a nearby ceiling light is on (like the video), dim moonlit fill otherwise.
    const near = lit[0] && lit[0].pos.distanceTo(player) < 5.5;
    const env = this.outdoor?.tex ?? this.roomEnv;
    if (this.scene.environment !== env) { this.scene.environment = env; if (this.outdoor) this.scene.environmentIntensity = this.outdoor.strength; }
    const envTarget = this.outdoor ? this.outdoor.strength : near ? 0.3 : 0.16;
    // the flat's moonlight is tuned for the windows at home; out in the city the sun and sky take over, and the moon is faint
    this.moon.intensity = this.outdoor ? 0.35 * (1 - this.outdoor.day) : 2.2;
    this.scene.environmentIntensity += (envTarget - this.scene.environmentIntensity) * Math.min(1, dt * 4);
    this.tvLight.intensity = this.tvOn && this.power ? 6 + Math.sin(this.t * 13) * 2 + Math.random() * 3 : 0;
  }
}
