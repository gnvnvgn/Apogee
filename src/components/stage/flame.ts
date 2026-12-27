import {
  BoxGeometry,
  BackSide,
  Color,
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";

/** What a flame looks like depends on what burns. */
const fuels = {
  /** Kerosene: bright yellow with a sooty orange edge. */
  kerosene: {
    colours: ["#fff0c8", "#ff9d2e", "#e2400c"],
    glow: 3,
    diamonds: 0.5,
    body: 0.62,
  },
  /** Methane: blue and violet, with little soot. */
  methane: {
    colours: ["#f1f3ff", "#9fa2ff", "#6b4fd0"],
    glow: 1.7,
    diamonds: 1.1,
    body: 0.35,
  },
  /** Hydrogen: hot steam that hardly gives light. */
  hydrogen: {
    colours: ["#eff7ff", "#8fbcff", "#4668d8"],
    glow: 1.05,
    diamonds: 0.8,
    body: 0.2,
  },
  /** Solid fuel: white hot, and thick with burning metal dust. */
  solid: {
    colours: ["#fffdf2", "#ffcf7d", "#e2742c"],
    glow: 4.4,
    diamonds: 0,
    body: 0.9,
  },
  /** The two liquids of a lander: a faint, clear flame. */
  faint: {
    colours: ["#fff1ea", "#e7a9a0", "#8a5a86"],
    glow: 0.5,
    diamonds: 0.3,
    body: 0.12,
  },
} as const;

export type Fuel = keyof typeof fuels;

interface FlameOptions {
  fuel: Fuel;
  /** From the middle to the edge of all nozzles together, in metres. */
  radius: number;
  long: number;
  /** Separate jets right below the engines: how many in a circle, how far out, how wide. */
  jets?: { count: number; ring: number; size: number; middle?: boolean };
  /** The first metres of an F-1 flame are dark: cooler gas lies around it. */
  sleeve?: number;
}

const GROW = 0.75;
const FAN = 3.4;

/**
 * A flame made of glowing gas, not of a surface. For every pixel the light of all the gas
 * behind it is added up. It hangs down from its own origin.
 */
export class Flame {
  readonly mesh: Mesh<BoxGeometry, ShaderMaterial>;
  private long: number;

  constructor({ fuel, radius, long, jets, sleeve = 0 }: FlameOptions) {
    const { colours, glow, diamonds, body } = fuels[fuel];
    this.long = long;
    const [core, middle, edge] = colours.map((colour) => ({
      value: new Color(colour).convertLinearToSRGB(),
    }));
    this.mesh = new Mesh(
      new BoxGeometry(2, 1, 2).translate(0, -0.5, 0),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          core,
          middle,
          edge,
          glow: { value: glow },
          diamonds: { value: diamonds },
          body: { value: body },
          radius: { value: radius },
          reach: { value: long },
          size: { value: new Vector3(1, 1, 1) },
          power: { value: 0 },
          time: { value: 0 },
          spread: { value: 0 },
          sleeve: { value: sleeve },
          count: { value: jets?.count ?? 0 },
          ring: { value: jets?.ring ?? 0 },
          nozzle: { value: jets?.size ?? radius },
          centre: { value: jets?.middle ? 1 : 0 },
        },
        vertexShader: `
          uniform vec3 size; varying vec3 vAt; varying vec3 vEye;
          void main() {
            vAt = position * size;
            vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vAt; varying vec3 vEye;
          uniform vec3 core, middle, edge, size;
          uniform float glow, diamonds, body, radius, reach, power, time, spread, sleeve;
          uniform float count, ring, nozzle, centre;
          float hash(vec3 p) {
            p = fract(p * 0.3183099 + 0.1); p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float noise(vec3 p) {
            vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
          }
          void main() {
            vec3 way = normalize(vAt - vEye);
            // Where the line of sight goes into the box around the flame, and out again.
            vec3 low = vec3(-size.x, -size.y, -size.z), high = vec3(size.x, 0.0, size.z);
            vec3 a = (low - vEye) / way, b = (high - vEye) / way;
            vec3 near3 = min(a, b);
            float from = max(max(near3.x, near3.y), max(near3.z, 0.0));
            float to = distance(vAt, vEye);
            // Only the part close to the middle line can glow.
            float side = dot(way.xz, way.xz);
            float nearest = -dot(vEye.xz, way.xz) / max(side, 0.0001);
            float below = clamp(-(vEye.y + way.y * nearest) / reach, 0.0, 1.0);
            float half_ = 2.0 * radius * (1.0 + ${GROW.toFixed(2)} * below + spread * ${FAN.toFixed(2)} * (1.0 - exp(-below * 4.0))) / sqrt(max(side, 0.0001));
            if (side > 0.35) { from = max(from, nearest - half_); to = min(to, nearest + half_); }
            if (to <= from) discard;
            const int STEPS = 24;
            float pace = (to - from) / float(STEPS);
            float at = from + pace * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            vec3 light = vec3(0.0);
            float clear = 1.0;
            float gap = 2.6 * nozzle * (1.0 + spread * 3.0);
            for (int i = 0; i < STEPS; i++) {
              vec3 p = vEye + way * at;
              at += pace;
              float down = -p.y;
              float share = down / reach;
              if (share < 0.0 || share > 1.0) continue;
              float r = length(p.xz);
              float wide = radius * (mix(1.0, 0.86, smoothstep(0.0, 0.06, share)) + ${GROW.toFixed(2)} * share
                + spread * ${FAN.toFixed(2)} * (1.0 - exp(-share * 4.0)));
              vec3 q = vec3(p.x, p.y + time * radius * 15.0, p.z) * (1.25 / radius);
              q.y *= 0.62;
              float curl = noise(q) * 0.62 + noise(q * 2.4 + 7.0) * 0.38 - 0.5;
              float rough = 0.14 + 1.25 * share * (1.0 - 0.55 * spread);
              float off = r / wide + curl * rough;
              float mass = exp(-off * off * 2.6);
              // Close to the engines every nozzle still has its own jet.
              if (count > 0.5) {
                float slice = 6.2831853 / count;
                float turn = mod(atan(p.z, p.x) - 0.7853982 + slice * 0.5, slice) - slice * 0.5;
                float d = length(vec2(cos(turn) * r - ring, sin(turn) * r));
                if (centre > 0.5) d = min(d, r);
                float own = exp(-d * d / (nozzle * nozzle) * (3.0 - 1.6 * min(1.0, down / radius)));
                mass = mix(own, mass, smoothstep(0.2, 2.6, down / radius));
              }
              float fade = pow(1.0 - share, 1.5) * smoothstep(0.0, 0.01, share);
              float heat = clamp(mass * (1.25 - share * 1.25) + curl * 0.42 * share, 0.0, 1.0);
              vec3 colour = mix(edge, middle, smoothstep(0.08, 0.5, heat));
              colour = mix(colour, core, smoothstep(0.45, 0.92, heat));
              float bright = glow * (0.35 + 1.5 * heat * heat);
              // Bright knots where the gas is squeezed together again and again.
              float knot = pow(0.5 + 0.5 * cos(6.2831853 * down / gap), 5.0) * exp(-down / (gap * 4.5));
              float inside = r / (wide * 0.42);
              bright += diamonds * 5.0 * knot * exp(-inside * inside) * pow(1.0 - 0.92 * spread, 2.0);
              if (sleeve > 0.0) {
                float dark = 1.0 - smoothstep(0.55, 1.0, down / sleeve + curl * 0.35);
                bright *= 1.0 - 0.78 * dark;
                colour = mix(colour, edge * 0.75, 0.7 * dark);
              }
              bright *= mix(1.0, 0.42, spread);
              float dense = mass * fade * power * pace / radius;
              light += clear * colour * bright * dense;
              clear *= exp(-dense * body * 2.2);
            }
            light = 1.0 - exp(-light * 1.25);
            // Over a bright sky the fire hides what is behind it, or it would look grey.
            float solid = max(1.0 - clear, 0.92 * max(light.r, max(light.g, light.b)));
            if (solid < 0.003) discard;
            gl_FragColor = vec4(light, clamp(solid, 0.0, 1.0));
          }`,
      }),
    );
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  /**
   * `power` runs from 0 to 1. `spread` is how far the gas fans out: 0 near the ground, 1 in
   * space. `reach` changes the length, for example just above the ground.
   */
  burn(power: number, seconds: number, spread = 0, reach = 1) {
    const { mesh } = this;
    mesh.visible = power > 0.004;
    if (!mesh.visible) return;
    const { uniforms } = mesh.material;
    const flicker = 0.95 + 0.05 * Math.sin(seconds * 31) * Math.sin(seconds * 19.3 + 1);
    const long = this.long * reach * (0.3 + 0.7 * power) * (1 + 0.25 * spread) * flicker;
    const wide = uniforms.radius.value * (1.1 + GROW + spread * FAN) * 1.35;
    uniforms.power.value = Math.min(1, power * 1.4) * flicker;
    uniforms.time.value = seconds % 600;
    uniforms.spread.value = spread;
    uniforms.reach.value = long;
    uniforms.size.value.set(wide, long, wide);
  }
}
