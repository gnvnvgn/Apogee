import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

/** Direction, length of the wave and height, in metres. Long ones first. */
const waves = [
  [0.94, 0.34, 31, 0.3],
  [0.62, -0.78, 19, 0.2],
  [-0.28, 0.96, 12.4, 0.13],
  [0.98, -0.2, 7.3, 0.075],
  [0.35, 0.94, 4.7, 0.05],
  [-0.8, -0.6, 2.9, 0.028],
] as const;

const G = 9.81;

/** Height of the sea at a place, the same as in the picture. For things that float. */
export function heightAt(x: number, z: number, seconds: number) {
  return waves.reduce((sum, [dx, dz, long, high]) => {
    const k = (2 * Math.PI) / long;
    return sum + high * Math.sin(k * (dx * x + dz * z) - Math.sqrt(G * k) * seconds);
  }, 0);
}

/** Fine rings near the middle and wide ones far away, so near waves have detail. */
function rings(near: number, far: number, count: number, around: number) {
  const places = [0, 0, 0];
  const index: number[] = [];
  for (let i = 0; i <= count; i++) {
    const r = near * (far / near) ** (i / count);
    for (let k = 0; k < around; k++) {
      const angle = (k / around) * Math.PI * 2;
      places.push(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      const [a, b] = [1 + i * around + k, 1 + i * around + ((k + 1) % around)];
      if (i === 0) index.push(0, b, a);
      else index.push(a - around, b, a, a - around, b - around, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.setIndex(index);
  return geometry;
}

const glWaves = waves
  .map(
    ([x, z, long, high]) =>
      `wave(vec2(${x}, ${z}), ${((2 * Math.PI) / long).toFixed(5)}, ${high.toFixed(4)}, p, h, d);`,
  )
  .join("\n");

/** The open sea. It fades into the sky far away. */
export class Water {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(far: number, sun: Vector3) {
    this.mesh = new Mesh(
      rings(0.7, far, 190, 220),
      new ShaderMaterial({
        transparent: true,
        uniforms: {
          time: { value: 0 },
          seen: { value: 0 },
          far: { value: far },
          sun: { value: sun.clone().normalize() },
          /** Where something hit the water: how wide the foam is and how strong. */
          foam: { value: 0 },
          foamWide: { value: 1 },
          /** A long body that floats: half its length, its thickness and direction. */
          body: { value: new Vector3(0, 0, 0) },
          deep: { value: new Color("#062338").convertLinearToSRGB() },
          shallow: { value: new Color("#1f6f86").convertLinearToSRGB() },
          horizon: { value: new Color("#5d8aa8").convertLinearToSRGB() },
          zenith: { value: new Color("#173f6c").convertLinearToSRGB() },
        },
        vertexShader: `
          uniform float time; varying vec3 vWorld; varying vec2 vFlat; varying float vHigh;
          void wave(vec2 way, float k, float high, vec2 p, inout float h, inout vec2 d) {
            float a = k * dot(way, p) - sqrt(9.81 * k) * time;
            h += high * sin(a);
          }
          void main() {
            vec2 p = position.xz; float h = 0.0; vec2 d = vec2(0.0);
            ${glWaves}
            h *= 1.0 - smoothstep(120.0, 420.0, length(p));
            vFlat = p; vHigh = h;
            vec4 world = modelMatrix * vec4(position.x, h, position.z, 1.0);
            vWorld = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }`,
        fragmentShader: `
          varying vec3 vWorld; varying vec2 vFlat; varying float vHigh;
          uniform float time, seen, far, foam, foamWide;
          uniform vec3 sun, deep, shallow, horizon, zenith, body;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          vec3 noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
            vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
            float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), e = hash(i + vec2(1, 1));
            float k = a - b - c + e;
            return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y,
              du * vec2(b - a + k * u.y, c - a + k * u.x));
          }
          void wave(vec2 way, float k, float high, vec2 p, inout float h, inout vec2 d) {
            float a = k * dot(way, p) - sqrt(9.81 * k) * time;
            // Real waves have sharp tops.
            d += way * high * k * cos(a) * (1.0 + 0.55 * sin(a));
          }
          void main() {
            vec2 p = vFlat; float h = 0.0; vec2 d = vec2(0.0);
            ${glWaves}
            vec3 eye = cameraPosition - vWorld;
            float away = length(eye);
            vec3 v = eye / away;
            float fine = exp(-away / 210.0);
            vec3 n1 = noise(p * 0.9 + vec2(time * 0.8, -time * 0.5));
            vec3 n2 = noise(p * 2.3 + vec2(-time * 0.9, time * 1.1) + 11.0);
            vec3 n3 = noise(p * 6.1 + vec2(time * 1.7, time * 0.9) + 31.0);
            d += (n1.yz * 0.10 + n2.yz * 0.085 * fine + n3.yz * 0.07 * fine * fine);
            // Rings that run out from a splash.
            float r = length(p);
            float ring = foam * 0.5 * sin(r * 2.6 - time * 5.0) * exp(-pow((r - foamWide) / (2.0 + foamWide * 0.4), 2.0));
            d += p / max(r, 0.4) * ring;
            d *= mix(1.0, 0.45, smoothstep(60.0, 900.0, away));
            vec3 n = normalize(vec3(-d.x, 1.0, -d.y));
            float face = max(dot(n, v), 0.0);
            float mirror = 0.02 + 0.98 * pow(1.0 - face, 5.0);
            vec3 back = reflect(-v, n);
            vec3 sky = mix(horizon, zenith, pow(clamp(back.y, 0.0, 1.0), 0.55));
            float shine = pow(max(dot(back, sun), 0.0), 420.0) * 5.0
              + pow(max(dot(back, sun), 0.0), 46.0) * 0.32;
            vec3 water = mix(deep, shallow, clamp(0.22 + vHigh * 0.55 + d.x * 0.35, 0.0, 1.0) * 0.55);
            vec3 colour = mix(water, sky, clamp(mirror, 0.0, 0.85)) + vec3(1.0, 0.93, 0.8) * shine;
            // Foam: around a splash, along a body that floats, and here and there on a top.
            float lace = noise(p * 1.7 + n1.yz * 0.5 + time * 0.12).x * 0.6 + noise(p * 5.3 - time * 0.2).x * 0.4;
            float white = foam * exp(-pow(r / foamWide, 4.0)) * smoothstep(0.42, 0.72, lace);
            white += foam * exp(-pow((r - foamWide) / (0.5 + foamWide * 0.12), 2.0)) * smoothstep(0.3, 0.62, lace);
            if (body.z > 0.0) {
              float side = length(max(abs(p - vec2(0.0, 0.0)) - vec2(body.x, 0.0), 0.0));
              white += body.z * exp(-pow(max(side - body.y * 0.55, 0.0) / 0.55, 2.0)) * smoothstep(0.35, 0.68, lace) * 0.9;
            }
            white += smoothstep(0.5, 0.72, vHigh + (lace - 0.5) * 0.5) * 0.5 * fine;
            colour = mix(colour, vec3(0.9, 0.95, 0.97), clamp(white, 0.0, 0.94));
            float haze = smoothstep(0.0, 1.0, away / far * 1.15);
            colour = mix(colour, horizon * 0.8, haze * 0.8);
            gl_FragColor = vec4(colour, seen * (1.0 - smoothstep(0.35, 0.92, haze)));
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  set({
    seen,
    seconds,
    foam = 0,
    foamWide = 1,
    body = [0, 0, 0],
  }: {
    seen: number;
    seconds: number;
    foam?: number;
    foamWide?: number;
    /** Half the length, the thickness, and how much foam. */
    body?: readonly [number, number, number];
  }) {
    this.mesh.visible = seen > 0.004;
    const { uniforms } = this.mesh.material;
    uniforms.seen.value = seen;
    uniforms.time.value = seconds;
    uniforms.foam.value = foam;
    uniforms.foamWide.value = foamWide;
    uniforms.body.value.set(...body);
  }
}
