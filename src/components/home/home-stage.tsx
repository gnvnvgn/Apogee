"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { type Camera, EarthPainter, placeOnEarth, readLand, turner } from "./earth";
import { useMotion } from "../motion";
import styles from "./home.module.css";

type Scene = "launch" | "discover" | "flights" | "satellites" | "next" | "end";

const clamp = (value: number, low = 0, high = 1) => Math.min(Math.max(value, low), high);
const smooth = (share: number) => share * share * (3 - 2 * share);

/** How high above the middle of the picture the launch site stands, in Earth radii. */
function cameraFor(scene: Scene, pad: Pad | undefined, drift: number): Camera {
  const [width, height] = [window.innerWidth, window.innerHeight];
  const wide = width >= 768;
  const longitude = (pad?.longitude ?? -80) + drift * 3;
  const latitude = pad?.latitude ?? 28;
  /** An Earth so large that you only see its edge, with the launch site at the front. */
  const horizon = (top: number, x: number, below: number): Camera => {
    const radius = Math.max(width * 0.72, height * 0.95);
    const up = clamp(1 - below / radius, 0, 0.97);
    return {
      x: width * x,
      y: height * top + radius,
      radius,
      longitude,
      latitude: latitude - (Math.asin(up) * 180) / Math.PI,
      satellites: 0,
    };
  };
  switch (scene) {
    case "launch":
      return horizon(wide ? 0.74 : 0.8, wide ? 0.72 : 0.62, height * 0.1);
    case "discover":
    case "flights":
      return horizon(1.4, 0.5, height * 0.12);
    case "satellites": {
      const radius = wide ? Math.min(width * 0.25, height * 0.36) : width * 0.36;
      return {
        x: width * (wide ? 0.68 : 0.5),
        y: height * (wide ? 0.52 : 0.72),
        radius,
        longitude: longitude + 40 + drift * 30,
        latitude: 18,
        satellites: 1,
      };
    }
    case "next":
      return { ...horizon(0.93, 0.35, height * 0.12), longitude: longitude + 90 };
    case "end":
      return { ...horizon(0.72, 0.5, height * 0.12), longitude: longitude + 110 };
  }
}

function between(from: Camera, to: Camera, share: number): Camera {
  const line = (a: number, b: number) => a + (b - a) * share;
  const turn = ((((to.longitude - from.longitude + 180) % 360) + 360) % 360) - 180;
  return {
    x: line(from.x, to.x),
    // The edge of the Earth moves evenly, not its middle, which may be far below the page.
    y:
      line(from.y - from.radius, to.y - to.radius) +
      from.radius * (to.radius / from.radius) ** share,
    radius: from.radius * (to.radius / from.radius) ** share,
    longitude: from.longitude + turn * share,
    latitude: line(from.latitude, to.latitude),
    satellites: clamp(line(from.satellites, to.satellites) * 2 - 1),
  };
}

interface Pad {
  latitude: number;
  longitude: number;
}

function padIn(main: HTMLElement): Pad | undefined {
  const { latitude, longitude } =
    main.querySelector<HTMLElement>("[data-pad]")?.dataset ?? {};
  if (!latitude || !longitude) return undefined;
  return { latitude: Number(latitude), longitude: Number(longitude) };
}

/**
 * The homepage is one journey around one Earth. Every section names a scene; the camera
 * glides from one to the next as the page scrolls. Without scripts the sections simply stand
 * on a dark page, and with less motion the Earth only moves when the reader does.
 */
export function HomeStage({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  /** The name next to the light on the launch site. */
  const tag = useRef<HTMLParagraphElement>(null);
  const { allowed, paused, moving, button } = useMotion();
  const isStill = useRef(true);
  const isReduced = useRef(true);

  useEffect(() => {
    isStill.current = !moving;
    isReduced.current = !allowed;
    window.dispatchEvent(new Event("scroll"));
  }, [allowed, moving]);

  useEffect(() => {
    const [element, main] = [canvas.current, root.current];
    if (!element || !main || !element.getContext("2d")) return;
    const painter = new EarthPainter(element);
    const sections = [...main.querySelectorAll<HTMLElement>("[data-scene]")];
    const scenes = sections.map(({ dataset }) => dataset.scene as Scene);
    let isOver = false;
    let frame = 0;
    let before = performance.now();
    let last = 0;
    let time = 0;
    let shown = -1;
    let asked = false;
    let isDirty = true;
    /** The view leans a little towards the pointer, from -1 to 1. */
    let lean = 0;
    let leaning = 0;

    function position() {
      const middle = window.innerHeight / 2;
      const centres = sections.map((section, index) => {
        const { top, height } = section.getBoundingClientRect();
        // The first scene is complete at the top of the page.
        return index === 0 ? top + window.innerHeight / 2 : top + height / 2;
      });
      const next = centres.findIndex((centre) => centre > middle);
      if (next === 0) return 0;
      if (next === -1) return sections.length - 1;
      return (
        next - 1 + (middle - centres[next - 1]) / (centres[next] - centres[next - 1])
      );
    }

    async function loadSky() {
      asked = true;
      try {
        const [{ readSkyDots }, response] = await Promise.all([
          import("@/lib/orbit/sky-dots"),
          fetch("/api/sky"),
        ]);
        if (!response.ok) throw new Error("No satellites");
        const sky = readSkyDots(new Int16Array(await response.arrayBuffer()));
        if (isOver) return;
        const read = (name: string) => Number(response.headers.get(name));
        painter.sky = { ...sky, madeAt: read("X-Made-At") };
        isDirty = true;
        window.dispatchEvent(
          new CustomEvent("sky", {
            detail: {
              count: sky.count,
              fetchedAt: read("X-Updated-At"),
              status: response.headers.get("X-Status"),
            },
          }),
        );
        schedule();
      } catch {
        if (!isOver) window.dispatchEvent(new CustomEvent("sky", { detail: null }));
      }
    }

    function draw(now: number) {
      frame = 0;
      const still = isStill.current;
      // With less motion the camera changes place at once, halfway between two scenes.
      const at = isReduced.current ? Math.round(position()) : position();
      const frames = clamp((now - before) / 16.7, 0, 3);
      before = now;
      if (shown < 0 || still) shown = at;
      shown += (at - shown) * (1 - 0.9 ** frames);
      if (Math.abs(at - shown) < 0.0005) shown = at;
      if (!still) time += frames * 16.7;
      leaning = still ? 0 : leaning + (lean - leaning) * (1 - 0.95 ** frames);
      if (!asked && at > 0.6) void loadSky();

      // With the page at rest 30 pictures a second are plenty.
      const isResting = shown === at && !isDirty;
      if (!isResting || now - last > 30) {
        last = now;
        isDirty = false;
        paint();
      }
      if (!still || shown !== at) schedule();
    }

    function paint() {
      const pad = padIn(main!);
      const drift = Math.sin(time / 22_000) + leaning * 0.35;
      const first = Math.floor(shown);
      const camera = between(
        cameraFor(scenes[first], pad, drift),
        cameraFor(scenes[Math.min(first + 1, scenes.length - 1)], pad, drift),
        smooth(clamp((shown - first - 0.12) / 0.76)),
      );
      painter.paint(camera, Date.now(), window.scrollY / window.innerHeight);

      const label = tag.current;
      if (!pad || !label) return;
      const name = main!.querySelector("[data-pad] span")?.textContent ?? "";
      if (label.textContent !== name) label.firstElementChild!.textContent = name;
      const turn = turner(camera.longitude, camera.latitude);
      const [x, y, z] = turn(...placeOnEarth(pad.latitude, pad.longitude));
      const alpha = z > 0 ? clamp(1 - shown * 2.4) : 0;
      const [px, py] = [camera.x + x * camera.radius, camera.y - y * camera.radius];
      const box = main!.querySelector("[data-frame]")?.getBoundingClientRect();
      painter.paintPad(
        px,
        py,
        box,
        isStill.current ? 0.4 : (Date.now() % 1000) / 1000,
        alpha,
      );
      label.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      label.style.opacity = alpha.toFixed(3);
      label.toggleAttribute("data-left", px > window.innerWidth * 0.6);
    }

    function schedule() {
      frame ||= requestAnimationFrame(draw);
    }
    const onScroll = () => {
      isDirty = true;
      schedule();
    };
    const onPointer = ({ clientX, pointerType }: PointerEvent) => {
      if (pointerType === "mouse") lean = 1 - (2 * clientX) / window.innerWidth;
    };
    const onResize = () => {
      painter.resize(window.innerWidth, window.innerHeight);
      onScroll();
    };
    // The launch arrives later than the page, and brings the launch site with it.
    const arrivals = new MutationObserver(onScroll);
    arrivals.observe(sections[0], { childList: true, subtree: true });

    onResize();
    element.toggleAttribute("data-ready", true);
    void import("./land-dots.json").then(({ default: file }) => {
      if (isOver) return;
      painter.land = readLand(file);
      onScroll();
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      isOver = true;
      cancelAnimationFrame(frame);
      arrivals.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return (
    <main
      ref={root}
      className={styles.main}
      data-zone="deep"
      data-motion={allowed ? "" : undefined}
      data-paused={paused ? "" : undefined}
    >
      <canvas ref={canvas} className={styles.earth} aria-hidden="true" />
      {children}
      <p ref={tag} className={styles.pad} aria-hidden="true">
        <span />
      </p>
      {button}
    </main>
  );
}
