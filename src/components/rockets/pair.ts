import { DirectionalLight, Group, OrthographicCamera, Scene } from "three";
import { clear, makeFoil, makeRenderer, repeated } from "../three/studio";
import { lampsFor } from "./line-up";
import { RocketBuilder } from "./rocket-model";

export interface Standing {
  id: string;
  /** The middle and the ground, in pixels from the top left. */
  x: number;
  ground: number;
  /** Pixels per metre. */
  metre: number;
}

/** Two rockets at one scale, in the places where the page keeps room for them. */
export function makePair(canvas: HTMLCanvasElement) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const scene = new Scene();
  scene.environment = lampsFor(renderer);
  scene.environmentIntensity = 0.6;
  const camera = new OrthographicCamera(0, 1, 0, 1, -2000, 2000);
  const sun = new DirectionalLight("#fff0df", 2.4);
  sun.position.set(-1, 0.7, 1.2);
  scene.add(sun);
  const builder = new RocketBuilder(repeated(makeFoil(128, 60), 6, 14));
  const built = new Map<string, Group>();
  const row = new Group();
  scene.add(row);
  let frame = 0;
  let now: Standing[] = [];
  let since = 0;

  const get = (id: string) => {
    let rocket = built.get(id);
    if (!rocket) {
      rocket = builder.build(id).rocket;
      built.set(id, rocket);
    }
    return rocket;
  };

  function draw(time: number) {
    frame = 0;
    const share = since ? Math.min(1, (time - since) / 1300) : 1;
    const ease = 1 - (1 - share) ** 3;
    for (const holder of row.children) {
      holder.children[0].rotation.y = -0.35 - (1 - ease) * 2.2;
    }
    renderer!.render(scene, camera);
    if (share < 1) frame = requestAnimationFrame(draw);
  }

  return {
    show(standing: Standing[], moves: boolean) {
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      Object.assign(camera, { left: 0, right: width, top: height, bottom: 0 });
      camera.updateProjectionMatrix();
      const isNew = standing.some(({ id }, i) => id !== now[i]?.id);
      now = standing;
      row.clear();
      for (const { id, x, ground, metre } of standing) {
        const holder = new Group();
        holder.position.set(x, height - ground, 0);
        holder.scale.setScalar(metre);
        // The same rocket twice needs a second copy.
        const isTaken = row.children.some(({ children }) => children[0] === get(id));
        holder.add(isTaken ? get(id).clone() : get(id));
        row.add(holder);
      }
      if (isNew) since = moves ? performance.now() : 0;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
    stop() {
      cancelAnimationFrame(frame);
      row.add(...built.values());
      clear(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
