// What happens to each frame after it's drawn, so it reads like footage from a real camera:
//  - Khronos PBR Neutral tone mapping (set on the renderer): true-to-life colours, no orange/teal shift
//  - bloom (High quality): bright lamps, bulbs, the sun in windows and neon glow softly, like on a lens
//  - SMAA anti-aliasing (High quality): no jagged edges
//  - a grade: a touch of white balance, contrast and saturation, a soft vignette and fine sensor grain
//    (cheap, so Low quality keeps it too)
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uVig: { value: 0.3 },
    uGrain: { value: 0.028 },
    uContrast: { value: 1.05 },
    uSat: { value: 1.04 },
    uWB: { value: new THREE.Vector3(0.975, 1.0, 1.035) }, // the flat's warm bulbs read a little less yellow, as a phone camera would balance them
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uContrast, uSat; uniform vec3 uWB; uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uWB;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y;
      col *= 1.0 - uVig * smoothstep(0.45, 1.25, length(d) * 1.4);
      float n = hash(floor(vUv * uRes) + fract(uTime * 7.31) * 113.0) - 0.5;
      col += n * uGrain * (1.0 - 0.6 * l); // grain shows more in the shadows, like a real sensor
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export class Post {
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  private smaa: SMAAPass;
  readonly grade: ShaderPass;
  private t = 0;

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(renderer); // half-float buffers: highlights above white survive for the bloom
    this.composer.addPass(new RenderPass(scene, camera));
    // only the hottest spots glow (bulbs, the surfaces right next to them): lit walls must stay crisp (tuned by eye)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.1, 0.15, 60);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass()); // tone mapping + sRGB
    this.smaa = new SMAAPass();
    this.composer.addPass(this.smaa);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade); // last: the grain stays sharp
  }

  /** High: bloom and anti-aliasing on. Low: just the grade. */
  setQuality(high: boolean) { this.bloom.enabled = high; this.smaa.enabled = high; }
  setSize(w: number, h: number) {
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.grade.uniforms.uRes.value.set(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
  }
  render(dt: number) { this.t += dt; this.grade.uniforms.uTime.value = this.t; this.composer.render(dt); }
}
