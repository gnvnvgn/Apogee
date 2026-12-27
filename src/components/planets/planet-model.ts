import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  ImageBitmapLoader,
  LinearMipmapLinearFilter,
  Matrix3,
  Mesh,
  type Object3D,
  RepeatWrapping,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
} from "three";

export interface Layer {
  to: number;
  colour: string;
}

interface Look {
  /** Light that the air scatters along the edge, and how far it reaches. */
  air?: [colour: string, reach: number];
  /** A layer of clouds that can be taken away. */
  clouds?: true;
  night?: true;
  /** Inner and outer edge of the rings, in planet radii. */
  rings?: [number, number];
}

export const planetLooks: Record<string, Look> = {
  mercury: {},
  venus: { air: ["#ffd9a0", 0.05], clouds: true },
  earth: { air: ["#5fa8ff", 0.06], clouds: true, night: true },
  mars: { air: ["#e8a680", 0.025] },
  jupiter: { air: ["#e8c9a4", 0.018] },
  saturn: { air: ["#f0dcae", 0.018], rings: [74_658 / 60_268, 139_826 / 60_268] },
  uranus: { air: ["#b6f0f2", 0.03], rings: [41_000 / 25_559, 51_400 / 25_559] },
  neptune: { air: ["#7fb0ff", 0.035] },
};

/** Ten of the rings of Uranus: how far from the middle in km, and how clear we draw them. */
const uranusRings: [number, number][] = [
  [41_837, 0.3],
  [42_234, 0.3],
  [42_571, 0.3],
  [44_718, 0.5],
  [45_661, 0.5],
  [47_176, 0.35],
  [47_627, 0.45],
  [48_300, 0.45],
  [50_024, 0.2],
  [51_149, 1],
];

const RADIANS = Math.PI / 180;
const loader = new TextureLoader();
const rocky = ["mercury", "venus", "earth", "mars"];
const isRocky = (id: string) => rocky.includes(id);
/** Half the width of the hole in the surface, in degrees. */
const HOLE = 58;

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vLocal;
  uniform mat3 uTurn;
  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    // Before the planet turns around its axis: rings and the cut stay where they are.
    vLocal = uTurn * position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const surface = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vLocal;
  uniform sampler2D uMap;
  uniform sampler2D uClouds;
  uniform sampler2D uNight;
  uniform sampler2D uRings;
  uniform vec2 uRingEdges;
  uniform float uCover;
  uniform float uSolid;
  uniform float uDark;
  uniform float uDrift;
  uniform float uFill;
  uniform float uCut;
  uniform float uFloor;
  uniform float uShown;
  uniform vec3 uSun;
  uniform vec3 uSunLocal;
  uniform vec3 uAir;
  void main() {
    if (uCut > 0.0 && vLocal.y > uFloor && abs(atan(vLocal.x, vLocal.z)) < uCut) discard;
    vec3 normal = normalize(vNormalView);
    float lit = dot(normal, uSun);
    vec3 colour = texture2D(uMap, vUv).rgb;
    vec4 cloud = texture2D(uClouds, vec2(vUv.x + uDrift, vUv.y));
    // Clouds of Venus hide everything, those of Earth only where they are white.
    colour = mix(colour, mix(vec3(1.0), cloud.rgb, uSolid),
      uCover * mix(cloud.r, 1.0, uSolid));
    float shade = 1.0;
    if (uRingEdges.y > 0.0) {
      float away = -vLocal.y / uSunLocal.y;
      vec3 on = vLocal + uSunLocal * away;
      float place = (length(on.xz) - uRingEdges.x) / (uRingEdges.y - uRingEdges.x);
      if (away > 0.0 && place > 0.0 && place < 1.0)
        shade = 1.0 - 0.72 * texture2D(uRings, vec2(place, 0.5)).a;
    }
    float day = max(0.0, (lit + 0.05) / 1.05) * shade;
    vec3 seen = colour * (day * 1.18 + uFill);
    float evening = 1.0 - smoothstep(-0.18, 0.12, lit);
    seen += texture2D(uNight, vUv).rgb * uDark * evening * vec3(1.6, 1.25, 0.85);
    float edge = pow(1.0 - clamp(normal.z, 0.0, 1.0), 3.0);
    seen += uAir * edge * (0.02 + 0.75 * smoothstep(-0.25, 0.7, lit));
    gl_FragColor = vec4(seen * uShown, uShown);
    #include <colorspace_fragment>
  }
`;

const glow = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uAir;
  uniform vec3 uSun;
  uniform float uReach;
  uniform float uShown;
  void main() {
    vec2 at = (vUv - 0.5) * 3.0;
    float far = length(at);
    if (far < 0.985) discard;
    float side = smoothstep(-0.55, 0.9, dot(at / far, uSun.xy) + max(uSun.z, 0.0) * 0.4);
    float light = exp(-(far - 0.985) / uReach) * side * 0.55 * uShown;
    light *= smoothstep(1.5, 1.3, far);
    gl_FragColor = vec4(uAir * light, light);
    #include <colorspace_fragment>
  }
`;

const ring = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;
  uniform sampler2D uRings;
  uniform vec2 uRingEdges;
  uniform vec3 uSunLocal;
  uniform float uShown;
  uniform float uRingFade;
  void main() {
    float place = (length(vLocal.xz) - uRingEdges.x) / (uRingEdges.y - uRingEdges.x);
    vec4 ice = texture2D(uRings, vec2(clamp(place, 0.001, 0.999), 0.5));
    float toSun = dot(vLocal, uSunLocal);
    float beside = length(vLocal - uSunLocal * toSun);
    float shadow = toSun < 0.0 ? smoothstep(0.97, 1.02, beside) : 1.0;
    gl_FragColor = vec4(ice.rgb * (0.06 + 0.94 * shadow), ice.a * uShown * uRingFade);
    #include <colorspace_fragment>
  }
`;

/**
 * What we see where a piece is taken out. Every layer has its own colour, grain and heat, and
 * the light of the Sun falls into the hole: the walls cast shadows on each other.
 */
const inside = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalView;
  uniform vec3 uFacing;
  uniform vec2 uSpan;
  uniform vec2 uHole;
  uniform vec2 uOwnHole;
  uniform float uIsShell;
  uniform vec4 uTo;
  uniform vec3 uColours[4];
  uniform float uOn[4];
  uniform float uFluid;
  uniform float uSoft;
  uniform float uShown;
  uniform vec3 uSunLocal;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float rough(vec3 p) {
    float sum = 0.0;
    float size = 0.5;
    for (int i = 0; i < 6; i++) {
      sum += size * noise(p);
      p = p * 2.03 + 7.1;
      size *= 0.52;
    }
    return sum;
  }
  bool isOpen(vec3 p, vec2 hole) {
    return p.y > hole.y && abs(atan(p.x, p.z)) < hole.x;
  }
  void main() {
    float far = length(vLocal);
    if (uIsShell > 0.5) {
      if (isOpen(vLocal, uOwnHole)) discard;
    } else {
      if (far < uSpan.x || far > uSpan.y) discard;
      if (abs(uFacing.y) > 0.5) {
        if (abs(atan(vLocal.x, vLocal.z)) > uOwnHole.x) discard;
      } else if (vLocal.y < uOwnHole.y) discard;
    }
    // A hair further in, so that the skin of a layer has the colour of that layer.
    float deep = uIsShell > 0.5 ? far - 0.004 : far;
    vec3 grainAt = uFluid > 0.5 ? vLocal * vec3(4.0, 9.0, 4.0) : vLocal * 9.0;
    vec3 bent = grainAt + 1.6 * vec3(rough(grainAt * 0.5), rough(grainAt * 0.5 + 9.0), 0.0);
    float grain = rough(bent);
    // Borders between layers are not ruled with a compass.
    float edge = deep + (grain - 0.5) * (uFluid > 0.5 ? 0.05 : 0.012);
    vec3 colour = uColours[0];
    float on = uOn[0];
    for (int i = 0; i < 3; i++) {
      float past = smoothstep(uTo[i] - uSoft, uTo[i] + uSoft, edge);
      colour = mix(colour, uColours[i + 1], past);
      on = mix(on, uOn[i + 1], past);
    }
    float isCore = 1.0 - smoothstep(uTo[0] - uSoft, uTo[0] + uSoft, edge);

    // Rock and metal have bumps, a fluid only has slow swirls.
    vec3 normal = uIsShell > 0.5 ? normalize(vLocal) : uFacing;
    float slope = rough(bent + uSunLocal * 0.28) - grain;
    float bumps = (uFluid > 0.5 ? 0.5 : 2.3) * (1.0 - 0.85 * isCore);
    float lit = max(0.0, dot(normal, uSunLocal) - slope * bumps);

    // Walk towards the Sun. Where the planet is in the way, it is dark.
    float open = 1.0;
    float start = 0.014 + 0.03 * hash(vLocal * 91.7);
    for (int i = 0; i < 14; i++) {
      vec3 on3 = vLocal + normal * 0.012 + uSunLocal * (start + float(i) * 0.075);
      float r = length(on3);
      if (r > 1.0) break;
      if (r < uTo[0] || !isOpen(on3, uHole)) {
        open = min(open, 0.0);
        break;
      }
    }
    // Corners get less light from all around.
    float wall = uIsShell > 0.5
      ? 1.0
      : smoothstep(0.0, 0.3, length(vLocal.xz)) *
        (abs(uFacing.y) > 0.5 ? 1.0 : smoothstep(0.0, 0.25, vLocal.y - uOwnHole.y));
    float corner = 0.5 + 0.5 * wall;

    // Metal is one mass: only a fine grain, and darker where it curves away.
    float fine = rough(vLocal * 34.0);
    float dark = uFluid > 0.5 ? 0.86 + 0.28 * grain : 0.45 + 1.1 * grain;
    dark = mix(dark, 0.62 + 0.5 * fine + 0.25 * (grain - 0.5), isCore);
    vec3 rock = colour * dark;
    vec3 seen = rock * (0.2 * corner + 1.15 * lit * open);

    // It is hottest in the middle. The heat shows as a glow that fades outwards.
    float heat = exp(-max(0.0, deep - uTo[0]) * (uFluid > 0.5 ? 5.0 : 6.5));
    vec3 hot = mix(vec3(0.95, 0.2, 0.03), vec3(1.0, 0.72, 0.36), isCore);
    float veins = uFluid > 0.5 ? 0.6 : 0.35 + 1.3 * smoothstep(0.42, 0.7, grain);
    float round = pow(max(0.0, normalize(vNormalView).z), 0.8);
    veins = mix(veins, (0.35 + 0.5 * fine) * (0.2 + 0.7 * round), isCore);
    seen += mix(hot, colour, 0.45) * heat * veins * mix(0.34, 0.5, isCore);

    float grey = dot(seen, vec3(0.3, 0.6, 0.1));
    seen = mix(mix(vec3(grey), seen, 0.9) * 0.55, seen * 1.1, on);
    gl_FragColor = vec4(seen * uShown, uShown);
    #include <colorspace_fragment>
  }
`;

const nothing = () => {
  const texture = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  texture.needsUpdate = true;
  return texture;
};

function uranusTexture() {
  const [inner, outer] = [41_000, 51_400];
  const data = new Uint8Array(2048 * 4).fill(205);
  for (let i = 0; i < 2048; i++) {
    const km = inner + ((outer - inner) * i) / 2047;
    let clear = 0;
    for (const [at, strength] of uranusRings) {
      clear = Math.max(clear, strength * Math.exp(-(((km - at) / 130) ** 2)));
    }
    data[i * 4 + 3] = clear * 230;
  }
  const texture = new DataTexture(data, 2048, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export interface Pose {
  /** The middle in the picture and the radius, in the units of the camera. */
  x: number;
  y: number;
  radius: number;
  /** The place on the map that faces us. */
  longitude: number;
  latitude: number;
  /** Degrees the axis leans to the right. */
  tilt: number;
  /** Degrees the axis turns towards us. It shows the rings of a planet on its side. */
  yaw?: number;
  /** From where the light comes. */
  sun: readonly [number, number, number];
}

/** One planet of radius 1, with its clouds, lights, air and rings. */
export class PlanetModel {
  readonly group = new Group();
  private upright = new Group();
  private ball: Mesh;
  private uniforms;
  private inner?: Group;
  /** The hole in each layer: half its width, and where its floor lies. */
  private holes: { value: Vector2; share: number; floor: number }[] = [];
  private walls: { mesh: Mesh; side: number; hole: Vector2; facing: Vector3 }[] = [];
  private ringEdges: [number, number];

  constructor(
    readonly id: string,
    private onLoad: () => void,
  ) {
    const look = planetLooks[id];
    this.ringEdges = look.rings ?? [0, 0];
    const empty = nothing();
    this.uniforms = {
      uMap: { value: empty as Texture },
      uClouds: { value: empty as Texture },
      uNight: { value: empty as Texture },
      uRings: { value: empty as Texture },
      uRingEdges: { value: this.ringEdges },
      uTurn: { value: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
      uCover: { value: look.clouds ? 1 : 0 },
      uSolid: { value: id === "venus" ? 1 : 0 },
      uDark: { value: look.night ? 0.8 : 0 },
      uDrift: { value: 0 },
      uFill: { value: 0.007 },
      uCut: { value: 0 },
      uFloor: { value: 0 },
      uHole: { value: new Vector2(0, 0) },
      uFluid: { value: isRocky(id) ? 0 : 1 },
      uShown: { value: 0 },
      uSun: { value: new Vector3() },
      uSunLocal: { value: new Vector3() },
      uAir: { value: new Color(look.air?.[0] ?? "#000000") },
      uReach: { value: look.air?.[1] ?? 1 },
      uTo: { value: new Vector4(1, 2, 2, 2) },
      uColours: { value: [] as Color[] },
      uOn: { value: [1, 1, 1, 1] },
      uSoft: { value: 0.004 },
      uRingFade: { value: 1 },
    };
    const material = (fragmentShader: string, more = {}) =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader,
        uniforms: this.uniforms,
        ...more,
      });

    this.ball = new Mesh(new SphereGeometry(1, 192, 96), material(surface));
    this.upright.add(this.ball);
    if (look.air) {
      const air = new Mesh(
        new PlaneGeometry(3, 3),
        material(glow, {
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      );
      air.position.z = -1.2;
      air.renderOrder = -1;
      this.group.add(air);
    }
    if (look.rings) {
      const disc = new Mesh(
        new RingGeometry(...look.rings, 256).rotateX(-Math.PI / 2),
        // This one does not turn with the ball, so it needs no turning back.
        new ShaderMaterial({
          vertexShader: vertex.replace("uTurn * position", "position"),
          fragmentShader: ring,
          uniforms: this.uniforms,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
        }),
      );
      disc.renderOrder = 2;
      this.upright.add(disc);
    }
    this.group.add(this.upright);
  }

  /** Something that leans with the axis but does not turn. */
  addUpright(thing: Object3D) {
    this.upright.add(thing);
  }

  /** The maps in one size, and again when a finer one is ready. */
  load(size: number, isRough = false) {
    const look = planetLooks[this.id];
    const small = Math.min(size, 2048);
    const show = (texture: Texture, uniform: { value: Texture }) => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 16;
      texture.wrapS = RepeatWrapping;
      texture.needsUpdate = true;
      uniform.value.dispose();
      uniform.value = texture;
      if (uniform === this.uniforms.uMap) this.uniforms.uShown.value = 1;
      this.onLoad();
    };
    const take = (name: string, uniform: { value: Texture }) =>
      loader.load(`/planets/${name}.webp`, (texture) => show(texture, uniform));
    if (size === 8192) {
      if (!isRocky(this.id)) return;
      // Unpacked next to the page, because this one is large.
      new ImageBitmapLoader()
        .setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" })
        .load(`/planets/${this.id}-8192.webp`, (image) => {
          if (this.isOver) return image.close();
          const texture = new Texture(image);
          texture.flipY = false;
          show(texture, this.uniforms.uMap);
        });
      return;
    }
    const { uMap, uClouds, uNight, uRings } = this.uniforms;
    const only2k = this.id === "uranus" || this.id === "neptune";
    take(`${this.id}-${only2k ? small : size}`, uMap);
    if (look.clouds) take(`${this.id}-clouds-${small}`, uClouds);
    if (look.night) take(`${this.id}-night-${small}`, uNight);
    if (this.id === "saturn" && !isRough) take("saturn-rings", uRings);
    if (this.id === "uranus") uRings.value = uranusTexture();
  }

  /** Everything below the surface, to show when the planet opens. */
  fill(layers: readonly Layer[], isSoft: boolean) {
    const { uTo, uColours, uSoft } = this.uniforms;
    // A crust of a few pixels would not show.
    const edges = layers.map(({ to }, i) =>
      i === layers.length - 2 ? Math.min(to, 0.975) : to,
    );
    uTo.value.fromArray([...edges.slice(0, -1), 2, 2, 2].slice(0, 4));
    uColours.value = [0, 1, 2, 3].map(
      (i) => new Color(layers[Math.min(i, layers.length - 1)].colour),
    );
    uSoft.value = isSoft ? 0.03 : 0.004;
    this.inner = new Group();
    const { uHole, ...shared } = this.uniforms;
    const paint = (hole: Vector2, more: Record<string, unknown>) =>
      new ShaderMaterial({
        vertexShader: vertex
          .replace("uniform mat3 uTurn;", "uniform mat3 uPlace;\n  uniform float uDrop;")
          .replace("uTurn * position", "uPlace * position + vec3(0.0, uDrop, 0.0)"),
        fragmentShader: inside,
        uniforms: {
          ...shared,
          uHole,
          uOwnHole: { value: hole },
          uIsShell: { value: 0 },
          uSpan: { value: new Vector2(0, 1) },
          uFacing: { value: new Vector3(0, 1, 0) },
          uPlace: { value: new Matrix3() },
          uDrop: { value: 0 },
          ...more,
        },
        side: DoubleSide,
      });
    layers.forEach((_, i) => {
      const isCore = i === 0;
      const isTop = i === layers.length - 1;
      // Deeper layers have a slightly smaller hole, so their outside shows as well.
      const back = layers.length - 1 - i;
      const hole = new Vector2();
      this.holes.push({ value: hole, share: 1 - back * 0.13, floor: back * 0.035 });
      if (!isTop) {
        const ball = paint(isCore ? new Vector2(0, 9) : hole, { uIsShell: { value: 1 } });
        this.inner!.add(new Mesh(new SphereGeometry(edges[i], 128, 96), ball));
      }
      if (isCore) return;
      const span = new Vector2(edges[i - 1] - 0.01, isTop ? 0.9995 : edges[i]);
      for (const side of [-1, 1, 0]) {
        const facing = new Vector3(0, 1, 0);
        const place = new Matrix3();
        const material = paint(hole, {
          uSpan: { value: span },
          uFacing: { value: facing },
          uPlace: { value: place },
        });
        const mesh = new Mesh(
          side
            ? new CircleGeometry(1, 128, -Math.PI / 2, Math.PI)
            : new CircleGeometry(1, 128).rotateX(-Math.PI / 2),
          material,
        );
        this.walls.push({ mesh, side, hole, facing });
        this.inner!.add(mesh);
      }
    });
    this.inner.visible = false;
    this.upright.add(this.inner);
  }

  /** 0 is whole, 1 is open. `on` says how clear each layer shows. */
  open(share: number, on: readonly number[]) {
    this.uniforms.uCut.value = share * HOLE * RADIANS;
    this.uniforms.uHole.value.set(share * HOLE * RADIANS, 0);
    // The rings would run through the picture of the inside.
    this.uniforms.uRingFade.value = 1 - 0.8 * share;
    for (let i = 0; i < 4; i++) {
      this.uniforms.uOn.value[i] = on[Math.min(i, on.length - 1)] ?? 1;
    }
    if (!this.inner) return;
    this.inner.visible = share > 0.001;
    this.holes.forEach(({ value, share: part, floor }) =>
      value.set(share * HOLE * part * RADIANS, floor),
    );
    for (const { mesh, side, hole, facing } of this.walls) {
      if (!side) {
        mesh.position.y = hole.y - 0.001;
        continue;
      }
      // Just inside the hole, so no gap shows along the edge.
      const angle = side * (hole.x + 0.004);
      mesh.rotation.y = angle - Math.PI / 2;
      facing.set(-side * Math.cos(angle), 0, side * Math.sin(angle));
    }
    this.inner.updateMatrixWorld();
    for (const { mesh } of this.walls) {
      const material = mesh.material as ShaderMaterial;
      mesh.updateMatrix();
      (material.uniforms.uPlace.value as Matrix3).setFromMatrix4(mesh.matrix);
      material.uniforms.uDrop.value = mesh.position.y;
    }
  }

  /** Where a place on the map is now, in the units of the camera, and how much it faces us. */
  spot(longitude: number, latitude: number) {
    const [around, up] = [(longitude + 180) * RADIANS, latitude * RADIANS];
    const at = new Vector3(
      -Math.cos(around) * Math.cos(up),
      Math.sin(up),
      Math.sin(around) * Math.cos(up),
    )
      .applyAxisAngle(new Vector3(0, 1, 0), this.ball.rotation.y)
      .applyQuaternion(this.upright.quaternion);
    const { position, scale } = this.group;
    return {
      x: position.x + at.x * scale.x,
      y: position.y + at.y * scale.x,
      facing: at.z,
    };
  }

  /** How much of the clouds and the city lights show. */
  dress(clouds: number, lights: number, drift: number) {
    const look = planetLooks[this.id];
    this.uniforms.uCover.value = look.clouds ? clouds : 0;
    this.uniforms.uDark.value = look.night ? lights : 0;
    this.uniforms.uDrift.value = drift;
  }

  pose({ x, y, radius, longitude, latitude, tilt, yaw = 0, sun }: Pose) {
    this.group.position.set(x, y, 0);
    this.group.scale.setScalar(radius);
    this.upright.quaternion
      .setFromAxisAngle(new Vector3(0, 1, 0), -yaw * RADIANS)
      .multiply(
        new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), latitude * RADIANS),
      )
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -tilt * RADIANS));
    const turn = -Math.PI / 2 - longitude * RADIANS;
    this.ball.rotation.y = turn;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    this.uniforms.uTurn.value = [c, 0, -s, 0, 1, 0, s, 0, c];
    const light = new Vector3(...sun).normalize();
    this.uniforms.uSun.value.copy(light);
    this.uniforms.uSunLocal.value
      .copy(light)
      .applyQuaternion(this.upright.quaternion.clone().invert());
    if (Math.abs(this.uniforms.uSunLocal.value.y) < 0.01) {
      this.uniforms.uSunLocal.value.y = 0.01;
    }
  }

  private isOver = false;

  dispose() {
    this.isOver = true;
    for (const { value } of Object.values(this.uniforms)) {
      if (value && typeof value === "object" && "isTexture" in value) value.dispose();
    }
    this.group.traverse((thing) => {
      if (!(thing instanceof Mesh)) return;
      thing.geometry.dispose();
      thing.material.dispose();
    });
  }
}
