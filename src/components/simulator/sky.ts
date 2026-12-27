import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix3,
  Mesh,
  type PerspectiveCamera,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import { EARTH } from "@/lib/simulator/flight";

/** The launch site on the coast of Florida. */
const PAD = { latitude: 28.5, longitude: -80.6 };

const vertex = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

/**
 * Earth, its air and its clouds, worked out for every point of the picture. All lengths are
 * in kilometres, as seen from the camera: x is east, y is up and z is south.
 */
const fragment = /* glsl */ `
  varying vec2 vAt;
  uniform vec2 uWide;
  uniform vec2 uShift;
  uniform mat3 uLook;
  uniform mat3 uToMap;
  uniform float uHeight;
  uniform float uEast;
  uniform vec2 uAside;
  uniform vec3 uSun;
  uniform float uTime;
  uniform float uDay;
  uniform sampler2D uEarth;
  uniform sampler2D uCloudMap;
  const float R = 6371.0;
  const float CLOUDS = 2.4;
  const vec3 BLUE = vec3(0.0058, 0.0135, 0.0331);
  const float HAZE = 0.0035;
  const vec3 OZONE = vec3(0.012, 0.042, 0.001);

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float rough(vec2 p) {
    float sum = 0.0;
    float size = 0.5;
    for (int i = 0; i < 6; i++) {
      sum += size * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7;
      size *= 0.5;
    }
    return sum;
  }
  // How far along the ray it meets a ball that is "above" km higher than the ground.
  vec2 meet(float up, float above) {
    float b = (R + uHeight) * up;
    float c = (uHeight - above) * (2.0 * R + uHeight + above);
    float d = b * b - c;
    if (d < 0.0) return vec2(-1.0);
    float root = sqrt(d);
    // Written so that nothing is lost for a camera close to the ground.
    float q = b > 0.0 ? -b - root : -b + root;
    float one = q;
    float two = c / q;
    return vec2(min(one, two), max(one, two));
  }
  vec2 mapAt(vec3 ball) {
    vec3 on = uToMap * ball;
    return vec2(atan(on.y, on.x) / 6.2831853 + 0.5, asin(clamp(on.z, -1.0, 1.0)) / 3.14159265 + 0.5);
  }
  vec3 sampleMap(sampler2D map, vec2 at, float t) {
    // The seam of the map is far away from here, so plain mip levels will do.
    return texture2D(map, at).rgb;
  }
  float cloudsAt(vec2 place, vec2 map, float t) {
    float near = rough(place * 0.42 + uTime * 0.002);
    near = smoothstep(0.52, 0.78, near + 0.12 * (rough(place * 0.07 + 5.0) - 0.4));
    float far = texture2D(uCloudMap, map).r;
    float detail = rough(place * 0.11);
    far = smoothstep(0.1, 0.95, far * (0.7 + 0.75 * detail));
    return mix(near * 0.85, far, smoothstep(12.0, 70.0, uHeight + t * 0.12));
  }
  vec3 landAt(vec2 place, float t, out float water) {
    float coast = place.x - 0.62 - 0.5 * (noise(place.yy * 0.35 + 2.0) - 0.5) - 0.12 * (noise(place.yy * 2.1) - 0.5);
    float lagoon = smoothstep(0.6, 0.64, rough(place * 0.23 + 11.0) - 0.05 * smoothstep(-1.0, 0.6, place.x));
    lagoon *= smoothstep(-0.5, -1.4, place.x);
    float grass = rough(place * 7.0);
    float woods = smoothstep(0.42, 0.62, rough(place * 1.7 + 4.0));
    vec3 land = mix(vec3(0.17, 0.17, 0.085), vec3(0.055, 0.085, 0.04), woods);
    land *= 0.55 + 0.9 * grass;
    // Close by you see tufts and bare spots.
    float close = smoothstep(0.9, 0.08, t);
    if (close > 0.0) {
      float tuft = rough(place * 190.0);
      float worn = smoothstep(0.55, 0.75, rough(place * 34.0 + 8.0));
      vec3 turf = mix(land * vec3(0.95, 1.12, 0.85), vec3(0.2, 0.175, 0.11), worn * 0.45);
      land = mix(land, turf * (0.45 + 1.15 * tuft), close);
    }
    land = mix(land, vec3(0.32, 0.29, 0.22), 0.4 * smoothstep(0.62, 0.72, rough(place * 0.9 + 20.0)));
    float beach = smoothstep(-0.05, -0.012, coast);
    land = mix(land, vec3(0.56, 0.5, 0.39), beach);
    float sea = smoothstep(-0.006, 0.004, coast);
    water = max(sea, lagoon);
    vec3 deep = mix(vec3(0.03, 0.11, 0.13), vec3(0.008, 0.035, 0.07), smoothstep(0.0, 1.6, coast));
    deep = mix(deep, vec3(0.03, 0.06, 0.055), lagoon * (1.0 - sea));
    float foam = smoothstep(0.03, 0.0, abs(coast - 0.012 - 0.01 * noise(vec2(place.y * 6.0, uTime * 0.12))));
    vec3 colour = mix(land, deep, water);
    return mix(colour, vec3(0.75), foam * 0.6 * smoothstep(12.0, 1.0, t));
  }
  void main() {
    vec3 ray = normalize(uLook * vec3((vAt + uShift) * uWide, -1.0));
    vec2 ground = meet(ray.y, 0.0);
    vec2 air = meet(ray.y, 70.0);
    bool hits = ground.x > 0.0;
    vec3 behind = vec3(0.0);
    float end = max(air.y, 0.0);
    float from = max(air.x, 0.0);

    if (hits) {
      float t = ground.x;
      end = t;
      vec3 ball = normalize(vec3(ray.x * t, R + uHeight + ray.y * t, ray.z * t));
      vec2 place = vec2(ray.x, ray.z) * t + vec2(uEast, 0.0) + uAside;
      vec2 map = mapAt(ball);
      float water;
      vec3 close = landAt(place, t, water);
      vec3 far = pow(sampleMap(uEarth, map, t), vec3(1.25));
      float isBlue = smoothstep(0.0, 0.12, far.b - max(far.r, far.g * 0.9));
      far = mix(far, vec3(0.006, 0.028, 0.062) + far * 0.18, isBlue);
      far *= 0.85 + 0.3 * rough(place * 0.35);
      float away = smoothstep(9.0, 55.0, t + uHeight * 0.7);
      vec3 colour = mix(close, far, away);
      water = mix(water, isBlue, away);
      float lit = max(0.0, dot(ball, uSun));
      // Waves catch the Sun: many small mirrors that point almost the same way.
      vec2 ripple = vec2(noise(place * 60.0 + uTime * 0.5), noise(place * 60.0 + 40.0 - uTime * 0.5)) - 0.5;
      ripple += 0.6 * (vec2(noise(place * 9.0), noise(place * 9.0 + 9.0)) - 0.5);
      vec3 wave = normalize(ball + vec3(ripple.x, 0.0, ripple.y) * 0.16 * mix(1.0, 0.5, away));
      float shine = pow(max(0.0, dot(reflect(ray, wave), uSun)), mix(120.0, 60.0, away));
      float slant = pow(1.0 - max(0.0, dot(-ray, ball)), 5.0);
      vec3 mirror = vec3(0.16, 0.24, 0.36) * slant * 0.6 + vec3(1.0, 0.82, 0.6) * shine * 1.3;
      behind = colour * (lit * 3.0 + mix(0.035, 0.35, uDay)) + water * mirror * mix(0.03, 1.0, uDay);
    } else {
      // Stars, and the Sun itself.
      vec2 cell = vec2(atan(ray.x, ray.z) * 160.0, asin(clamp(ray.y, -1.0, 1.0)) * 160.0);
      vec2 id = floor(cell);
      float star = hash(id + 7.0);
      vec2 spot = fract(cell) - 0.5 - 0.6 * (vec2(hash(id + 1.0), hash(id + 2.0)) - 0.5);
      behind += vec3(0.85, 0.92, 1.0) * step(0.965, star) * (star - 0.96) * 14.0 * max(smoothstep(22.0, 70.0, uHeight), 0.7 * (1.0 - uDay)) * exp(-dot(spot, spot) * 260.0);
      float sun = max(0.0, dot(ray, uSun));
      behind += vec3(1.0, 0.93, 0.82) * (smoothstep(0.99992, 0.99997, sun) * 60.0 + pow(sun, 900.0) * 0.8);
    }

    // Clouds between here and there.
    vec2 deck = meet(ray.y, CLOUDS);
    float to = uHeight < CLOUDS ? deck.y : deck.x;
    float cover = 0.0;
    vec3 cloud = vec3(0.0);
    if (to > 0.0 && (!hits || to < ground.x)) {
      vec3 ball = normalize(vec3(ray.x * to, R + uHeight + ray.y * to, ray.z * to));
      vec2 place = vec2(ray.x, ray.z) * to + vec2(uEast, 0.0) + uAside;
      vec2 map = mapAt(ball);
      cover = cloudsAt(place, map, to);
      vec2 toSun = normalize(uSun.xz) * 0.35;
      float thick = cloudsAt(place + toSun, map, to);
      float bright = 0.42 + 0.75 * clamp(0.6 + cover - thick, 0.0, 1.0);
      // From below you see the shaded side.
      if (uHeight < CLOUDS) bright *= mix(0.62, 1.0, smoothstep(0.7, 0.2, cover));
      cloud = vec3(1.0, 0.95, 0.89) * bright * (mix(0.012, 0.25, uDay) + 2.3 * max(0.0, dot(ball, uSun)));
      cover *= smoothstep(420.0, 120.0, to) * (1.0 - smoothstep(20.0, 80.0, uHeight)) + smoothstep(20.0, 80.0, uHeight);
      // You fly through it, not past a sheet of paper.
      cover *= smoothstep(0.02, 0.9, to + 0.05);
    }

    // Light that the air scatters on the way.
    vec3 gone = vec3(1.0);
    vec3 glow = vec3(0.0);
    float aim = dot(ray, uSun);
    float blueSpread = 0.0597 * (1.0 + aim * aim);
    float g = 0.76;
    float hazeSpread = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * aim, 1.5);
    float before = from;
    bool isBehind = cover > 0.0;
    vec3 atCloud = vec3(1.0);
    if (end > from) {
      for (int i = 1; i <= 16; i++) {
        float share = float(i) / 16.0;
        float now = from + (end - from) * (uHeight < 70.0 ? share * share : share);
        float middle = (now + before) * 0.5;
        float size = now - before;
        before = now;
        vec3 at = vec3(ray.x * middle, R + uHeight + ray.y * middle, ray.z * middle);
        float h = length(at) - R;
        float thin = exp(-max(h, 0.0) / 8.0);
        float dust = exp(-max(h, 0.0) / 1.3);
        float rise = dot(normalize(at), uSun);
        float path = 1.0 / (max(rise, 0.0) + 0.09 * pow(max(rise, 0.0) + 0.1, 0.2) + 0.012);
        float day = smoothstep(-0.16, 0.05, rise);
        vec3 sunny = exp(-(BLUE * thin * 8.0 + HAZE * dust * 1.3 + OZONE) * path) * day;
        gone *= exp(-(BLUE * thin + HAZE * dust * 1.1) * size);
        glow += gone * sunny * (BLUE * thin * (blueSpread + 0.028) + HAZE * dust * (hazeSpread + 0.02)) * size;
        if (isBehind && now >= to && atCloud.x == 1.0) atCloud = gone;
      }
      if (isBehind && atCloud.x == 1.0) atCloud = gone;
    }
    vec3 light = mix(behind * gone, cloud * mix(atCloud, vec3(1.0), 0.15), cover) + glow * 15.0;
    light = 1.0 - exp(-light * 0.95);
    light += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`;

const RADIANS = Math.PI / 180;

export type Hour = "day" | "evening" | "night";
/** Where the Sun stands at the launch site: east, up and south. */
const hours: Record<Hour, [number, number, number]> = {
  day: [0.58, 0.62, 0.62],
  evening: [0.86, 0.115, 0.55],
  night: [0.72, -0.2, 0.6],
};

/** Everything far away, painted behind the rocket. */
export class Sky {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** Where the Sun stands, seen from the rocket. */
  readonly sun = new Vector3();
  hour: Hour = "day";
  /** How much daylight falls on the rocket, and how close the Sun is to the horizon. */
  day = 1;
  low = 0;

  constructor(onLoad: () => void, isLarge: boolean) {
    const load = (name: string) => {
      const texture = new TextureLoader().load(`/planets/${name}.webp`, onLoad);
      texture.wrapS = RepeatWrapping;
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 8;
      return texture;
    };
    const geometry = new BufferGeometry().setAttribute(
      "position",
      new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uWide: { value: new Vector2(1, 1) },
          uShift: { value: new Vector2() },
          uLook: { value: new Matrix3() },
          uToMap: { value: new Matrix3() },
          uHeight: { value: 0.01 },
          uEast: { value: 0 },
          uAside: { value: new Vector2() },
          uSun: { value: this.sun },
          uTime: { value: 0 },
          uDay: { value: 1 },
          uEarth: { value: load(isLarge ? "earth-8192" : "earth-4096") },
          uCloudMap: { value: load("earth-clouds-2048") },
        },
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }

  /** `height` and `distance` are those of the rocket, in metres; the camera stands beside it. */
  update(camera: PerspectiveCamera, height: number, distance: number, time: number) {
    const { uniforms } = this.mesh.material;
    const { view } = camera;
    uniforms.uShift.value.set(
      view ? (2 * view.offsetX) / view.fullWidth : 0,
      view ? (-2 * view.offsetY) / view.fullHeight : 0,
    );
    const half = Math.tan((camera.fov * RADIANS) / 2);
    uniforms.uWide.value.set(half * camera.aspect, half);
    camera.updateMatrixWorld();
    uniforms.uLook.value.setFromMatrix4(camera.matrixWorld);
    uniforms.uHeight.value = Math.max(0.0015, (height + camera.position.y) / 1000);
    uniforms.uEast.value = distance / 1000;
    uniforms.uAside.value.set(camera.position.x / 1000, camera.position.z / 1000);
    uniforms.uTime.value = time;

    // The Sun stands still while the rocket goes around Earth, so its place in the sky changes.
    const turned = distance / EARTH;
    this.sun
      .set(...hours[this.hour])
      .normalize()
      .applyAxisAngle(new Vector3(0, 0, 1), turned);
    // From high up you look over the edge of Earth, so the Sun rises for you earlier.
    const dip = Math.sqrt((2 * Math.max(0, height)) / EARTH);
    const above = this.sun.y + dip;
    uniforms.uDay.value = Math.min(1, Math.max(0, (this.sun.y + 0.1) / 0.3));
    this.day = Math.min(1, Math.max(0, (above + 0.07) / 0.17));
    this.low = 1 - Math.min(1, Math.max(0, (above - 0.08) / 0.32));

    // From "east, up, south" at the rocket to a map of the whole Earth.
    const [lat, lon] = [PAD.latitude * RADIANS, PAD.longitude * RADIANS];
    const up = new Vector3(
      Math.cos(lat) * Math.cos(lon),
      Math.cos(lat) * Math.sin(lon),
      Math.sin(lat),
    );
    const east = new Vector3(-Math.sin(lon), Math.cos(lon), 0);
    const south = new Vector3().crossVectors(east, up);
    const upHere = up.clone().multiplyScalar(Math.cos(turned));
    upHere.addScaledVector(east, Math.sin(turned));
    const eastHere = east.clone().multiplyScalar(Math.cos(turned));
    eastHere.addScaledVector(up, -Math.sin(turned));
    uniforms.uToMap.value.set(
      ...[eastHere.x, upHere.x, south.x],
      ...[eastHere.y, upHere.y, south.y],
      ...[eastHere.z, upHere.z, south.z],
    );
  }

  dispose() {
    const { uniforms } = this.mesh.material;
    for (const { value } of Object.values(uniforms)) {
      if (value instanceof Texture) value.dispose();
    }
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
