import {
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
} from "three";
import type { Planet } from "@/lib/content/schema";
import { makeRenderer } from "../three/studio";
import { planetLooks, PlanetModel, type Pose } from "./planet-model";

const clamp = (value: number, low = 0, high = 1) => Math.min(Math.max(value, low), high);
const ease = (share: number) => share * share * (3 - 2 * share);
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** The shortest way round from one direction to another. */
const turnTo = (from: number, to: number) =>
  ((((to - from + 180) % 360) + 360) % 360) - 180;

type Vec = [number, number, number];

interface Shot extends Pose {
  yaw: number;
  sun: Vec;
  cut: number;
  on: number[];
  clouds: number;
  lights: number;
  axis: number;
  /** The planet next to this one. */
  other: { x: number; y: number; radius: number };
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlightPlan {
  planet: Pick<Planet, "id" | "figures" | "view" | "places" | "inside">;
  other: { id: string; diameter: number };
}

/** A tilt of more than 90° looks the same as a smaller one while turning the other way. */
export function standing({ tilt, spin }: Planet["figures"]) {
  return { tilt: tilt > 90 ? 180 - tilt : tilt, way: spin < 0 ? -1 : 1 };
}

/** Where we are between a number of steps. It rests on each one and glides to the next. */
export function between(progress: number, count: number) {
  const at = clamp(progress * count - 0.5, 0, count - 1);
  const from = Math.min(Math.floor(at), Math.max(count - 2, 0));
  return {
    from,
    to: Math.min(from + 1, count - 1),
    share: ease(clamp((at - from - 0.25) / 0.5)),
  };
}

/** How long the clock has run, in the words of the page. */
export function clockText(hours: number, whole: number) {
  return whole > 72
    ? `${Math.round(hours / 24)} Earth days`
    : `${hours.toFixed(1)} hours`;
}

/**
 * One planet for the whole page. Each part of the page has a slot for it, marked with
 * `data-slot`. Between two parts it glides from one slot to the next.
 */
export function startFlight(
  canvas: HTMLCanvasElement,
  main: HTMLElement,
  { planet, other: beside }: FlightPlan,
) {
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  renderer.shadowMap.enabled = false;
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 20_000);
  camera.position.z = 10_000;
  const schedule = () => {
    if (!document.hidden) frame ||= requestAnimationFrame(step);
  };
  const model = new PlanetModel(planet.id, () => {
    if (stills.matches) drawStills();
    else schedule();
  });
  const other = new PlanetModel(beside.id, schedule);
  model.fill(planet.inside.layers, planet.inside.isGuess);
  const rod = new MeshBasicMaterial({ color: "#ffc79a", transparent: true });
  const axis = new Mesh(new CylinderGeometry(0.006, 0.006, 2.7), rod);
  model.addUpright(axis);
  scene.add(model.group, other.group);

  const stills = window.matchMedia("(prefers-reduced-motion: reduce), (height < 32rem)");
  const { tilt, way } = standing(planet.figures);
  // Rings may run off the screen, but not off a picture that stands still.
  const wide = () => (planetLooks[planet.id].rings ? (stills.matches ? 2.3 : 1.55) : 1);
  const sections = [...main.querySelectorAll<HTMLElement>("[data-stage]")];
  const slots = sections.map((one) => one.querySelector<HTMLElement>("[data-slot]")!);
  const tour = sections.findIndex(({ dataset }) => dataset.stage === "tour");
  const pins =
    tour < 0 ? [] : [...slots[tour].querySelectorAll<HTMLElement>("[data-pin]")];
  const marks =
    tour < 0 ? [] : [...slots[tour].querySelectorAll<HTMLElement>("[data-mark]")];
  const labels = {
    self: main.querySelector<HTMLElement>('[data-label="self"]'),
    other: main.querySelector<HTMLElement>('[data-label="other"]'),
  };
  const clock = main.querySelector<HTMLElement>("[data-clock]");
  const full = clock?.textContent ?? "";

  let frame = 0;
  let before = 0;
  let isMoving = false;
  let [width, height] = [1, 1];
  let scroll = window.scrollY;
  /** Where the planet has turned to by itself or by hand. */
  let longitude = planet.view.lon;
  let lift = planet.view.lat;
  let push = 0;
  /** How far a hand has turned the planet further down the page. It turns back by itself. */
  const grip = { across: 0, up: 0, at: 0 };
  /** The same for the planet beside it, which you can turn on its own. */
  const mate = { across: 0, up: 0 };
  /** A slow swing, so that you keep seeing how round it is. */
  let time = 0;
  let wanted = 0;
  let held: { x: number; y: number; id: number; at: number; isMate: boolean } | undefined;
  let clouds = 1;
  let night = 0;
  let drift = 0;

  const wish = () => ({
    clouds: main.dataset.clouds === "off" ? 0 : 1,
    night: main.dataset.night === "on" ? 1 : 0,
  });

  function shoot(stage: string, p: number, slot: Box): Shot {
    const swing = Math.sin(time / 3.2);
    const middle = { x: slot.x + slot.width / 2, y: slot.y + slot.height / 2 };
    const room = Math.min(slot.width / 2 / wide(), slot.height / 2);
    const shot: Shot = {
      ...middle,
      radius: room * 0.94,
      longitude,
      latitude: lift,
      tilt,
      yaw: tilt > 60 ? 38 : 0,
      sun: [-0.72, 0.42, 0.62],
      cut: 0,
      on: [1, 1, 1, 1],
      clouds,
      lights: 0.8,
      axis: 0,
      other: { ...middle, radius: 0 },
    };
    if (stage === "opening") {
      shot.sun = [
        mix(-0.72, 0.85, night),
        mix(0.42, 0.3, night),
        mix(0.62, -0.75, night),
      ];
      shot.lights = 0.8 + night * 0.6;
      shot.other = { x: slot.x + slot.width * 1.6, y: middle.y, radius: 0 };
    } else if (stage === "size") {
      // Both at the same scale, side by side, as large as the slot allows.
      const [a, b] = [planet.figures.diameter, beside.diameter];
      const reach = planetLooks[planet.id].rings ? planetLooks[planet.id].rings![1] : 1;
      const gap = 0.08 * slot.width;
      const scale = Math.min(
        (slot.width - gap) / (a * reach + b),
        (slot.height * 0.86) / Math.max(a, b),
      );
      const total = a * reach * scale + gap + b * scale;
      const left = middle.x - total / 2;
      shot.radius = (a * scale) / 2;
      shot.x = left + (a * reach * scale) / 2;
      shot.other = {
        x: left + a * reach * scale + gap + (b * scale) / 2,
        y: middle.y,
        radius: (b * scale) / 2,
      };
      shot.latitude = 8 + grip.up;
      shot.longitude += grip.across;
    } else if (stage === "day") {
      shot.radius = room * 0.72;
      shot.longitude = planet.view.lon - way * 360 * p + grip.across;
      shot.latitude = 6 + grip.up;
      shot.yaw /= 2;
      shot.sun = [-1, 0.06, 0.2];
      shot.axis = 1;
    } else if (stage === "inside") {
      const count = planet.inside.layers.length;
      const at = p * count - 0.5;
      shot.longitude = planet.view.lon + 40;
      // The hole passes by as you scroll, so you look into it from more than one side.
      shot.latitude = 27 + grip.up;
      shot.tilt = 7;
      shot.yaw = 24 - 40 * p + swing * 5 - grip.across;
      shot.cut = ease(clamp(p / 0.12));
      shot.sun = [-0.5, 0.5, 0.75];
      shot.on = planet.inside.layers.map((_, i) =>
        p >= 1 && stills.matches ? 1 : ease(clamp((0.68 - Math.abs(at - i)) / 0.36)),
      );
      shot.lights = 0;
    } else if (stage === "tour") {
      const { places } = planet;
      const isStill = stills.matches;
      const { from, to, share } = between(isStill ? 0 : p, places.length);
      const [a, b] = [places[from], places[to]];
      // It keeps turning a little while you read, and takes the ring around the place along.
      const pace = isStill ? 0 : from + share - clamp(p * places.length - 0.5, -0.5, 9);
      shot.longitude =
        a.longitude +
        turnTo(a.longitude, b.longitude) * share +
        (clamp(pace, -0.5, 0.5) * 34) / Math.max(1, mix(a.zoom, b.zoom, share)) +
        (isStill ? 0 : swing * 3) +
        grip.across;
      shot.latitude = clamp(mix(a.latitude, b.latitude, share) + grip.up, -88, 88);
      // A still picture has a frame, so the whole planet has to fit in it.
      if (!isStill) shot.radius *= mix(a.zoom, b.zoom, share);
      const leaning = mix(Number(a.show === "rings"), Number(b.show === "rings"), share);
      shot.tilt = tilt * leaning;
      shot.yaw *= leaning;
      const dark = mix(Number(a.show === "night"), Number(b.show === "night"), share);
      shot.sun = [mix(-0.55, 0.9, dark), mix(0.5, 0.3, dark), mix(0.72, -0.7, dark)];
      shot.lights = 0.8 + dark * 0.7;
      // Close by, clouds would hide what the ring points at.
      const near = clamp((mix(a.zoom, b.zoom, share) - 1.3) / 0.7);
      shot.clouds = planet.id === "venus" ? 0 : 0.3 * (1 - dark) * (1 - near);
    } else if (stage === "end") {
      shot.radius *= 1.05;
      shot.longitude += grip.across;
      shot.latitude += grip.up;
      shot.sun = [-0.85, 0.35, -0.5];
      shot.lights = 1.3;
    }
    return shot;
  }

  function blend(a: Shot, b: Shot, share: number): Shot {
    const by = (
      name:
        | "x"
        | "y"
        | "radius"
        | "latitude"
        | "tilt"
        | "cut"
        | "clouds"
        | "lights"
        | "axis"
        | "yaw",
    ) => mix(a[name], b[name], share);
    return {
      x: by("x"),
      y: by("y"),
      radius: by("radius"),
      latitude: by("latitude"),
      tilt: by("tilt"),
      yaw: by("yaw"),
      cut: by("cut"),
      clouds: by("clouds"),
      lights: by("lights"),
      axis: by("axis"),
      longitude: a.longitude + turnTo(a.longitude, b.longitude) * share,
      sun: a.sun.map((value, i) => mix(value, b.sun[i], share)) as Vec,
      on: a.on.map((value, i) => mix(value, b.on[i] ?? 1, share)),
      other: {
        x: mix(a.other.x, b.other.x, share),
        y: mix(a.other.y, b.other.y, share),
        radius: mix(a.other.radius, b.other.radius, share),
      },
    };
  }

  function take(shot: Shot) {
    model.pose({ ...shot, y: -shot.y });
    model.open(shot.cut, shot.on);
    model.dress(shot.clouds, shot.lights, drift);
    axis.visible = shot.axis > 0.01;
    rod.opacity = shot.axis;
    other.group.visible = shot.other.radius > 0.5;
    if (other.group.visible) {
      other.pose({
        ...shot.other,
        y: -shot.other.y,
        longitude: longitude + 30 + mate.across,
        latitude: 8 + mate.up,
        tilt: beside.id === "earth" ? 23.4 : 3,
        sun: shot.sun,
      });
      other.dress(1, 0.8, drift);
    }
  }

  /** The section's place on the page and its slot, as if the section filled the screen. */
  function measure(i: number) {
    const section = sections[i].getBoundingClientRect();
    const pinned = sections[i].firstElementChild as HTMLElement;
    const isPinned = getComputedStyle(pinned).position === "sticky";
    const base = isPinned ? pinned.getBoundingClientRect() : section;
    const box = slots[i].getBoundingClientRect();
    return {
      top: section.top + window.scrollY,
      height: section.height,
      isPinned,
      slot: {
        x: box.left,
        y: box.top - base.top,
        width: box.width,
        height: box.height,
      },
    };
  }

  function shotOf(i: number, scrolled: number) {
    const { top, height: tall, isPinned, slot } = measure(i);
    const room = tall - height;
    const p = room > 1 ? clamp((scrolled - top) / room) : clamp((scrolled - top) / tall);
    if (!isPinned) slot.y -= Math.max(0, window.scrollY - top);
    return { shot: shoot(sections[i].dataset.stage!, p, slot), p };
  }

  function step(now: number) {
    frame = 0;
    if (stills.matches || !width) return;
    const seconds = clamp((now - before) / 1000, 0.001, 0.05);
    before = now;
    const near = 1 - Math.exp(-9 * seconds);
    scroll += (window.scrollY - scroll) * near;
    if (Math.abs(window.scrollY - scroll) < 0.3) scroll = window.scrollY;
    const asked = wish();
    clouds += (asked.clouds - clouds) * (1 - Math.exp(-4 * seconds));
    night += (asked.night - night) * (1 - Math.exp(-3 * seconds));
    const pull = wanted * (1 - Math.exp(-6 * seconds));
    wanted -= pull;
    longitude += pull;
    if (!held) {
      longitude += push * seconds;
      push *= Math.exp(-2.2 * seconds);
      if (isMoving) longitude -= way * 3.2 * seconds;
    }
    if (isMoving) {
      drift -= 0.0006 * seconds;
      time += seconds;
    }

    let at = 0;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top + window.scrollY - scroll < height)
        at = i;
    }
    if (grip.at !== at && !held) {
      const back = Math.exp(-5 * seconds);
      grip.across *= back;
      grip.up *= back;
      mate.across *= back;
      mate.up *= back;
      const left = [grip, mate].map(({ across, up }) => Math.abs(across) + Math.abs(up));
      if (Math.max(...left) < 0.05) {
        Object.assign(grip, { across: 0, up: 0, at });
        Object.assign(mate, { across: 0, up: 0 });
      }
    }
    let { shot } = shotOf(at, scroll);
    const top = sections[at].getBoundingClientRect().top + window.scrollY;
    if (at > 0 && scroll < top) {
      const share = ease(clamp((scroll + height - top) / height));
      shot = blend(shotOf(at - 1, scroll).shot, shot, share);
    }
    take(shot);
    renderer!.render(scene, camera);
    placePins();
    writeLabels(
      shot,
      sections.findIndex(({ dataset }) => dataset.stage === "size"),
    );
    writeClock();

    const isGliding =
      scroll !== window.scrollY ||
      Math.abs(push) > 0.2 ||
      Math.abs(wanted) > 0.05 ||
      Math.abs(asked.clouds - clouds) + Math.abs(asked.night - night) > 0.004;
    if (isMoving || isGliding) schedule();
  }

  /** The rings of the tour lie on the ground, and disappear with it behind the edge. */
  function placePins() {
    if (tour < 0) return;
    const box = slots[tour].getBoundingClientRect();
    if (box.bottom < 0 || box.top > height) return;
    pins.forEach((pin, i) => {
      const { longitude: lon, latitude: lat } = planet.places[i];
      const { x, y, facing } = model.spot(lon, lat);
      const [dx, dy] = [x - model.group.position.x, y - model.group.position.y];
      const angle = Math.atan2(-dy, dx);
      const flat = Math.max(facing, 0.05);
      pin.style.transform = `translate(${x - box.left}px, ${-y - box.top}px) rotate(${angle}rad) scaleX(${flat})`;
      pin.style.opacity = facing > 0.12 ? "" : "0";
      const mark = marks[i];
      if (!mark) return;
      mark.style.transform = `translate(${x - box.left}px, ${-y - box.top}px)`;
      mark.style.opacity = facing > 0.3 ? "" : "0";
    });
  }

  function writeLabels(shot: Shot, i: number) {
    if (i < 0 || !labels.self || !labels.other) return;
    const box = slots[i].getBoundingClientRect();
    if (box.bottom < 0 || box.top > height) return;
    const settled = shotOf(i, scroll).shot;
    const y = Math.max(settled.radius, settled.other.radius);
    const { slot } = measure(i);
    const put = (label: HTMLElement, x: number) => {
      label.style.left = `${clamp(x - slot.x, 48, slot.width - 48)}px`;
      label.style.top = `${settled.y - slot.y + y + 14}px`;
    };
    put(labels.self, settled.x);
    put(labels.other, settled.other.x);
  }

  function writeClock() {
    const i = sections.findIndex(({ dataset }) => dataset.stage === "day");
    if (!clock || i < 0) return;
    const { p } = shotOf(i, scroll);
    const text = p >= 1 ? full : clockText(planet.figures.day * p, planet.figures.day);
    if (clock.textContent !== text) clock.textContent = text;
  }

  /** With less motion each slot gets a picture that stands still. */
  function drawStills() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    clouds = wish().clouds;
    night = wish().night;
    sections.forEach((section, i) => {
      const slot = slots[i];
      const [w, h] = [slot.clientWidth, slot.clientHeight];
      if (!w || !h) return;
      let still = slot.querySelector<HTMLCanvasElement>("canvas.still");
      if (!still) {
        still = document.createElement("canvas");
        still.className = "still";
        still.setAttribute("aria-hidden", "true");
        slot.append(still);
      }
      frameAt(w, h, ratio);
      const shot = shoot(section.dataset.stage!, 1, { x: 0, y: 0, width: w, height: h });
      take(shot);
      renderer!.render(scene, camera);
      [still.width, still.height] = [canvas.width, canvas.height];
      still.getContext("2d")!.drawImage(canvas, 0, 0);
      if (section.dataset.stage === "size" && labels.self && labels.other) {
        const under = shot.y + Math.max(shot.radius, shot.other.radius) + 14;
        labels.self.style.left = `${clamp(shot.x, 48, w - 48)}px`;
        labels.other.style.left = `${clamp(shot.other.x, 48, w - 48)}px`;
        labels.self.style.top = labels.other.style.top = `${under}px`;
      }
    });
    if (clock) clock.textContent = full;
  }

  function frameAt(w: number, h: number, ratio: number) {
    renderer!.setPixelRatio(ratio);
    renderer!.setSize(w, h, false);
    Object.assign(camera, { left: 0, right: w, top: 0, bottom: -h });
    camera.updateProjectionMatrix();
  }

  function resize() {
    [width, height] = [window.innerWidth, window.innerHeight];
    main.dataset.three = stills.matches ? "stills" : "flight";
    if (stills.matches) return drawStills();
    for (const old of main.querySelectorAll("canvas.still")) old.remove();
    // The canvas is as large as the screen without its scroll bar.
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(6_000_000 / (width * height)),
    );
    frameAt(width, height, ratio);
    schedule();
  }

  /** Whether a hand is on the planet beside this one, or closer to it. */
  function isOnMate(event: PointerEvent, at: number) {
    const box = slots[at].getBoundingClientRect();
    const [w, h] = [box.width, box.height];
    const {
      x,
      radius,
      other: next,
    } = shoot("size", 1, { x: 0, y: 0, width: w, height: h });
    const from = event.clientX - box.left;
    return Math.abs(from - next.x) - next.radius < Math.abs(from - x) - radius;
  }

  const onDown = (event: PointerEvent) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    const slot = event.currentTarget as HTMLElement;
    const at = slots.indexOf(slot);
    const isMate = sections[at].dataset.stage === "size" && isOnMate(event, at);
    held = { x: event.clientX, y: event.clientY, id: event.pointerId, at, isMate };
    slot.setPointerCapture(event.pointerId);
    push = 0;
  };
  const onMove = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return;
    const across = Math.max(slots[held.at].clientWidth, 240) / 150;
    const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
    const isMouse = event.pointerType === "mouse";
    if (held.at === 0) {
      longitude -= dx / across;
      if (isMouse) lift = clamp(lift + dy / across, -70, 70);
      push = push * 0.6 - (dx / across) * 24 * 0.4;
    } else {
      grip.at = held.at;
      const one = held.isMate ? mate : grip;
      // These two may go all the way round.
      const most = sections[held.at].dataset.stage === "size" ? Infinity : 170;
      one.across = clamp(one.across - dx / across, -most, most);
      if (isMouse) one.up = clamp(one.up + dy / across, -50, 50);
    }
    held = { ...held, x: event.clientX, y: event.clientY };
    if (stills.matches) drawStills();
    else schedule();
  };
  const onUp = () => {
    held = undefined;
    if (stills.matches) push = 0;
  };
  const onTurn = (event: Event) => {
    const degrees = (event as CustomEvent<number>).detail;
    if (stills.matches) {
      longitude += degrees;
      drawStills();
    } else {
      wanted += degrees;
      schedule();
    }
  };
  for (const slot of slots) {
    slot.addEventListener("pointerdown", onDown);
    slot.addEventListener("pointermove", onMove);
    slot.addEventListener("pointerup", onUp);
    slot.addEventListener("pointercancel", onUp);
  }
  main.addEventListener("planet:turn", onTurn);
  const watcher = new MutationObserver(() =>
    stills.matches ? drawStills() : schedule(),
  );
  watcher.observe(main, { attributeFilter: ["data-clouds", "data-night"] });
  window.addEventListener("scroll", schedule, { passive: true });
  document.addEventListener("visibilitychange", schedule);
  stills.addEventListener("change", resize);
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  size.observe(main);

  // First the small maps, so there is soon something to see. Then those that fit the screen.
  const sharp =
    Math.min(window.innerWidth, window.innerHeight * 1.4) *
      Math.min(window.devicePixelRatio || 1, 2) >
      760 && renderer.capabilities.maxTextureSize >= 4096
      ? 4096
      : 2048;
  model.load(1024, true);
  other.load(1024);
  const later = window.setTimeout(() => model.load(sharp), 350);
  // The finest map is large, so only screens that can show it get it, and not at once.
  const { connection, deviceMemory = 8 } = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  const isLarge =
    sharp === 4096 &&
    window.innerWidth >= 1000 &&
    renderer.capabilities.maxTextureSize >= 8192 &&
    deviceMemory >= 4 &&
    !connection?.saveData;
  const last = isLarge ? window.setTimeout(() => model.load(8192), 2500) : 0;

  return {
    move: (value: boolean) => {
      isMoving = value;
      schedule();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      clearTimeout(later);
      clearTimeout(last);
      size.disconnect();
      watcher.disconnect();
      for (const slot of slots) {
        slot.removeEventListener("pointerdown", onDown);
        slot.removeEventListener("pointermove", onMove);
        slot.removeEventListener("pointerup", onUp);
        slot.removeEventListener("pointercancel", onUp);
      }
      main.removeEventListener("planet:turn", onTurn);
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
      stills.removeEventListener("change", resize);
      for (const old of main.querySelectorAll("canvas.still")) old.remove();
      delete main.dataset.three;
      model.dispose();
      other.dispose();
      renderer.dispose();
    },
  };
}
