"use client";

import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import { useSceneProgress } from "../scroll-scene";
import ui from "../ui.module.css";
import type { LineUp } from "./line-up";
import styles from "./timeline.module.css";

/** So long without scrolling, in milliseconds, and the camera goes to the nearest rocket. */
const REST = 110;

interface Drag {
  id: number;
  x: number;
  y: number;
  /** The place in the row, and how fast it changes per second. */
  at: number;
  speed: number;
  time: number;
  isMoving: boolean;
}

/**
 * The walk along all rockets. The page stands still while the camera moves along the row. A
 * short scroll passes several rockets. Whoever stops, stops in front of one.
 * Each rocket has its words in an element with `data-rocket`. The 3D code loads when the page
 * is there; until then, and in browsers without 3D, the flat drawings show.
 */
export function Walk({
  rockets,
  labelledBy,
  children,
}: {
  rockets: readonly { id: string; height: number; name: string }[];
  labelledBy: string;
  children: ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lineUp = useRef<LineUp>(undefined);
  const place = useRef(-1);
  /** Without a scene that stands still, no rocket is the chosen one. */
  const isRow = useRef(true);
  const move = useRef<(goal: number, isScrolling: boolean) => void>(undefined);
  /** Puts the camera at a place at once, while somebody holds the row. */
  const hold = useRef<(at: number) => void>(undefined);
  const drag = useRef<Drag>(undefined);
  const router = useRouter();
  /** The name above the rocket under the mouse. It stays right while the page scrolls. */
  const tag = useRef<HTMLParagraphElement>(null);
  const mouse = useRef<{ x: number; y: number }>(undefined);
  const pointed = useRef<number>(undefined);
  /** A little more than the number of steps, so the last rocket stays for a moment. */
  const steps = rockets.length + 0.6;

  useSceneProgress(section, (progress) => {
    const pinned = section.current!.firstElementChild!;
    isRow.current = progress === 1 && getComputedStyle(pinned).position !== "sticky";
    move.current?.(Math.min(progress * steps, rockets.length) - 1, progress < 1);
  });

  /** Shows the words of the rocket that the camera is at. */
  function mark() {
    const element = section.current!;
    const at = place.current;
    const active = isRow.current || at < -0.45 ? -1 : Math.round(at);
    for (const words of element.querySelectorAll<HTMLElement>("[data-rocket]")) {
      words.toggleAttribute("data-on", Number(words.dataset.rocket) === active);
    }
    const strip = element.querySelector("nav ul");
    element.querySelectorAll<HTMLElement>("nav a").forEach((link, i) => {
      const isNow = i === active;
      if (isNow === link.hasAttribute("aria-current")) return;
      if (!isNow) return link.removeAttribute("aria-current");
      link.setAttribute("aria-current", "true");
      strip?.scrollTo?.({ left: link.offsetLeft - strip.clientWidth / 2 });
    });
    element.style.setProperty("--away", Math.min(1, (at + 1) / 0.42).toFixed(3));
    lineUp.current?.show(at);
    point();
  }

  function point() {
    const [element, label, at] = [section.current, tag.current, mouse.current];
    if (!element || !label) return;
    const box = canvas.current!.getBoundingClientRect();
    const found =
      at && !drag.current?.isMoving && !isRow.current
        ? lineUp.current?.find(at.x - box.left, at.y - box.top)
        : undefined;
    pointed.current = found?.index;
    element.toggleAttribute("data-pointed", Boolean(found));
    label.toggleAttribute("data-on", Boolean(found));
    if (!found) return;
    const { name, height } = rockets[found.index];
    label.firstElementChild!.textContent = name;
    label.lastElementChild!.textContent = `${height} m`;
    const half = label.offsetWidth / 2 + 12;
    const x = Math.min(Math.max(found.x, half), box.width - half);
    const y = Math.max(found.y, 130);
    label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  const latest = useRef(mark);
  useEffect(() => {
    latest.current = mark;
  });

  /** The camera is heavy: it speeds up and slows down, also when the goal changes. */
  useEffect(() => {
    let frame = 0;
    let goal = -1;
    let speed = 0;
    let before = 0;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const step = (now: number) => {
      frame = 0;
      const seconds = Math.min(Math.max((now - before) / 1000, 0.004), 0.034);
      before = now;
      const pull = 13;
      speed += (pull * pull * (goal - place.current) - 2 * pull * speed) * seconds;
      place.current += speed * seconds;
      const isThere = Math.abs(goal - place.current) < 0.0008 && Math.abs(speed) < 0.004;
      if (isThere) [place.current, speed] = [goal, 0];
      else frame = requestAnimationFrame(step);
      latest.current();
    };
    const go = () => {
      frame ||= requestAnimationFrame(step);
    };
    hold.current = (at) => {
      clearTimeout(rest);
      [goal, speed] = [at, 0];
      place.current = at;
      latest.current();
    };
    move.current = (to, isScrolling) => {
      // The page follows the hand here, not the other way round.
      if (drag.current?.isMoving) return;
      clearTimeout(rest);
      goal = to;
      go();
      if (!isScrolling) return;
      rest = setTimeout(() => {
        // Just below the top the whole row stays in view.
        goal = to < -0.6 ? -1 : Math.max(0, Math.round(to));
        go();
      }, REST);
    };
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(rest);
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const scene = section.current;
    const wish = window.matchMedia?.(
      "(prefers-reduced-motion: no-preference) and (height >= 32rem)",
    );
    if (!element || !scene || !wish) return;
    const giveUp = () => {
      scene.dataset.three = "none";
    };
    if (typeof WebGLRenderingContext === "undefined") return giveUp();
    let isOver = false;
    let isLoading = false;
    const load = () => {
      if (!wish.matches || isLoading) return;
      isLoading = true;
      void import("./line-up").then(({ makeLineUp }) => {
        if (isOver) return;
        const marks = [...scene.querySelectorAll<HTMLElement>("[data-metres]")];
        const made = makeLineUp(element, rockets, marks);
        if (!made) return giveUp();
        lineUp.current = made;
        made.show(place.current);
        scene.dataset.three = "";
      }, giveUp);
    };
    load();
    wish.addEventListener("change", load);
    const size = new ResizeObserver(() => lineUp.current?.resize());
    size.observe(element);
    return () => {
      isOver = true;
      wish.removeEventListener("change", load);
      size.disconnect();
      lineUp.current?.stop();
      lineUp.current = undefined;
      delete scene.dataset.three;
    };
  }, [rockets]);

  const isPinned = () =>
    getComputedStyle(section.current!.firstElementChild!).position === "sticky";

  /** Scrolls the page to where the camera is at a place in the row. */
  function scrollToPlace(at: number, behavior: ScrollBehavior) {
    const element = section.current!;
    const top = element.getBoundingClientRect().top + window.scrollY;
    const room = element.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (room * (at + 1)) / steps, behavior });
  }

  /** Grab the row and pull it along, with a mouse, a pen or a finger. */
  function onPointerDown(event: PointerEvent) {
    const target = event.target as Element;
    if (event.button !== 0 || target.closest("a, button, nav, [popover]")) return;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: place.current,
      speed: 0,
      time: event.timeStamp,
      isMoving: false,
    };
  }

  function onPointerMove(event: PointerEvent) {
    const start = drag.current;
    if (event.pointerType === "mouse") {
      const isFree = !(event.target as Element).closest("a, button, nav, [popover]");
      mouse.current = isFree ? { x: event.clientX, y: event.clientY } : undefined;
      point();
    }
    if (!start || start.id !== event.pointerId) return;
    const by = event.clientX - start.x;
    if (!start.isMoving) {
      const isSideways = Math.abs(by) > Math.abs(event.clientY - start.y);
      if (Math.abs(by) < 6 || !isSideways) return;
      start.isMoving = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      section.current!.dataset.held = "";
      window.getSelection()?.removeAllRanges();
    }
    start.x = event.clientX;
    const row = section.current!.querySelector("ol")!;
    if (!isPinned()) {
      if (event.pointerType === "mouse") row.scrollLeft -= by;
      return;
    }
    const step = -by / (lineUp.current?.pace(start.at) ?? 160);
    const seconds = Math.max(event.timeStamp - start.time, 1) / 1000;
    start.time = event.timeStamp;
    start.speed += (step / seconds - start.speed) * 0.35;
    start.at = Math.min(Math.max(start.at + step, -1), rockets.length - 1);
    hold.current?.(start.at);
    scrollToPlace(start.at, "instant");
  }

  /** Letting go gives a little push, and then the camera stops in front of a rocket. */
  function onPointerUp(event: PointerEvent) {
    const start = drag.current;
    drag.current = undefined;
    if (!start) return;
    if (!start.isMoving) {
      const isClick = event.type === "pointerup" && event.pointerType === "mouse";
      if (isClick && pointed.current !== undefined) {
        router.push(`/rockets/${rockets[pointed.current].id}`);
      }
      return;
    }
    delete section.current!.dataset.held;
    if (!isPinned()) return;
    const isFresh = event.timeStamp - start.time < 90;
    const far = start.at + (isFresh ? start.speed * 0.22 : 0);
    const to = far < -0.6 ? -1 : Math.round(far);
    const goal = Math.min(Math.max(to, -1), rockets.length - 1);
    scrollToPlace(goal, "instant");
    move.current?.(goal, false);
  }

  /** The links below the row bring you to a rocket. */
  function onClick(event: MouseEvent) {
    const link = (event.target as Element).closest<HTMLElement>("a[data-to]");
    if (!link || !isPinned()) return;
    event.preventDefault();
    scrollToPlace(Number(link.dataset.to), "smooth");
  }

  return (
    <section
      ref={section}
      className={`${ui.scene} ${styles.walk}`}
      aria-labelledby={labelledBy}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => {
        mouse.current = undefined;
        point();
      }}
    >
      <div className={ui.pinned}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        {children}
        <p ref={tag} className={styles.name} aria-hidden="true">
          <b />
          <span />
        </p>
      </div>
    </section>
  );
}
