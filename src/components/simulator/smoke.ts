import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

const MOST = 1300;

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  age: number;
  life: number;
  thick: number;
  /** How much of the fire shines on it. */
  heat: number;
}

/** Clouds of smoke and steam: soft puffs that grow, slow down and fade. */
export class Smoke {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private puffs: Puff[] = [];
  private place = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private look = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);

  constructor() {
    const quad = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute("position", quad.getAttribute("position"));
    geometry.setAttribute("uv", quad.getAttribute("uv"));
    this.place.setUsage(DynamicDrawUsage);
    this.look.setUsage(DynamicDrawUsage);
    geometry.setAttribute("aPlace", this.place);
    geometry.setAttribute("aLook", this.look);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uSun: { value: new Vector3(0, 1, 0) },
          uBright: { value: new Color("#fff4e6") },
        },
        vertexShader: `
          attribute vec4 aPlace; attribute vec4 aLook;
          varying vec2 vUv; varying vec4 vLook; varying vec3 vSun;
          uniform vec3 uSun;
          void main() {
            vUv = uv * 2.0 - 1.0; vLook = aLook;
            vSun = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
            vec4 at = viewMatrix * vec4(aPlace.xyz, 1.0);
            at.xy += position.xy * aPlace.w;
            gl_Position = projectionMatrix * at;
          }`,
        fragmentShader: `
          varying vec2 vUv; varying vec4 vLook; varying vec3 vSun;
          uniform vec3 uBright;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
              mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          float puffy(vec2 p) {
            return 0.5 * noise(p) + 0.27 * noise(p * 2.1 + 4.0) + 0.15 * noise(p * 4.3 + 9.0) + 0.08 * noise(p * 8.7);
          }
          void main() {
            float far = length(vUv);
            float lumps = puffy(vUv * 1.7 + vLook.z * 37.0);
            float edge = 1.0 - smoothstep(0.25, 0.98, far + (lumps - 0.5) * 0.75);
            float a = edge * vLook.x;
            if (a < 0.004) discard;
            vec3 normal = normalize(vec3(vUv + (lumps - 0.5) * 0.9, sqrt(max(0.05, 1.0 - far * far))));
            float lit = clamp(dot(normal, vSun) * 0.55 + 0.5, 0.0, 1.0);
            vec3 colour = mix(vec3(0.42, 0.46, 0.53) * uBright, uBright, lit) * (0.72 + 0.4 * lumps);
            colour = mix(colour, vec3(1.0, 0.56, 0.22) * (0.8 + lumps), vLook.y);
            gl_FragColor = vec4(colour, a);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  add(puff: Omit<Puff, "age">) {
    if (this.puffs.length >= MOST) this.puffs.shift();
    this.puffs.push({ ...puff, age: 0 });
  }

  /** The world moves past the rocket by `dx` and `dy`; the smoke belongs to the world. */
  update(
    seconds: number,
    dx: number,
    dy: number,
    ground: number,
    sun: Vector3,
    light: number,
  ) {
    const { uSun, uBright } = this.mesh.material.uniforms;
    uSun.value.copy(sun);
    uBright.value.set("#fff4e6").multiplyScalar(light);
    this.puffs = this.puffs.filter((puff) => puff.age < puff.life && puff.y > -9_000);
    this.puffs.forEach((puff, i) => {
      puff.age += seconds;
      const slow = Math.exp(-0.9 * seconds);
      puff.vx *= slow;
      puff.vz *= slow;
      puff.vy = puff.vy * slow + 0.9 * seconds;
      puff.x += puff.vx * seconds + dx;
      puff.y += puff.vy * seconds + dy;
      puff.z += puff.vz * seconds;
      puff.size += puff.grow * seconds * Math.exp(-puff.age * 0.22);
      puff.heat *= Math.exp(-3.4 * seconds);
      const low = ground + puff.size * 0.3;
      if (puff.y < low) puff.y = low;
      const share = puff.age / puff.life;
      const seen = Math.min(1, puff.age * 7) * (1 - share) ** 1.3;
      this.place.setXYZW(i, puff.x, puff.y, puff.z, puff.size);
      this.look.setXYZW(i, puff.thick * seen, Math.min(1, puff.heat), (i % 97) / 97, 0);
      this.look.setZ(i, (puff.life * 13.7) % 1);
    });
    this.place.needsUpdate = this.look.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.puffs.length;
  }

  clear() {
    this.puffs = [];
    this.mesh.geometry.instanceCount = 0;
  }
}
