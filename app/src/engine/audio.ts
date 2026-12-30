// Audio (WebAudio). Real recordings (public domain, see CREDITS.md) from public/sfx for the everyday sounds: the cat,
// car horns and engines, footsteps, eating, the toilet, taps, frying, the kettle, the bike bell, the doorbell, doors,
// locks, punches and gym weights. They are cut into single sounds (each meow, step, bite or punch on its own) or made
// into seamless loops when they load. Everything else is synthesised, and so is any of those until its file has loaded.
import * as THREE from 'three';
import type { Surface } from '../world/world';

export class Audio {
  ctx: AudioContext;
  master: GainNode; sfx: GainNode; amb: GainNode; music: GainNode;
  private noise: AudioBuffer;
  private reverb: ConvolverNode; private wet: GainNode;
  fridge!: { gain: GainNode; panner: PannerNode };
  traffic!: GainNode;
  taps: Record<string, GainNode> = {};
  tv!: GainNode; radio!: { static: GainNode; tone: GainNode; freq: number };
  private musicNodes: { osc: OscillatorNode; g: GainNode }[] = [];
  tension = 0;
  power = true;
  started = false;
  /** Real cat recordings, cut into single sounds. */
  private cat: { meow: AudioBuffer[]; kitten: AudioBuffer[]; roar: AudioBuffer[]; purr?: AudioBuffer } = { meow: [], kitten: [], roar: [] };
  private lastCat = -1;
  /** The other real recordings: name -> its cut-up sounds (one entry for a loop). */
  private fx: Record<string, AudioBuffer[]> = {};
  private fxLast: Record<string, number> = {};

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.sfx = this.gain(1, this.master); this.amb = this.gain(0.8, this.master); this.music = this.gain(0.5, this.master);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.reverb = this.ctx.createConvolver();
    const len = this.ctx.sampleRate * 1.6, ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.reverb.buffer = ir; this.wet = this.gain(0.22, this.master); this.reverb.connect(this.wet);
    void this.loadCat(); void this.loadFx();
  }

  private async loadFx() {
    const get = async (n: string) => { try { const r = await fetch(`sfx/${n}.mp3`); if (!r.ok) return null; return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { return null; } };
    const put = (k: string, b: AudioBuffer[]) => { if (b.length) (this.fx[k] ??= []).push(...b); };
    const one = async (k: string, n = k) => { const b = await get(n); if (b) put(k, [this.normalise(b, 0.9)]); };
    const cut = async (k: string, n: string, minLen = 0.15) => { const b = await get(n); if (b) put(k, this.cutCalls(b, minLen)); };
    const steps = async (k: string, n: string) => { const b = await get(n); if (b) put(k, this.cutPeaks(b)); };
    const loop = async (k: string) => { const b = await get(k); if (b) this.fx[k] = [this.makeLoop(this.normalise(b, 0.9), 0.4)]; };
    await Promise.all([one('horn', 'horn1'), one('horn', 'horn2'), cut('horn', 'horn3'), loop('engine'), loop('fry'), steps('step', 'steps'),
      cut('crunch', 'crunch1'), cut('crunch', 'crunch2'), one('flush'), one('tap'), one('kettle'), one('bikebell'), one('doorbell'),
      one('dooropen'), one('doorclose'), one('punch', 'punch1'), cut('punch', 'punch2', 0.04), one('clank'), one('lock')]);
  }
  /** Footsteps: each step (each loud peak) cut out on its own. */
  private cutPeaks(b: AudioBuffer): AudioBuffer[] {
    const sr = b.sampleRate, d = b.getChannelData(0), win = Math.floor(sr * 0.01), n = Math.floor(d.length / win), env = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = i * win; k < (i + 1) * win; k++) s += d[k] * d[k]; env[i] = Math.sqrt(s / win); }
    const peak = env.reduce((m, v) => Math.max(m, v), 0), out: AudioBuffer[] = []; let last = -99;
    for (let i = 12; i < n - 24; i++) {
      if (env[i] < peak * 0.3 || i - last < 18) continue;
      let top = true; for (let k = i - 12; k <= i + 12; k++) if (env[k] > env[i]) { top = false; break; } if (!top) continue;
      last = i; const s0 = (i - 3) * win, len = 23 * win, c = this.ctx.createBuffer(1, len, sr), cd = c.getChannelData(0);
      for (let k = 0; k < len; k++) cd[k] = d[s0 + k] * Math.min(1, k / (win * 0.5)) * Math.min(1, (len - k) / (win * 8));
      out.push(this.normalise(c, 0.9));
    }
    return out;
  }
  /** Fold the last x seconds into the start so the recording loops without a seam. */
  private makeLoop(b: AudioBuffer, x: number) {
    const d = b.getChannelData(0), xs = Math.floor(x * b.sampleRate), n = d.length - xs, c = this.ctx.createBuffer(1, n, b.sampleRate), cd = c.getChannelData(0);
    for (let k = 0; k < n; k++) cd[k] = k < xs ? d[k] * (k / xs) + d[n + k] * (1 - k / xs) : d[k];
    return c;
  }
  /** Play one of a real recording's sounds (a different one from last time). null if it hasn't loaded. */
  private fx1(k: string, p: THREE.Vector3 | null, vol: number, rate = 1, ref = 1, roll = 1.1, to?: AudioNode) {
    const L = this.fx[k]; if (!L?.length) return null;
    let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === this.fxLast[k]) i = (i + 1) % L.length; this.fxLast[k] = i;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = L[i]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(to ?? (p ? this.panner(p, ref, roll) : this.sfx)); s.start(); return { s, g };
  }
  /** Fade a playing sound out and stop it. */
  private fadeOut(h: { s: AudioBufferSourceNode; g: GainNode }, at: number, over = 0.4) {
    const t = this.ctx.currentTime + at; h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0, t + over); h.s.stop(t + over + 0.05);
  }
  /** A car horn (a real one). */
  horn(p: THREE.Vector3, vol = 0.5) {
    if (this.fx1('horn', p, vol, 0.95 + Math.random() * 0.1, 2, 0.8)) return;
    this.tone(p, 415, 0.45, 0.09, 'square'); this.tone(p, 523, 0.45, 0.07, 'square');
  }
  /** A running engine: the caller sets osc.frequency.value (as the old synth engine did: base = idle) and g.gain. */
  engineSound(base: number, lowpass: number): { osc: { frequency: { value: number } }; g: GainNode } {
    const g = this.ctx.createGain(); g.gain.value = 0;
    const L = this.fx.engine;
    if (L?.length) {
      const s = this.ctx.createBufferSource(), k = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); s.buffer = L[0]; s.loop = true;
      f.type = 'lowpass'; f.frequency.value = Math.max(1800, lowpass * 4); k.gain.value = 6; s.connect(f).connect(g).connect(k).connect(this.sfx); s.start(0, Math.random() * L[0].duration);
      let v = base; const freq = { get value() { return v; }, set value(x: number) { v = x; s.playbackRate.value = Math.min(3, Math.max(0.6, x / base)); } };
      return { osc: { frequency: freq }, g };
    }
    const osc = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(); osc.type = 'sawtooth'; osc.frequency.value = base; f.type = 'lowpass'; f.frequency.value = lowpass;
    osc.connect(f).connect(g).connect(this.sfx); osc.start(); return { osc, g };
  }
  /** A toilet flushing. */
  flush(p: THREE.Vector3) { if (!this.fx1('flush', p, 0.8, 1, 1.2, 1)) this.hum(p, 2.6, 500, 0.6, 0.35, 'lowpass'); }
  /** Water from a tap (watering a plant, splashing your face). */
  water(p: THREE.Vector3, dur = 2.5) { const h = this.fx1('tap', p, 0.6, 1, 1, 1); if (h) { if (dur < 4) this.fadeOut(h, Math.max(0.3, dur - 0.4)); } else this.hum(p, dur, 2400, 0.7, 0.15); }
  /** Something frying in a hot pan for a while. */
  sizzle(p: THREE.Vector3, dur: number, vol = 0.5) {
    const L = this.fx.fry; if (!L?.length) { this.hum(p, dur, 4000, 0.6, 0.14, 'highpass'); return; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), t = this.ctx.currentTime; s.buffer = L[0]; s.loop = true;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.15); g.gain.setValueAtTime(vol, t + Math.max(0.2, dur - 0.5)); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(g).connect(this.panner(p, 0.8, 1.2)); s.start(t, Math.random() * L[0].duration); s.stop(t + dur + 0.05);
  }
  /** A kettle whistling. */
  kettle(p: THREE.Vector3) { const h = this.fx1('kettle', p, 0.45, 1, 1, 1.2); if (h) this.fadeOut(h, 1.6, 0.6); else this.tone(p, 1900, 1.2, 0.06, 'sine', 2300); }
  /** A bicycle bell. */
  bikeBell(p: THREE.Vector3) { if (!this.fx1('bikebell', p, 0.6)) { this.tone(p, 2300, 0.25, 0.12, 'triangle'); setTimeout(() => this.tone(p, 2300, 0.4, 0.12, 'triangle'), 300); return; } setTimeout(() => this.fx1('bikebell', p, 0.55), 380); }
  /** A door swinging: open, or shut with its latch. */
  door(p: THREE.Vector3, opening: boolean) {
    if (this.fx1(opening ? 'dooropen' : 'doorclose', p, 0.6, 1.05, 1, 1.1)) return;
    this.creak(p, 0.7); if (!opening) setTimeout(() => this.click(p, 1500, 0.5), 650);
  }
  /** Weights set down / dropped on the gym floor. */
  clank(p: THREE.Vector3, vol = 0.5) { if (!this.fx1('clank', p, vol, 0.9 + Math.random() * 0.2, 1, 1.1)) this.thud(p, vol, 120); }

  private async loadCat() {
    const get = async (n: string) => { try { const r = await fetch(`sfx/cat/${n}.mp3`); if (!r.ok) return null; return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { return null; } };
    const add = async (n: string, to: AudioBuffer[]) => { const b = await get(n); if (b) to.push(...this.cutCalls(b)); };
    await Promise.all([1, 2, 3, 4, 5, 6].map(i => add('meow' + i, this.cat.meow)));
    await Promise.all([add('kitten1', this.cat.kitten), add('kitten2', this.cat.kitten), add('roar1', this.cat.roar), add('roar2', this.cat.roar)]);
    const p = await get('purr'); if (p) this.cat.purr = this.normalise(p, 0.9);
  }
  /** Split a recording into its separate calls (each meow on its own), each scaled to the same loudness. */
  private cutCalls(b: AudioBuffer, minLen = 0.15): AudioBuffer[] {
    const sr = b.sampleRate, d = b.getChannelData(0), win = Math.floor(sr * 0.01), n = Math.floor(d.length / win), env = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = i * win; k < (i + 1) * win; k++) s += d[k] * d[k]; env[i] = Math.sqrt(s / win); }
    const peak = env.reduce((m, v) => Math.max(m, v), 0); if (peak <= 0) return [];
    const sorted = Array.from(env).sort((x, y) => x - y), floor = sorted[Math.floor(n * 0.2)];
    const thr = Math.max(peak * 0.12, floor * 4);
    const runs: [number, number][] = [];
    for (let i = 0; i < n; i++) if (env[i] > thr) { const last = runs[runs.length - 1]; if (last && i - last[1] <= 14) last[1] = i; else runs.push([i, i]); }
    const out: AudioBuffer[] = [];
    for (const [a, z] of runs) {
      const len = (z - a + 1) / 100; if (len < minLen || len > 3) continue;
      const s0 = Math.max(0, (a - 5) * win), s1 = Math.min(d.length, (z + 12) * win);
      const c = this.ctx.createBuffer(1, s1 - s0, sr), cd = c.getChannelData(0);
      for (let k = 0; k < s1 - s0; k++) { const fadeIn = Math.min(1, k / (win * 3)), fadeOut = Math.min(1, (s1 - s0 - k) / (win * 6)); cd[k] = d[s0 + k] * fadeIn * fadeOut; }
      out.push(this.normalise(c, 0.85));
    }
    return out.length ? out : [this.normalise(b, 0.85)];
  }
  private normalise(b: AudioBuffer, to: number) {
    let m = 0; for (let ch = 0; ch < b.numberOfChannels; ch++) for (const v of b.getChannelData(ch)) m = Math.max(m, Math.abs(v));
    if (m > 0) for (let ch = 0; ch < b.numberOfChannels; ch++) { const cd = b.getChannelData(ch); for (let k = 0; k < cd.length; k++) cd[k] *= to / m; }
    return b;
  }
  /** Play one real cat sound at a spot in the world. */
  private catCall(list: AudioBuffer[], p: THREE.Vector3, vol: number, rate = 1) {
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === this.lastCat) i = (i + 1) % list.length; this.lastCat = i;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = list[i]; s.playbackRate.value = rate * (0.96 + Math.random() * 0.1); g.gain.value = vol;
    s.connect(g).connect(this.panner(p, 0.7, 1.1)); s.start();
  }

  private gain(v: number, to: AudioNode) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  private src(loop = true) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = loop; return s; }
  private panner(p: THREE.Vector3, ref = 1, roll = 1.2) {
    const pn = this.ctx.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.rolloffFactor = roll; pn.maxDistance = 40;
    pn.positionX.value = p.x; pn.positionY.value = p.y; pn.positionZ.value = p.z; pn.connect(this.sfx); pn.connect(this.reverb); return pn;
  }

  setVolumes(master: number, music: number) { this.master.gain.value = master; this.music.gain.value = music * 0.5; }

  listener(cam: THREE.Camera) {
    const l = this.ctx.listener, p = new THREE.Vector3(), f = new THREE.Vector3(), u = new THREE.Vector3(0, 1, 0);
    cam.getWorldPosition(p); cam.getWorldDirection(f);
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
  }

  start(clockPos: THREE.Vector3, fridgePos: THREE.Vector3, taps: Record<string, THREE.Vector3>, tvPos: THREE.Vector3, radioPos: THREE.Vector3) {
    if (this.started) return; this.started = true;
    this.ctx.resume();
    // clock ticks
    const clockPn = this.panner(clockPos, 0.6, 1.5);
    let tock = false;
    const tick = () => {
      const t = this.ctx.currentTime;
      const s = this.src(false), bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = tock ? 2600 : 3200; bp.Q.value = 8;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      s.connect(bp).connect(g).connect(clockPn); s.start(t, Math.random(), 0.05); tock = !tock;
    };
    setInterval(tick, 1000);
    // fridge hum
    const fpn = this.panner(fridgePos, 0.8, 1.4); const fg = this.ctx.createGain(); fg.gain.value = 0.05; fg.connect(fpn);
    for (const [f, type, v] of [[50, 'sawtooth', 0.3], [100, 'sine', 0.5], [150, 'sine', 0.2]] as const) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; const og = this.ctx.createGain(); og.gain.value = v; const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; o.connect(lp).connect(og).connect(fg); o.start(); }
    this.fridge = { gain: fg, panner: fpn };
    // distant Cairo traffic
    this.traffic = this.gain(0.0, this.amb);
    const ts = this.src(), lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; ts.connect(lp).connect(this.traffic); ts.start();
    const horn = () => {
      if (this.fx.horn?.length) { this.fx1('horn', null, 0.12 + Math.random() * 0.1, 0.9 + Math.random() * 0.2, 1, 1, this.traffic); setTimeout(horn, 6000 + Math.random() * 18000); return; }
      const t = this.ctx.currentTime, beeps = 1 + Math.floor(Math.random() * 3), f0 = 380 + Math.random() * 120;
      const g = this.ctx.createGain(); g.gain.value = 0; const hp = this.ctx.createBiquadFilter(); hp.type = 'lowpass'; hp.frequency.value = 1200; g.connect(hp).connect(this.traffic);
      for (const df of [0, 1.06]) { const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = f0 * (1 + df * 0.25); o.connect(g); o.start(t); o.stop(t + beeps * 0.35); }
      for (let b = 0; b < beeps; b++) { g.gain.setValueAtTime(0.0001, t + b * 0.35); g.gain.linearRampToValueAtTime(0.06, t + b * 0.35 + 0.02); g.gain.linearRampToValueAtTime(0.0001, t + b * 0.35 + 0.22); }
      setTimeout(horn, 6000 + Math.random() * 18000);
    };
    setTimeout(horn, 4000);
    const moto = () => {
      const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(140, t + 2); o.frequency.linearRampToValueAtTime(90, t + 5);
      f.type = 'lowpass'; f.frequency.value = 500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 2); g.gain.linearRampToValueAtTime(0, t + 5);
      o.connect(f).connect(g).connect(this.traffic); o.start(t); o.stop(t + 5);
      setTimeout(moto, 25000 + Math.random() * 40000);
    };
    setTimeout(moto, 15000);
    // pipes knocking
    const knock = () => { if (Math.random() < 0.7) this.thud(new THREE.Vector3(16.2, 2.5, 6.4 + Math.random() * 2), 0.25, 70); setTimeout(knock, 20000 + Math.random() * 40000); };
    setTimeout(knock, 12000);
    // taps
    for (const [id, p] of Object.entries(taps)) { const pn = this.panner(p, 0.6, 1.4); const g = this.ctx.createGain(); g.gain.value = 0; const s = this.src(), bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.7; s.connect(bp).connect(g).connect(pn); s.start(); this.taps[id] = g; }
    // TV static
    { const pn = this.panner(tvPos, 1, 1.2); this.tv = this.ctx.createGain(); this.tv.gain.value = 0; const s = this.src(), hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; s.connect(hp).connect(this.tv).connect(pn); s.start(); }
    // radio: static + a tone that emerges near the right frequency
    { const pn = this.panner(radioPos, 0.8, 1.3); const st = this.ctx.createGain(); st.gain.value = 0; const s = this.src(), bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.5; s.connect(bp).connect(st).connect(pn); s.start();
      const tone = this.ctx.createGain(); tone.gain.value = 0; tone.connect(pn);
      const notes = [293.7, 329.6, 349.2, 392, 440, 466.2, 523.3];
      const play = () => { const t = this.ctx.currentTime; const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = notes[Math.floor(Math.random() * notes.length)]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.connect(g).connect(tone); o.start(t); o.stop(t + 0.7); setTimeout(play, 280 + Math.random() * 320); };
      play();
      this.radio = { static: st, tone, freq: 88 }; }
    this.startMusic();
  }

  private startMusic() {
    for (const [f, v] of [[55, 0.12], [82.4, 0.06], [110, 0.04], [164.8, 0.0]] as const) {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.1; const lg = this.ctx.createGain(); lg.gain.value = f * 0.004; lfo.connect(lg).connect(o.frequency); lfo.start();
      const g = this.ctx.createGain(); g.gain.value = v; o.connect(g).connect(this.music); o.start(); this.musicNodes.push({ osc: o, g });
    }
  }
  /** 0 = calm, 1 = act 2, 2 = act 3 twist, 3 = finale. */
  setTension(level: number) {
    this.tension = level; const t = this.ctx.currentTime;
    const targets = [[0.12, 0.06, 0.04, 0], [0.12, 0.08, 0.06, 0.02], [0.14, 0.1, 0.08, 0.05], [0.16, 0.12, 0.1, 0.08]][Math.min(3, level)];
    this.musicNodes.forEach((n, i) => n.g.gain.linearRampToValueAtTime(targets[i], t + 4));
  }

  update(player: THREE.Vector3, windows: THREE.Vector3[]) {
    if (!this.started) return;
    const d = Math.min(...windows.map(w => w.distanceTo(player)));
    this.traffic.gain.value = 0.02 + 0.1 / (1 + d * 0.5);
    this.fridge.gain.gain.value = this.power ? this.fridgeLevel : 0;
  }
  fridgeLevel = 0.05;

  // ---------------------------------------------------------------- one-shots
  footstep(s: Surface, run: boolean, p: THREE.Vector3) {
    if (this.fx.step?.length) {
      const at = p.clone().setY(0.05), vol = (run ? 0.32 : 0.2) * (s === 'rug' ? 0.55 : 1);
      if (s === 'rug') { const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(this.panner(at, 1, 1)); this.fx1('step', at, vol, run ? 1.05 : 0.9, 1, 1, lp); }
      else this.fx1('step', at, vol, (run ? 1.05 : 0.92) + Math.random() * 0.06);
      if (s !== 'wet') return;
    }
    const t = this.ctx.currentTime, g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), n = this.src(false);
    const vol = (run ? 0.5 : 0.3) * (s === 'rug' ? 0.5 : 1);
    if (s === 'rug') { f.type = 'lowpass'; f.frequency.value = 500; } else { f.type = 'bandpass'; f.frequency.value = s === 'wet' ? 2400 : 1600; f.Q.value = 1.2; }
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + (s === 'rug' ? 0.12 : 0.07));
    const pn = this.panner(p.clone().setY(0.05), 1, 1);
    n.connect(f).connect(g).connect(pn); n.start(t, Math.random() * 1.5, 0.15);
    if (s !== 'rug') this.thud(p.clone().setY(0.05), vol * 0.4, 110);
  }
  thud(p: THREE.Vector3, vol: number, freq: number) {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.panner(p, 1, 1)); o.start(t); o.stop(t + 0.2);
  }
  click(p: THREE.Vector3, freq = 3000, vol = 0.4) {
    const t = this.ctx.currentTime, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 4; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    n.connect(f).connect(g).connect(this.panner(p, 0.5, 1.2)); n.start(t, Math.random(), 0.06);
  }
  creak(p: THREE.Vector3, dur = 0.8) {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(180 + Math.random() * 60, t); o.frequency.linearRampToValueAtTime(260 + Math.random() * 80, t + dur);
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.1); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f).connect(g).connect(this.panner(p, 1, 1)); o.start(t); o.stop(t + dur);
  }
  // ---------------------------------------------------------------- the old woman (stalker)
  /** A humming voice that follows her: an old lullaby, wavering and breathy. Returns a handle to move and fade it. */
  voice() {
    const pn = this.panner(new THREE.Vector3(), 0.9, 1.1);
    const out = this.ctx.createGain(); out.gain.value = 0; out.connect(pn);
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    const vib = this.ctx.createOscillator(); vib.frequency.value = 5.2; const vg = this.ctx.createGain(); vg.gain.value = 6; vib.connect(vg).connect(o.frequency); vib.start();
    const form = this.ctx.createBiquadFilter(); form.type = 'bandpass'; form.frequency.value = 700; form.Q.value = 3;
    const breath = this.src(), bf = this.ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 1400; bf.Q.value = 1; const bg = this.ctx.createGain(); bg.gain.value = 0.25;
    breath.connect(bf).connect(bg).connect(out); breath.start();
    o.connect(form).connect(out); o.start();
    const tune = [392, 440, 392, 349.2, 329.6, 349.2, 392, 0, 293.7, 329.6, 349.2, 329.6, 293.7, 261.6, 0, 0];
    let i = 0;
    const step = () => { const f = tune[i++ % tune.length]; const t = this.ctx.currentTime; if (f) { o.frequency.setTargetAtTime(f * 0.5 * (1 + (Math.random() - 0.5) * 0.02), t, 0.05); form.frequency.setTargetAtTime(500 + Math.random() * 400, t, 0.1); } setTimeout(step, 420 + Math.random() * 160); };
    step();
    return {
      set: (p: THREE.Vector3, level: number) => { pn.positionX.value = p.x; pn.positionY.value = 1.5; pn.positionZ.value = p.z; out.gain.setTargetAtTime(level, this.ctx.currentTime, 0.3); },
    };
  }
  /** Slow shuffle and a heavy heel: her footsteps. */
  shuffle(p: THREE.Vector3, chase: boolean) {
    const t = this.ctx.currentTime, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = chase ? 900 : 600;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(chase ? 0.5 : 0.32, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + (chase ? 0.16 : 0.32));
    n.connect(f).connect(g).connect(this.panner(p.clone().setY(0.05), 1.2, 0.9)); n.start(t, Math.random(), 0.4);
    this.thud(p.clone().setY(0.05), chase ? 0.55 : 0.3, chase ? 75 : 60);
  }
  /** A dry, rising cackle when she spots you. */
  cackle(p: THREE.Vector3) {
    const pn = this.panner(p.clone().setY(1.5), 1.2, 0.8), t0 = this.ctx.currentTime;
    for (let k = 0; k < 7; k++) {
      const t = t0 + k * 0.13, o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(420 + k * 30 + Math.random() * 40, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.1);
      f.type = 'bandpass'; f.frequency.value = 1100 + k * 60; f.Q.value = 5;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(f).connect(g).connect(pn); o.start(t); o.stop(t + 0.12);
    }
  }
  /** Close whisper, panned to one ear. */
  whisper(p: THREE.Vector3) {
    const t = this.ctx.currentTime, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 2;
    g.gain.setValueAtTime(0, t); for (let k = 0; k < 5; k++) { g.gain.linearRampToValueAtTime(0.25, t + k * 0.22 + 0.06); g.gain.linearRampToValueAtTime(0.02, t + k * 0.22 + 0.18); } g.gain.linearRampToValueAtTime(0, t + 1.2);
    n.connect(f).connect(g).connect(this.panner(p, 0.4, 1.4)); n.start(t, Math.random(), 1.3);
  }
  private heartG?: GainNode; private heartRate = 0; private heartNext = 0;
  /** Heartbeat in your own chest: 0 = off, 1 = racing. */
  heartbeat(level: number) {
    if (!this.started) return;
    if (!this.heartG) { this.heartG = this.gain(0, this.sfx); }
    this.heartRate = level;
    const t = this.ctx.currentTime;
    if (level > 0.05 && t >= this.heartNext) {
      const interval = 1.1 - level * 0.62;
      for (const [dt, v] of [[0, 1], [0.16, 0.7]] as const) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(58, t + dt); o.frequency.exponentialRampToValueAtTime(32, t + dt + 0.12);
        g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.55 * v * level, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.16);
        o.connect(g).connect(this.sfx); o.start(t + dt); o.stop(t + dt + 0.2);
      }
      this.heartNext = t + interval;
    }
  }
  /** Jump-scare: a screech and a low slam, straight in your face. */
  scream() {
    const t = this.ctx.currentTime;
    const n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(900, t + 1.2); f.Q.value = 1.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    n.connect(f).connect(g).connect(this.sfx); n.start(t, 0, 1.5);
    for (const fr of [620, 655, 930]) { const o = this.ctx.createOscillator(), og = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * 0.6, t + 1.2); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.22, t + 0.03); og.gain.exponentialRampToValueAtTime(0.001, t + 1.3); o.connect(og).connect(this.sfx); o.start(t); o.stop(t + 1.4); }
    const o = this.ctx.createOscillator(), og = this.ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6); og.gain.setValueAtTime(1.4, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.7); o.connect(og).connect(this.sfx); o.start(t); o.stop(t + 0.8);
  }
  /** A sharp string stab when she sees you. */
  sting() {
    const t = this.ctx.currentTime;
    for (const fr of [311, 329.6, 466.2, 493.9]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6); o.connect(f).connect(g).connect(this.sfx); o.start(t); o.stop(t + 1.7); }
  }
  /** Knife on a sharpening steel: two quick metallic scrapes. */
  scrape(p: THREE.Vector3) {
    const pn = this.panner(p, 1, 0.9), t0 = this.ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const t = t0 + k * 0.5, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(2800, t); f.frequency.exponentialRampToValueAtTime(6500, t + 0.38);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      n.connect(f).connect(g).connect(pn); n.start(t, Math.random(), 0.45);
    }
  }
  /** Her shriek of pain when the slipper connects. */
  shriek(p: THREE.Vector3) {
    const pn = this.panner(p, 1.2, 0.8), t = this.ctx.currentTime;
    for (const [fr, v] of [[760, 0.3], [790, 0.22], [1140, 0.12]] as const) {
      const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(fr * 1.5, t + 0.12); o.frequency.exponentialRampToValueAtTime(fr * 0.55, t + 0.75);
      f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 2.5;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      o.connect(f).connect(g).connect(pn); o.start(t); o.stop(t + 0.85);
    }
  }
  /** Slipper whoosh, in your own hand. */
  swish() {
    const t = this.ctx.currentTime, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.18);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    n.connect(f).connect(g).connect(this.sfx); n.start(t, Math.random(), 0.3);
  }
  /** The slap of rubber on something that is not a wall. */
  smack(p: THREE.Vector3) {
    if (this.fx1('punch', p, 0.9, 0.95 + Math.random() * 0.12, 1, 1)) return;
    const t = this.ctx.currentTime, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.9;
    g.gain.setValueAtTime(1.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(f).connect(g).connect(this.panner(p, 1, 1)); n.start(t, Math.random(), 0.1);
    this.thud(p, 0.6, 140);
  }
  /** A cat's hiss: a spit, then a long breathy snarl. */
  hiss(p: THREE.Vector3, vol = 0.4) {
    const t = this.ctx.currentTime, dur = 0.45 + Math.random() * 0.4, n = this.src(false), hp = this.ctx.createBiquadFilter(), bp = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 2200; bp.type = 'peaking'; bp.frequency.value = 4200 + Math.random() * 1500; bp.gain.value = 9; bp.Q.value = 1.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.4, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.07);
    g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(hp).connect(bp).connect(g).connect(this.panner(p, 0.6, 1.1)); n.start(t, Math.random(), dur + 0.05);
  }
  /** An angry cat yowl: a rising, wavering "mrrrOWWW" with a growl underneath. */
  yowl(p: THREE.Vector3, pitch = 1, vol = 0.3) {
    if (this.cat.roar.length) { this.catCall(this.cat.roar, p, Math.min(1, vol * 2.6), pitch); return; }
    const t = this.ctx.currentTime, dur = 0.8 + Math.random() * 0.7, pn = this.panner(p, 0.8, 1);
    const out = this.ctx.createGain(); out.connect(pn);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(vol, t + 0.12); out.gain.setValueAtTime(vol, t + dur * 0.7); out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const form = this.ctx.createBiquadFilter(); form.type = 'bandpass'; form.Q.value = 3.5;
    form.frequency.setValueAtTime(700, t); form.frequency.linearRampToValueAtTime(1900, t + dur * 0.45); form.frequency.linearRampToValueAtTime(800, t + dur);
    form.connect(out);
    const base = (380 + Math.random() * 160) * pitch;
    const vib = this.ctx.createOscillator(); vib.frequency.value = 6 + Math.random() * 4; const vg = this.ctx.createGain(); vg.gain.value = base * 0.04; vib.connect(vg);
    for (const [type, mul] of [['sawtooth', 1], ['square', 1.006]] as const) {
      const o = this.ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(base * 0.7 * mul, t); o.frequency.linearRampToValueAtTime(base * 1.35 * mul, t + dur * 0.5); o.frequency.linearRampToValueAtTime(base * 0.8 * mul, t + dur);
      vg.connect(o.frequency); o.connect(form); o.start(t); o.stop(t + dur + 0.05);
    }
    const gr = this.ctx.createOscillator(), gg = this.ctx.createGain(); gr.type = 'sawtooth'; gr.frequency.value = 70 + Math.random() * 30; gg.gain.value = 0.25; gr.connect(gg).connect(form); gr.start(t); gr.stop(t + dur);
    vib.start(t); vib.stop(t + dur + 0.05);
  }
  /** A meow: a real recorded one (a grown cat's, sometimes a kitten's), else a synthesised one. */
  meow(p: THREE.Vector3) {
    const { meow, kitten } = this.cat;
    if (meow.length || kitten.length) { const k = kitten.length && (!meow.length || Math.random() < 0.3); this.catCall(k ? kitten : meow, p, k ? 0.5 : 0.62); return; }
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'triangle'; const b = 520 + Math.random() * 200;
    o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * 1.6, t + 0.15); o.frequency.exponentialRampToValueAtTime(b * 0.8, t + 0.5);
    f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + 0.2); f.Q.value = 2.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(f).connect(g).connect(this.panner(p, 0.6, 1.1)); o.start(t); o.stop(t + 0.6);
  }
  /** Cheerful beeps (unused since the robot left) (happy = rising, else a little "uh-oh"). */
  chirp(p: THREE.Vector3, happy = true) {
    const pn = this.panner(p, 1, 1), t0 = this.ctx.currentTime;
    const notes = happy ? [880, 1175, 1568, 1319] : [988, 740];
    notes.forEach((f, i) => {
      const t = t0 + i * 0.09, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'square';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (happy ? 1.15 : 0.85), t + 0.08);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      o.connect(g).connect(pn); o.start(t); o.stop(t + 0.1);
    });
  }
  /** Eating: a few crunchy bites. */
  munch() {
    if (this.fx.crunch?.length) { this.fx1('crunch', null, 0.5); setTimeout(() => this.fx1('crunch', null, 0.4), 420 + Math.random() * 200); return; }
    const t0 = this.ctx.currentTime;
    for (let k = 0; k < 4; k++) {
      const t = t0 + k * 0.22 + Math.random() * 0.05, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 600; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      n.connect(f).connect(g).connect(this.sfx); n.start(t, Math.random(), 0.14);
    }
  }
  /** A contented purr, close to your chest. hold: keep purring until stop() (while you hold her); otherwise a few seconds. */
  purr(hold = false) {
    const t = this.ctx.currentTime;
    if (this.cat.purr) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.cat.purr; s.loop = true;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 0.4); s.connect(g).connect(this.sfx); s.start(t, Math.random() * Math.max(0, this.cat.purr.duration - 4));
      const stop = () => { const n = this.ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + 0.5); try { s.stop(n + 0.55); } catch { /* already stopped */ } };
      if (!hold) { g.gain.setValueAtTime(0.55, t + 3.2); g.gain.linearRampToValueAtTime(0, t + 4); s.stop(t + 4.1); }
      return { stop };
    }
    const n = this.src(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; lfo.frequency.value = 26; lg.gain.value = 0.18;
    lfo.connect(lg).connect(g.gain); n.connect(f).connect(g).connect(this.sfx); n.start(); lfo.start();
    if (!hold) { n.stop(t + 3.5); lfo.stop(t + 3.5); }
    return { stop: () => { try { n.stop(); lfo.stop(); } catch { /* already stopped */ } g.disconnect(); } };
  }
  /** A furious man's bellow: a deep, rough "HAAAA" with a crack in it. */
  bellow(p: THREE.Vector3) {
    const pn = this.panner(p, 1.5, 0.7), t = this.ctx.currentTime, dur = 1.0;
    const out = this.ctx.createGain(); out.connect(pn);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.5, t + 0.05); out.gain.setValueAtTime(0.5, t + dur * 0.6); out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    for (const [fq, q] of [[650, 5], [1150, 6], [2500, 4]] as const) {
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; f.connect(out);
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(130, t); o.frequency.linearRampToValueAtTime(175, t + 0.25); o.frequency.linearRampToValueAtTime(110, t + dur);
      const jit = this.ctx.createOscillator(), jg = this.ctx.createGain(); jit.frequency.value = 31; jg.gain.value = 9; jit.connect(jg).connect(o.frequency);
      o.connect(f); o.start(t); o.stop(t + dur); jit.start(t); jit.stop(t + dur);
    }
    const n = this.src(false), nf = this.ctx.createBiquadFilter(), ng = this.ctx.createGain(); nf.type = 'bandpass'; nf.frequency.value = 1800; ng.gain.value = 0.15;
    n.connect(nf).connect(ng).connect(out); n.start(t, Math.random(), dur);
  }
  /** A woman's full-throated scream: high, wavering, breaking at the end. Loud. */
  ladyScream(p: THREE.Vector3, dur = 2, pitch = 1) {
    const pn = this.panner(p, 2.5, 0.55), t = this.ctx.currentTime;
    const out = this.ctx.createGain(); out.connect(pn);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.9, t + 0.06); out.gain.setValueAtTime(0.9, t + dur * 0.75); out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const base = (820 + Math.random() * 180) * pitch;
    for (const [fq, q, v] of [[1000, 4, 1], [2300, 5, 0.6], [3400, 6, 0.35]] as const) {
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q;
      const g = this.ctx.createGain(); g.gain.value = v; f.connect(g).connect(out);
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 0.8, t); o.frequency.linearRampToValueAtTime(base * 1.15, t + 0.2); o.frequency.linearRampToValueAtTime(base, t + dur * 0.7); o.frequency.exponentialRampToValueAtTime(base * 0.6, t + dur);
      const vib = this.ctx.createOscillator(), vg = this.ctx.createGain(); vib.frequency.value = 6.5; vg.gain.value = base * 0.035; vib.connect(vg).connect(o.frequency);
      o.connect(f); o.start(t); o.stop(t + dur); vib.start(t); vib.stop(t + dur);
    }
    const n = this.src(false), nf = this.ctx.createBiquadFilter(), ng = this.ctx.createGain(); nf.type = 'highpass'; nf.frequency.value = 2500; ng.gain.value = 0.12;
    n.connect(nf).connect(ng).connect(out); n.start(t, Math.random(), dur);
  }
  /** Muttering and huffing under his breath. */
  grumble(p: THREE.Vector3) {
    const pn = this.panner(p, 1, 1), t0 = this.ctx.currentTime;
    for (let k = 0; k < 5; k++) {
      const t = t0 + k * 0.17 + Math.random() * 0.05, o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95 + Math.random() * 30, t); o.frequency.linearRampToValueAtTime(80, t + 0.14);
      f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 300; f.Q.value = 3;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(f).connect(g).connect(pn); o.start(t); o.stop(t + 0.16);
    }
  }
  /** Claws across your arm. */
  scratch() {
    const t0 = this.ctx.currentTime;
    for (let k = 0; k < 3; k++) {
      const t = t0 + k * 0.045, n = this.src(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      f.type = 'highpass'; f.frequency.value = 3000 + k * 600;
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      n.connect(f).connect(g).connect(this.sfx); n.start(t, Math.random(), 0.07);
    }
  }
  rattle(p: THREE.Vector3) { if (this.fx1('lock', p, 0.6, 1.1, 0.8, 1.2)) return; for (let i = 0; i < 4; i++) setTimeout(() => this.click(p, 1400, 0.5), i * 70); this.thud(p, 0.3, 90); }
  /** Filtered noise for everyday sounds: sizzling pans, running water, flushes, rumbling machines. */
  hum(p: THREE.Vector3 | null, dur: number, freq: number, q = 1, vol = 0.2, type: BiquadFilterType = 'bandpass') {
    if (!this.started) return;
    const t = this.ctx.currentTime, n = this.src(true), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol, t + Math.max(0.1, dur - 0.3)); g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(f).connect(g).connect(p ? this.panner(p, 1, 1) : this.sfx); n.start(t, Math.random()); n.stop(t + dur + 0.05);
  }
  /** A plain note (dings, whistles, TV jingles). */
  tone(p: THREE.Vector3 | null, freq: number, dur: number, vol = 0.08, type: OscillatorType = 'sine', slideTo?: number) {
    if (!this.started) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(p ? this.panner(p, 1, 1) : this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  tune(p: THREE.Vector3 | null, notes: number[], step = 0.16, vol = 0.05, type: OscillatorType = 'square') {
    notes.forEach((f, i) => setTimeout(() => { if (f > 0) this.tone(p, f, step * 0.9, vol, type); }, i * step * 1000));
  }
  chime(up = true) {
    const t = this.ctx.currentTime;
    [523.3, 659.3, 784].forEach((f, i) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = up ? f : f * 0.75; g.gain.setValueAtTime(0, t + i * 0.08); g.gain.linearRampToValueAtTime(0.12, t + i * 0.08 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.6); o.connect(g).connect(this.sfx); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.7); });
  }
  ring(p: THREE.Vector3, times = 3) {
    if (this.fx.doorbell?.length) { for (let r = 0; r < times; r++) setTimeout(() => this.fx1('doorbell', p, 0.55, 1, 1.5, 0.9), r * 2600); return; }
    for (let r = 0; r < times; r++) for (let k = 0; k < 14; k++) setTimeout(() => this.click(p, 2400 + (k % 2) * 400, 0.35), r * 2600 + k * 45);
  }
  buzz(p: THREE.Vector3) {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'square'; o.frequency.value = 220;
    g.gain.setValueAtTime(0.08, t); g.gain.setValueAtTime(0, t + 0.8); o.connect(g).connect(this.panner(p, 1, 1)); o.start(t); o.stop(t + 0.8);
  }
  adhan() {
    // distant, synthetic melodic call at dawn (abstract, wordless)
    const t = this.ctx.currentTime, notes = [293.7, 311.1, 370, 392, 370, 311.1, 293.7];
    notes.forEach((f, i) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t + i * 1.2); o.frequency.linearRampToValueAtTime(f * 1.01, t + i * 1.2 + 1.1); g.gain.setValueAtTime(0, t + i * 1.2); g.gain.linearRampToValueAtTime(0.03, t + i * 1.2 + 0.3); g.gain.linearRampToValueAtTime(0, t + i * 1.2 + 1.2); o.connect(lp).connect(g).connect(this.amb); o.connect(lp).connect(g).connect(this.reverb); o.start(t + i * 1.2); o.stop(t + i * 1.2 + 1.3); });
  }
}
