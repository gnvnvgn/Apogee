import {
  AdditiveBlending,
  Color,
  DoubleSide,
  LatheGeometry,
  Mesh,
  NormalBlending,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
} from "three";

const noise = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

export type Glow = Mesh<LatheGeometry | SphereGeometry, ShaderMaterial>;

/**
 * Hot gas that streams down from y = 0, one unit long and wide. It is brightest where we look
 * through most of it, so it has no hard edge. `power` runs from 0 to 1.
 */
export function makePlume(
  inner: string,
  outer: string,
  { flare = 1.5, soft = 2, solid = false } = {},
): Glow {
  const profile = Array.from({ length: 28 }, (_, i) => {
    const share = i / 27;
    const wide = 0.5 * (1 + (flare - 1) * Math.sin(Math.min(share * 2.2, 1) * 1.57));
    return new Vector2(wide * (1 - share ** 3 * 0.75), -share);
  });
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: solid ? NormalBlending : AdditiveBlending,
    uniforms: {
      inner: { value: new Color(inner) },
      outer: { value: new Color(outer) },
      power: { value: 0 },
      time: { value: 0 },
      soft: { value: soft },
      spread: { value: 0 },
    },
    vertexShader: `varying vec3 n; varying vec3 v; varying vec2 at; uniform float spread;
      void main() { at = uv; vec3 o = position;
        // In thin air the gas fans out right behind the nozzle.
        o.xz *= 1.0 + spread * (1.0 - exp(-uv.y * 5.0));
        vec3 out_ = normal + vec3(0.0, 2.5 * spread * exp(-uv.y * 5.0), 0.0);
        vec4 p = modelViewMatrix * vec4(o, 1.0);
        n = normalize(normalMatrix * out_); v = normalize(-p.xyz);
        gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v; varying vec2 at;
      uniform vec3 inner; uniform vec3 outer; uniform float power; uniform float time; uniform float soft;
      ${noise}
      void main() {
        float face = abs(dot(normalize(n), v));
        float along = at.y;
        float streak = noise(vec2(at.x * 26.0, along * 5.0 - time * 9.0));
        float puff = noise(vec2(at.x * 9.0, along * 11.0 - time * 14.0));
        float body = pow(face, soft) * pow(1.0 - along, 1.35);
        float a = body * (0.62 + 0.38 * streak) * (0.8 + 0.3 * puff) * power;
        a *= smoothstep(0.0, 0.03, along);
        vec3 c = mix(outer, inner, clamp(pow(face, 2.2) * (1.35 - along * 1.5), 0.0, 1.0));
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
      }`,
  });
  return new Mesh(new LatheGeometry(profile, 40), material);
}

/**
 * The cloud that forms around a rocket near the speed of sound: a thin veil of drops that
 * widens behind the nose and dissolves again. One unit wide and long, from y = 0 down.
 */
export function makeVapour(): Glow {
  const profile = Array.from({ length: 40 }, (_, i) => {
    const share = i / 39;
    return new Vector2(0.1 + 0.4 * share ** 0.7, -share);
  });
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { power: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 v; varying vec2 at;
      void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.0);
        n = normalize(normalMatrix * normal); v = normalize(-p.xyz);
        gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v; varying vec2 at;
      uniform float power; uniform float time;
      ${noise}
      void main() {
        float edge = 1.0 - abs(dot(normalize(n), v));
        float wisp = noise(vec2(at.x * 34.0, at.y * 4.0 - time * 7.0)) * 0.6
          + noise(vec2(at.x * 90.0, at.y * 9.0 - time * 11.0)) * 0.4;
        float along = smoothstep(0.1, 0.5, at.y) * pow(1.0 - smoothstep(0.55, 1.0, at.y + (wisp - 0.5) * 0.3), 1.3);
        float a = along * (0.16 + 0.55 * edge * edge) * (0.35 + 0.9 * wisp) * power;
        gl_FragColor = vec4(vec3(0.93, 0.96, 1.0), clamp(a, 0.0, 0.85));
      }`,
  });
  return new Mesh(new LatheGeometry(profile, 72), material);
}

/** Glowing air around the belly on the way back. It lies like a cushion before the ship. */
export function makeCushion(): Glow {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { power: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 v; varying vec3 o;
      void main() { o = position; vec4 p = modelViewMatrix * vec4(position, 1.0);
        n = normalize(normalMatrix * normal); v = normalize(-p.xyz);
        gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v; varying vec3 o;
      uniform float power; uniform float time;
      ${noise}
      void main() {
        float face = abs(dot(normalize(n), v));
        float front = smoothstep(0.25, -0.75, o.z);
        float a = front * 0.72 * smoothstep(0.0, 0.75, face);
        a *= 0.8 + 0.35 * noise(vec2(o.x * 7.0, o.y * 9.0 + time * 6.0));
        vec3 c = mix(vec3(1.0, 0.24, 0.12), vec3(1.0, 0.72, 0.5), pow(front, 3.0));
        gl_FragColor = vec4(c, clamp(a * power, 0.0, 1.0));
      }`,
  });
  return new Mesh(new SphereGeometry(1, 64, 48), material);
}

/** `spread` is how far the gas fans out: 0 in thick air. */
export function burn(glow: Glow, power: number, time: number, spread = 0) {
  glow.visible = power > 0.004;
  glow.material.uniforms.power.value = power;
  glow.material.uniforms.time.value = time;
  if (glow.material.uniforms.spread) glow.material.uniforms.spread.value = spread;
}
