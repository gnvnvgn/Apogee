"use client";

import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { useMotion } from "../motion";
import { TurnButtons } from "../turn-buttons";
import styles from "./launch-orbit.module.css";
import type { OrbitScene } from "./orbit-view";

type View = NonNullable<ReturnType<typeof import("./orbit-view").makeOrbitView>>;

/**
 * Earth behind the first screen of a launch, with the path of the flight around it. Drag it
 * to look from another side. Without 3D, `children` shows a flat sketch.
 */
export function LaunchOrbit({
  latitude,
  longitude,
  orbit,
  time,
  place,
  goal,
  label,
  children,
}: OrbitScene & {
  /** The name beside the launch site. */
  place: string;
  /** The name beside what the flight leaves Earth for. */
  goal?: string;
  /** What there is to see, for who cannot see it. */
  label: string;
  children?: ReactNode;
}) {
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const site = useRef<HTMLSpanElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const view = useRef<View>(undefined);
  const held = useRef<{ x: number; y: number }>(undefined);
  const { moving, allowed, button } = useMotion();
  const wish = useRef(moving);

  useEffect(() => {
    wish.current = moving;
    view.current?.move(moving);
  }, [moving]);

  useEffect(() => {
    const [box, element, inner] = [room.current, canvas.current, slot.current];
    if (!box || !element || !inner || typeof WebGLRenderingContext === "undefined")
      return;
    let isOver = false;
    const fit = () => {
      const from = box.getBoundingClientRect();
      const { left, top, width, height } = inner.getBoundingClientRect();
      view.current?.fit({ x: left - from.left, y: top - from.top, width, height });
    };
    const size = new ResizeObserver(fit);
    void import("./orbit-view").then(({ makeOrbitView }) => {
      if (isOver) return;
      const scene = { latitude, longitude, orbit, time };
      const made = makeOrbitView(element, scene, {
        site: site.current,
        goal: end.current,
      });
      if (!made) return;
      view.current = made;
      made.move(wish.current);
      size.observe(box);
      size.observe(inner);
      box.dataset.three = "";
    });
    return () => {
      isOver = true;
      size.disconnect();
      view.current?.stop();
      view.current = undefined;
      delete box.dataset.three;
    };
  }, [latitude, longitude, orbit, time]);

  function onPointerMove(event: PointerEvent) {
    if (!held.current) return;
    const [dx, dy] = [event.clientX - held.current.x, event.clientY - held.current.y];
    // On a touch screen, up and down scrolls the page.
    view.current?.drag(dx, event.pointerType === "mouse" ? dy : 0);
    held.current = { x: event.clientX, y: event.clientY };
  }
  const letGo = () => {
    held.current = undefined;
    view.current?.hold(false);
  };

  return (
    <div
      ref={room}
      className={styles.room}
      onPointerDown={(event) => {
        if (event.button || (event.target as Element).closest("button, a")) return;
        held.current = { x: event.clientX, y: event.clientY };
        view.current?.hold(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={slot} className={styles.slot} role="img" aria-label={label}>
        <div className={styles.flat}>{children}</div>
      </div>
      <div className={styles.marks} aria-hidden="true">
        <span ref={site}>{place}</span>
        {goal && <span ref={end}>{goal}</span>}
      </div>
      <div className={styles.controls}>
        <TurnButtons
          label="Turn the Earth"
          onTurn={(way) => view.current?.turn(way * -40)}
        >
          {allowed && orbit && (
            <button type="button" onClick={() => view.current?.again()}>
              Launch again
            </button>
          )}
        </TurnButtons>
      </div>
      {button}
    </div>
  );
}
