// The city's sky follows the real clock and the real weather in Cairo.
// Time: the sun's position is worked out from the current time at Cairo's latitude and longitude, so it is
// midnight in the game when it is midnight in Egypt (clock shown in the Africa/Cairo time zone).
// Weather: Open-Meteo's free public API (no account, no key; the request carries only Cairo's coordinates).
// It refreshes every 15 minutes. Offline, the time still follows Cairo and the weather is simply clear.
import * as THREE from 'three';

const LAT = 30.0444, LON = 31.2357;
const RAD = Math.PI / 180;
export interface Weather { ok: boolean; temp: number; code: number; cloud: number; wind: number; dust: number; at: number }
export type Kind = 'clear' | 'cloudy' | 'overcast' | 'fog' | 'rain' | 'storm' | 'dust';

/** Sun elevation and azimuth (radians, azimuth from north towards east) for Cairo at a given moment. */
export function sunAt(ms: number) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = (gmst * 15 + LON) * RAD - ra, lat = LAT * RAD;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha));
  return { el, az };
}
export function cairoClock(ms = Date.now()) {
  try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).format(ms); }
  catch { return new Date(ms).toISOString().slice(11, 16); }
}
export function kindOf(w: Weather): Kind {
  const c = w.code;
  if (c >= 95) return 'storm';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if (w.dust > 150) return 'dust';
  if (c === 45 || c === 48) return 'fog';
  if (c === 3 || w.cloud > 80) return 'overcast';
  if (c === 2 || w.cloud > 35) return 'cloudy';
  return 'clear';
}
export const KIND_TEXT: Record<Kind, string> = { clear: 'clear', cloudy: 'partly cloudy', overcast: 'overcast', fog: 'hazy', rain: 'rain', storm: 'thunderstorm', dust: 'dusty' };
export const KIND_ICON: Record<Kind, string> = { clear: '☀', cloudy: '⛅', overcast: '☁', fog: '🌫', rain: '🌧', storm: '⛈', dust: '🌪' };

let cache: Weather = { ok: false, temp: 24, code: 0, cloud: 0, wind: 0, dust: 0, at: 0 };
let pending: Promise<Weather> | null = null;
export function weather(): Weather { return cache; }
export function refreshWeather(force = false): Promise<Weather> {
  if (pending) return pending;
  if (!force && cache.at && Date.now() - cache.at < 15 * 60000) return Promise.resolve(cache);
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 6000);
  pending = (async () => {
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&timezone=Africa%2FCairo`, { signal: ctl.signal });
      const j = await r.json() as { current?: { temperature_2m: number; weather_code: number; cloud_cover: number; wind_speed_10m: number } };
      if (!j.current) throw new Error('no data');
      let dust = 0;
      try { const a = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${LAT}&longitude=${LON}&current=dust`, { signal: ctl.signal }); const aj = await a.json() as { current?: { dust: number } }; dust = aj.current?.dust ?? 0; } catch { /* dust is optional */ }
      cache = { ok: true, temp: j.current.temperature_2m, code: j.current.weather_code, cloud: j.current.cloud_cover, wind: j.current.wind_speed_10m, dust, at: Date.now() };
    } catch { cache = { ...cache, at: Date.now() - 13 * 60000 }; } // offline: try again in two minutes
    finally { clearTimeout(to); pending = null; }
    return cache;
  })();
  return pending;
}

/**
 * The sky itself: a dome with a real gradient (deep blue overhead, Cairo's pale haze at the horizon, warm by the
 * sun at golden hour, the city's orange glow at night) and a sun with a soft halo. Its horizon is exactly the fog
 * colour, so distant buildings melt into it the way they do in real air.
 */
const SKY_VS = /* glsl */`
  varying vec3 vDir;
  void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`;
const SKY_FS = /* glsl */`
  uniform vec3 uZenith, uHorizon, uGround, uSunDir, uSunCol, uGlowCol; uniform float uSun, uGlow;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = h > 0.0 ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.45)) : mix(uHorizon, uGround, clamp(-h * 4.0, 0.0, 1.0));
    float s = max(dot(d, uSunDir), 0.0);
    col += uGlowCol * uGlow * (pow(s, 6.0) * 0.35 + pow(s, 48.0) * 0.5) * smoothstep(-0.15, 0.1, h); // the bright air around the sun
    col += uSunCol * uSun * smoothstep(0.9993, 0.9997, s);                                               // the disc
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Sky, sun, moon, stars, fog, rain and lightning for the city. Lives in its own group (hidden outside the city). */
export class Sky {
  readonly grp = new THREE.Group();
  private sun = new THREE.DirectionalLight('#fff4e0', 0); private hemi = new THREE.HemisphereLight('#bcd4ff', '#3a342c', 0.3);
  private moon: THREE.Mesh; private stars: THREE.Points; private rain: THREE.LineSegments;
  private dome: THREE.Mesh; private domeM: THREE.ShaderMaterial;
  private flash = 0; private nextBolt = 8; private sky = new THREE.Color(); private fogC = new THREE.Color();
  // the sky's light on everything outdoors (reflections in car paint and glass, soft fill): rebuilt when the sky changes
  private pmrem: THREE.PMREMGenerator | null = null; private envRT: THREE.WebGLRenderTarget | null = null; private envScene: THREE.Scene | null = null;
  private envKey = ''; private envAt = -99; private indoor = false; private clock = 0;
  day = 0; kind: Kind = 'clear';
  constructor(private scene: THREE.Scene, private onBolt: () => void) {
    this.grp.add(this.sun, this.sun.target, this.hemi);
    this.domeM = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff6e0') }, uGlowCol: { value: new THREE.Color('#fff0d0') }, uSun: { value: 0 }, uGlow: { value: 0 } },
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.domeM);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.grp.add(this.dome);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 14), new THREE.MeshBasicMaterial({ color: '#e9eef8', fog: false }));
    const sp = new Float32Array(1200 * 3); for (let i = 0; i < 1200; i++) { const a = Math.random() * Math.PI * 2, b = (0.08 + Math.random() * 0.42) * Math.PI; sp.set([Math.cos(a) * Math.cos(b) * 105, Math.sin(b) * 105, Math.sin(a) * Math.cos(b) * 105], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.4, fog: false, transparent: true }));
    const rp = new Float32Array(1600 * 6); for (let i = 0; i < 1600; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 22, z = (Math.random() - 0.5) * 60; rp.set([x, y, z, x + 0.05, y - 0.6, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#a9bcd6', transparent: true, opacity: 0.45 }));
    this.grp.add(this.moon, this.stars, this.rain);
    this.grp.visible = false; scene.add(this.grp);
  }
  show(on: boolean) { this.grp.visible = on; if (on) void refreshWeather(); }
  /**
   * The sky as light for everything outdoors (car paint and glass reflect it, walls get its soft fill), or null
   * indoors. Rebuilt only when the sky has visibly changed (a few times an hour), as that costs a frame.
   */
  envFor(renderer: THREE.WebGLRenderer): { tex: THREE.Texture; strength: number; day: number } | null {
    if (!this.grp.visible || this.indoor) return null;
    if (!this.envRT || (this.envKey !== this.builtKey && this.clock - this.envAt > 10)) {
      this.pmrem ??= new THREE.PMREMGenerator(renderer);
      if (!this.envScene) { this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.domeM)); }
      const old = this.envRT;
      this.envRT = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 50);
      old?.dispose();
      this.builtKey = this.envKey; this.envAt = this.clock;
    }
    return { tex: this.envRT.texture, strength: 0.6 + this.day * 1.1, day: this.day };
  }
  private builtKey = '';
  /** focus: the car / player, so the sky, rain and the sun's shadow box travel along. */
  /** opts.indoor: only the colour seen through windows (no sunlight, fog or rain inside); opts.keepFog: keep the stage's own fog distances. */
  update(dt: number, focus: THREE.Vector3, opts: { indoor?: boolean; keepFog?: boolean } = {}) {
    const w = weather(); this.kind = kindOf(w);
    if (Date.now() - w.at > 15 * 60000) void refreshWeather();
    const { el, az } = sunAt(Date.now()), sEl = Math.sin(el);
    const day = THREE.MathUtils.smoothstep(sEl, -0.12, 0.2); this.day = day;
    const golden = Math.max(0, 1 - Math.abs(sEl - 0.04) / 0.16) * (1 - (this.kind === 'overcast' || this.kind === 'rain' || this.kind === 'storm' ? 0.8 : 0));
    const dim = { clear: 0, cloudy: 0.2, overcast: 0.55, fog: 0.35, rain: 0.6, storm: 0.75, dust: 0.45 }[this.kind];
    // sky colours, overhead and at the horizon: night (with the city's sodium glow low down) → golden hour → day
    // (Cairo's day sky is pale and hazy near the ground; greyer with cloud, tan in a dust storm)
    const zen = new THREE.Color('#080a11').lerp(new THREE.Color('#2f6fc9').lerp(new THREE.Color('#8e979f'), dim), day);
    const hor = new THREE.Color('#2e2220').lerp(new THREE.Color('#c9d9e6').lerp(new THREE.Color('#a9b0b6'), dim), day);
    hor.lerp(new THREE.Color('#f0a05e'), golden * 0.7); zen.lerp(new THREE.Color('#56719a'), golden * 0.3);
    if (this.kind === 'dust') { hor.lerp(new THREE.Color(day > 0.3 ? '#c9a873' : '#3a2e20'), 0.65); zen.lerp(new THREE.Color(day > 0.3 ? '#b09366' : '#1e1810'), 0.85); }
    if (this.flash > 0) { this.flash -= dt; const k = Math.max(0, this.flash) * 2; hor.lerp(new THREE.Color('#dfe6ff'), k); zen.lerp(new THREE.Color('#dfe6ff'), k); }
    this.sky.copy(hor);
    (this.scene.background as THREE.Color).copy(this.sky);
    const u = this.domeM.uniforms;
    (u.uZenith.value as THREE.Color).copy(zen); (u.uHorizon.value as THREE.Color).copy(hor); // below the horizon: light bounced off sunlit asphalt, sand and concrete (warm), which the environment light picks up
    (u.uGround.value as THREE.Color).set('#8c7b64').multiplyScalar(0.06 + day * 0.5 * (1 - dim * 0.5)).lerp(hor, 0.25);
    this.dome.visible = !opts.indoor; this.dome.position.copy(focus);
    this.indoor = !!opts.indoor; this.clock += dt;
    this.envKey = `${Math.round(day * 20)}|${Math.round(golden * 10)}|${this.kind}`;
    const near = { clear: 40, cloudy: 38, overcast: 30, fog: 8, rain: 18, storm: 14, dust: 6 }[this.kind], far = { clear: 118, cloudy: 115, overcast: 100, fog: 55, rain: 75, storm: 65, dust: 45 }[this.kind];
    this.fogC.copy(this.sky);
    const f = this.scene.fog as THREE.Fog | null;
    if (opts.indoor) { /* the room keeps its own air */ }
    else if (f && f.isFog) { f.color.copy(this.fogC); if (!opts.keepFog) { f.near = near; f.far = far; } else if (this.kind === 'fog' || this.kind === 'dust' || this.kind === 'rain' || this.kind === 'storm') { f.near = Math.min(f.near, near); f.far = Math.min(f.far, far); } }
    else this.scene.fog = new THREE.Fog(this.fogC.clone(), near, far);
    // the sun (a light + a disc in the sky), the moon on the other side at night
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); // x east, -z north
    this.sun.position.copy(focus).addScaledVector(dir, 60); this.sun.target.position.copy(focus);
    this.sun.intensity = day * 3.2 * (1 - dim * 0.85); this.sun.color.set('#fff4e0').lerp(new THREE.Color('#ffb070'), golden);
    // the sky's own light comes from the environment map (envFor): the hemisphere light only tops it up
    this.hemi.intensity = 0.12 + day * 0.55 * (1 - dim * 0.3); this.hemi.color.copy(zen).lerp(new THREE.Color('#ffffff'), 0.4);
    (u.uSunDir.value as THREE.Vector3).copy(dir);
    u.uSun.value = el > -0.03 ? 30 * Math.max(0, 1 - dim * 1.6) : 0;
    u.uGlow.value = (day * 0.9 + golden * 1.4) * (1 - dim * 0.7);
    (u.uSunCol.value as THREE.Color).set('#fff6e2').lerp(new THREE.Color('#ff9a50'), golden);
    (u.uGlowCol.value as THREE.Color).set('#fff0d6').lerp(new THREE.Color('#ff9c5a'), golden);
    this.moon.visible = day < 0.5 && dim < 0.5; this.moon.position.copy(focus).addScaledVector(dir.clone().multiplyScalar(-1).setY(Math.abs(dir.y) * 0.6 + 0.35).normalize(), 108);
    this.stars.visible = day < 0.4 && dim < 0.4; (this.stars.material as THREE.PointsMaterial).opacity = 0.45 * (1 - day * 2.5); // the city's glow hides most stars this.stars.position.copy(focus);
    // rain falls round you; storms flash
    if (opts.indoor) { this.sun.intensity = 0; this.hemi.intensity = 0; }
    const wet = (this.kind === 'rain' || this.kind === 'storm') && !opts.indoor; this.rain.visible = wet;
    if (wet) {
      this.rain.position.set(focus.x, 0, focus.z);
      const pos = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute, a = pos.array as Float32Array, fall = dt * 16;
      for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; if (a[i + 4] < 0) { a[i + 1] += 22; a[i + 4] += 22; } }
      pos.needsUpdate = true;
    }
    if (this.kind === 'storm') { this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = 7 + Math.random() * 14; this.flash = 0.35; this.onBolt(); } }
    return { day, dim, wet };
  }
}

/** The flat: the window views follow Cairo's real sun and weather, and daylight comes in through the windows by day. */
export class HomeSky {
  private hemi = new THREE.HemisphereLight('#cfe2ff', '#7a6a55', 0); private t = 99; day = 0; kind: Kind = 'clear';
  constructor(scene: THREE.Scene, private views: { mat: THREE.MeshBasicMaterial; night: THREE.Texture; day: THREE.Texture }[]) { scene.add(this.hemi); void refreshWeather(); }
  /** home: the player is in the flat (not out in the city, the club or the gym). */
  update(dt: number, home: boolean) {
    this.hemi.visible = home; this.t += dt; if (this.t < 1) return; this.t = 0;
    const w = weather(); this.kind = kindOf(w); if (Date.now() - w.at > 15 * 60000) void refreshWeather();
    const { el } = sunAt(Date.now()), sEl = Math.sin(el), day = THREE.MathUtils.smoothstep(sEl, -0.12, 0.2); this.day = day;
    const dim = { clear: 0, cloudy: 0.2, overcast: 0.5, fog: 0.35, rain: 0.55, storm: 0.7, dust: 0.45 }[this.kind];
    const golden = Math.max(0, 1 - Math.abs(sEl - 0.04) / 0.16) * (1 - dim);
    const tint = new THREE.Color();
    for (const v of this.views) {
      const useDay = day >= 0.45, map = useDay ? v.day : v.night; if (v.mat.map !== map) { v.mat.map = map; v.mat.needsUpdate = true; }
      if (useDay) tint.set('#ffffff').lerp(new THREE.Color('#9aa1a8'), dim).multiplyScalar(0.55 + day * 0.45);
      else tint.set('#8c8c8c').multiplyScalar(0.6 + 0.4 * (1 - dim)).lerp(new THREE.Color('#6a5d78'), day * 0.6);
      tint.lerp(new THREE.Color('#ffae70'), golden * 0.45);
      if (this.kind === 'dust') tint.lerp(new THREE.Color('#c9a46a'), 0.45);
      v.mat.color.copy(tint);
    }
    this.hemi.intensity = day * 0.5 * (1 - dim * 0.5); this.hemi.color.set('#cfe2ff').lerp(new THREE.Color('#ffc890'), golden);
  }
}
