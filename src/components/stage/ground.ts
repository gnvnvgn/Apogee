import {
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
} from "three";
import { paintTexture, series } from "../three/studio";

/** A round concrete landing site at night, with dark land around it that fades away. */
export class LandingSite {
  readonly group = new Group();
  private pad: MeshStandardMaterial;
  private land: ShaderMaterial;

  constructor(radius: number) {
    const next = series(7);
    const texture = paintTexture(2048, 2048, (c, w) => {
      c.fillStyle = "#6d6b66";
      c.fillRect(0, 0, w, w);
      for (let i = 0; i < 5200; i++) {
        c.fillStyle = `rgb(${next() < 0.55 ? "36 34 31" : "170 164 152"} / ${(next() * 0.06).toFixed(3)})`;
        c.beginPath();
        c.ellipse(
          next() * w,
          next() * w,
          3 + next() * 46,
          2 + next() * 18,
          next() * 3,
          0,
          7,
        );
        c.fill();
      }
      c.strokeStyle = "rgb(24 23 21 / 0.55)";
      c.lineWidth = 3;
      for (let at = 0; at < w; at += w / 14) {
        c.strokeRect(at, -9, 0.1, w + 20);
        c.strokeRect(-9, at, w + 20, 0.1);
      }
      c.strokeStyle = "rgb(236 233 224 / 0.8)";
      for (const [size, thick] of [
        [0.44, 0.012],
        [0.2, 0.016],
      ]) {
        c.lineWidth = w * thick;
        c.beginPath();
        c.arc(w / 2, w / 2, w * size, 0, 7);
        c.stroke();
      }
      // Burnt by the engine.
      const burnt = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.22);
      burnt.addColorStop(0, "rgb(12 11 10 / 0.8)");
      burnt.addColorStop(1, "rgb(12 11 10 / 0)");
      c.fillStyle = burnt;
      c.fillRect(0, 0, w, w);
    });
    this.pad = new MeshStandardMaterial({
      map: texture,
      roughness: 0.92,
      transparent: true,
      envMapIntensity: 0.4,
    });
    const pad = new Mesh(new CircleGeometry(radius, 96).rotateX(-Math.PI / 2), this.pad);
    pad.receiveShadow = true;
    pad.position.y = 0.05;
    this.land = new ShaderMaterial({
      transparent: true,
      uniforms: {
        seen: { value: 0 },
        fire: { value: 0 },
        colour: { value: new Color("#101a1c").convertLinearToSRGB() },
      },
      vertexShader: `varying vec2 at; void main() { at = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 at; uniform float seen, fire; uniform vec3 colour;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float r = length(at);
          float n = noise(at * 0.05) * 0.5 + noise(at * 0.21) * 0.3 + noise(at * 1.1) * 0.2;
          vec3 c = colour * (0.6 + 1.0 * n) + vec3(1.0, 0.55, 0.22) * fire * exp(-r / 38.0) * (0.12 + 0.2 * n);
          gl_FragColor = vec4(c, seen * (1.0 - smoothstep(220.0, 1500.0, r)));
        }`,
    });
    const land = new Mesh(new CircleGeometry(1600, 64).rotateX(-Math.PI / 2), this.land);
    land.renderOrder = -2;
    pad.renderOrder = -1;
    this.group.add(land, pad);
  }

  set(seen: number, fire: number) {
    this.group.visible = seen > 0.004;
    this.pad.opacity = seen;
    this.land.uniforms.seen.value = seen;
    this.land.uniforms.fire.value = fire;
  }
}
