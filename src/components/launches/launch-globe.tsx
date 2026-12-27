"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { type Camera, EarthPainter, placeOnEarth, readLand, turner } from "../home/earth";
import { useMotion } from "../motion";
import ui from "../ui.module.css";
import styles from "./launches.module.css";

export interface Place {
  latitude: number;
  longitude: number;
  name: string;
}

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/**
 * The Earth behind the list. It turns to the launch site of the launch you are looking at.
 * On a narrow screen it fills the first screen and scrolls away with it.
 */
export function LaunchGlobe({
  place,
  places,
  children,
}: {
  place?: Place;
  places: Place[];
  children: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLParagraphElement>(null);
  const { allowed, paused, moving, button } = useMotion();
  const latest = useRef({ place, places, moving, allowed });
  const wake = useRef<() => void>(undefined);

  useEffect(() => {
    latest.current = { place, places, moving, allowed };
    wake.current?.();
  }, [place, places, moving, allowed]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !element.getContext("2d")) return;
    const painter = new EarthPainter(element);
    let isOver = false;
    let frame = 0;
    let before = 0;
    let last = 0;
    let isDirty = true;
    let spot: Place | undefined;
    /** Where the camera looks. It glides there. */
    let view: { longitude: number; latitude: number } | undefined;
    let alpha = 0;

    function draw(now: number) {
      frame = 0;
      const { place, places, moving, allowed } = latest.current;
      const frames = Math.min(Math.max((now - before) / 16.7, 0), 3);
      before = now;
      const pace = allowed ? 1 - 0.93 ** frames : 1;
      const goal = {
        longitude: (place?.longitude ?? -30) - 12,
        latitude: Math.min(Math.max((place?.latitude ?? 20) - 14, -40), 40),
      };
      view ??= goal;
      const turn = ((((goal.longitude - view.longitude + 180) % 360) + 360) % 360) - 180;
      const lift = goal.latitude - view.latitude;
      view.longitude += turn * pace;
      view.latitude += lift * pace;
      const isTurning = Math.abs(turn) + Math.abs(lift) > 0.05;
      // The light goes out at the old place and on at the new one.
      if (spot !== place) {
        alpha = allowed ? alpha - 0.12 * frames : 0;
        if (alpha <= 0) spot = place;
      }
      if (spot === place) alpha = allowed ? alpha + (1 - alpha) * 0.08 * frames : 1;
      const isBusy = isTurning || spot !== place || (allowed && alpha < 0.99);

      if (isDirty || isBusy || now - last > 30) {
        last = now;
        isDirty = false;
        paint(view, clamp(alpha), places, moving);
      }
      if (isBusy || moving) schedule();
    }

    function paint(
      view: { longitude: number; latitude: number },
      alpha: number,
      places: Place[],
      moving: boolean,
    ) {
      const [width, height] = [window.innerWidth, window.innerHeight];
      const wide = width >= 960;
      const radius = wide ? Math.min(width * 0.2, height * 0.39) : width * 0.62;
      const camera: Camera = {
        x: width * (wide ? 0.78 : 0.62),
        y: wide ? height * 0.54 : height * 0.66 + radius - window.scrollY,
        radius,
        ...view,
        // On a narrow screen only the top of the Earth shows, so the place moves up.
        latitude: view.latitude - (wide ? 0 : 22),
        satellites: 0,
      };
      painter.paint(camera, Date.now(), window.scrollY / height);
      painter.paintPlaces(places, camera, 0.55);
      const label = tag.current;
      if (!label) return;
      label.style.opacity = "0";
      if (!spot) return;
      const [x, y, z] = turner(
        camera.longitude,
        camera.latitude,
      )(...placeOnEarth(spot.latitude, spot.longitude));
      if (z <= 0) return;
      const [px, py] = [camera.x + x * radius, camera.y - y * radius];
      const beat = moving ? (Date.now() % 1000) / 1000 : 0.4;
      painter.paintPad(px, py, undefined, beat, alpha);
      if (label.textContent !== spot.name) {
        label.firstElementChild!.textContent = spot.name;
      }
      label.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      label.style.opacity = alpha.toFixed(3);
      label.toggleAttribute("data-left", px > width - 190);
    }

    function schedule() {
      if (document.hidden) return;
      frame ||= requestAnimationFrame(draw);
    }
    const refresh = () => {
      isDirty = true;
      schedule();
    };
    wake.current = refresh;
    const onResize = () => {
      painter.resize(window.innerWidth, window.innerHeight);
      refresh();
    };
    onResize();
    void import("../home/land-dots.json").then(({ default: file }) => {
      if (isOver) return;
      painter.land = readLand(file);
      refresh();
    });
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      isOver = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return (
    <div
      data-motion={allowed ? "" : undefined}
      data-paused={paused ? "" : undefined}
      className={styles.stage}
    >
      <canvas ref={canvas} className={ui.backdrop} aria-hidden="true" />
      <p ref={tag} className={styles.tag} aria-hidden="true">
        <span />
      </p>
      {children}
      {button}
    </div>
  );
}
