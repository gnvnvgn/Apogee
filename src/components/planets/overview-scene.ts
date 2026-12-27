import { OrthographicCamera, Scene } from "three";
import type { Planet } from "@/lib/content/schema";
import { makeRenderer } from "../three/studio";
import { standing } from "./flight";
import { planetLooks, PlanetModel } from "./planet-model";

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

export interface OverviewPlanet {
  id: string;
  figures: Planet["figures"];
  view: Planet["view"];
}

/** Eight planets in one picture. The one you point at grows and turns faster. */
export function startOverview(
  canvas: HTMLCanvasElement,
  list: HTMLElement,
  planets: readonly OverviewPlanet[],
) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  renderer.shadowMap.enabled = false;
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 20_000);
  camera.position.z = 10_000;
  const slots = [...list.querySelectorAll<HTMLElement>("[data-slot]")];
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const schedule = () => {
    if (!document.hidden) frame ||= requestAnimationFrame(step);
  };
  const items = planets.map(({ id, figures, view }) => {
    const model = new PlanetModel(id, schedule);
    model.load(1024);
    scene.add(model.group);
    return { model, ...standing(figures), lat: view.lat, longitude: view.lon, glow: 0 };
  });
  let active = 0;
  let isMoving = false;
  let frame = 0;
  let before = 0;
  let widening = 0;
  let [width, height] = [1, 1];

  function resize() {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (!width || !height) return;
    renderer!.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_600_000 / (width * height))),
    );
    renderer!.setSize(width, height, false);
    Object.assign(camera, { right: width, bottom: -height });
    camera.updateProjectionMatrix();
    schedule();
  }

  function step(now: number) {
    frame = 0;
    const seconds = Math.min(Math.max((now - before) / 1000, 0.001), 0.05);
    before = now;
    const base = canvas.getBoundingClientRect();
    if (base.bottom < 0 || base.top > window.innerHeight) return;
    let isBusy = isMoving || now < widening;
    items.forEach((item, i) => {
      const goal = i === active ? 1 : 0;
      item.glow += (goal - item.glow) * (calm.matches ? 1 : 1 - Math.exp(-5 * seconds));
      if (Math.abs(goal - item.glow) > 0.002) isBusy = true;
      if (isMoving) item.longitude -= item.way * (1.5 + 11 * item.glow) * seconds;
      const box = slots[i].getBoundingClientRect();
      const rings = planetLooks[item.model.id].rings;
      const room = Math.min(box.width / 2, box.height / 2);
      // Rings may reach over the edge of the slot, but not into the next planet.
      const radius = room / (rings ? 1.2 + 0.35 * item.glow : 1.06);
      item.model.pose({
        x: box.left - base.left + box.width / 2,
        y: -(box.top - base.top + box.height / 2),
        radius: radius * (0.86 + 0.14 * item.glow),
        longitude: item.longitude,
        latitude: item.lat,
        tilt: item.tilt,
        yaw: item.tilt > 60 ? 38 : 0,
        sun: [-0.75 + 0.15 * item.glow, 0.42, 0.35 + 0.35 * clamp(item.glow)],
      });
      item.model.dress(1, 0.8, 0);
    });
    renderer!.render(scene, camera);
    if (isBusy) schedule();
  }

  window.addEventListener("scroll", schedule, { passive: true });
  document.addEventListener("visibilitychange", schedule);
  calm.addEventListener("change", schedule);
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  resize();

  return {
    show: (index: number) => {
      active = index;
      widening = performance.now() + 1100;
      schedule();
    },
    move: (value: boolean) => {
      isMoving = value;
      schedule();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
      calm.removeEventListener("change", schedule);
      for (const { model } of items) model.dispose();
      renderer.dispose();
    },
  };
}
