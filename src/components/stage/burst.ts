import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { series } from "../three/studio";

interface BurstOptions {
  count: number;
  seed: number;
  colour: string;
  dark: string;
  /** Start speed in metres a second for bit `i`: outwards and up. */
  speed: (next: () => number) => readonly [out: number, up: number];
  /** Size of a bit in metres, at the start and how fast it grows. */
  size: (next: () => number) => readonly [start: number, grow: number];
  /** How long a bit lives, in seconds. */
  life: number;
  gravity: number;
  /** How far from the middle the bits start. */
  ring?: number;
  thick?: number;
}

/**
 * Drops, steam or dust thrown up from one spot. Where each bit is follows only from the age
 * of the burst, so scrolling back also runs the splash back.
 */
export class Burst {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;

  constructor(options: BurstOptions) {
    const { count, seed, colour, dark, speed, size, life, gravity } = options;
    const next = series(seed);
    const start = new Float32Array(count * 4);
    const look = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const [out, up] = speed(next);
      const [first, grow] = size(next);
      start.set([next() * Math.PI * 2, out, up, next()], i * 4);
      look.set([first, grow, life * (0.45 + 0.55 * next()), next()], i * 4);
    }
    const quad = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute("position", quad.getAttribute("position"));
    geometry.setAttribute("uv", quad.getAttribute("uv"));
    geometry.setAttribute("aStart", new InstancedBufferAttribute(start, 4));
    geometry.setAttribute("aLook", new InstancedBufferAttribute(look, 4));
    geometry.instanceCount = count;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          age: { value: 0 },
          power: { value: 0 },
          gravity: { value: gravity },
          ring: { value: options.ring ?? 0 },
          thick: { value: options.thick ?? 1 },
          colour: { value: new Color(colour).convertLinearToSRGB() },
          dark: { value: new Color(dark).convertLinearToSRGB() },
        },
        vertexShader: `
          attribute vec4 aStart; attribute vec4 aLook;
          uniform float age, gravity, ring;
          varying vec2 vUv; varying float vSeen; varying float vSeed;
          void main() {
            float t = max(age - aStart.w * 0.35, 0.0);
            float share = t / aLook.z;
            float drag = (1.0 - exp(-t * 0.55)) / 0.55;
            float out_ = ring * (0.5 + 0.5 * aStart.w) + aStart.y * drag;
            vec3 at = vec3(cos(aStart.x) * out_, aStart.z * drag - 0.5 * gravity * t * t, sin(aStart.x) * out_);
            float size = aLook.x + aLook.y * t;
            vSeen = step(share, 1.0) * smoothstep(0.0, 0.06, share) * pow(1.0 - min(share, 1.0), 1.2) * step(-size * 0.5, at.y);
            vUv = uv * 2.0 - 1.0; vSeed = aLook.w;
            vec4 view = viewMatrix * modelMatrix * vec4(at, 1.0);
            // A quick drop is drawn long, in the direction it moves.
            vec3 fly = mat3(viewMatrix) * vec3(cos(aStart.x) * aStart.y, aStart.z - gravity * t, sin(aStart.x) * aStart.y) * exp(-t * 0.55);
            float fast = length(fly.xy);
            vec2 along = fast > 0.01 ? fly.xy / fast : vec2(0.0, 1.0);
            float stretch = gravity > 5.0 ? 1.0 + fast * 0.09 : 1.0;
            vec2 corner = position.xy * size * vec2(1.0 / sqrt(stretch), stretch);
            view.xy += along * corner.y + vec2(along.y, -along.x) * corner.x;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          varying vec2 vUv; varying float vSeen; varying float vSeed;
          uniform vec3 colour, dark; uniform float power, thick;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            float far = length(vUv);
            float lumps = noise(vUv * 1.8 + vSeed * 40.0) * 0.6 + noise(vUv * 4.6 + vSeed * 90.0) * 0.4;
            float a = (1.0 - smoothstep(0.2, 0.95, far + (lumps - 0.5) * 0.8)) * vSeen * power * thick;
            if (a < 0.004) discard;
            float light = clamp(0.55 + vUv.y * 0.35 - vUv.x * 0.2 + (lumps - 0.5) * 0.7, 0.0, 1.0);
            gl_FragColor = vec4(mix(dark, colour, light), a);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  set(age: number, power = 1) {
    this.mesh.visible = age > 0 && power > 0.004;
    this.mesh.material.uniforms.age.value = age;
    this.mesh.material.uniforms.power.value = power;
  }
}
