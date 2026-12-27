"use client";

import { useEffect, useRef, useState } from "react";
import { Choreography } from "./choreography";
import type { FlightMoment } from "./flight-moment";
import { clamp, hold } from "./sky";
import { SkyPainter, type Scene } from "./sky-painter";
import { onNewSize, Track } from "./track";
import styles from "./flight.module.css";

const wholeNumber = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** Counting takes this long, however fast somebody scrolls. */
const countingTime = 1800;

/** Runs a number to its real value, which screen readers get at once. */
function count(element: HTMLElement, from: number, to: number) {
  const start = performance.now();
  element.dataset.counting = String(start);
  const tick = (now: number) => {
    if (element.dataset.counting !== String(start)) return;
    const share = clamp((now - start) / countingTime);
    const eased = 1 - (1 - share) ** 4;
    element.textContent = wholeNumber.format(from + (to - from) * eased);
    if (share < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const figuresIn = (main: HTMLElement) => [
  ...main.querySelectorAll<HTMLElement>("[data-count]"),
];

/**
 * Starts a figure when it comes into view, from the value the reader saw last. Figures out of
 * view already wait at that value, so none shows its end before it counts. `check` looks
 * again after scrolling; `stop` puts the real values back.
 */
function countOnSight(main: HTMLElement) {
  const figures = figuresIn(main);
  const write = (figure: HTMLElement, value: number) => {
    delete figure.dataset.counting;
    figure.textContent = wholeNumber.format(value);
  };
  if (typeof IntersectionObserver === "undefined") return { check() {}, stop() {} };
  const onScreen = new Set<Element>();
  const seen = new Set<Element>();
  const last: Record<string, number> = {};
  function check() {
    for (const figure of figures) {
      // A pinned step can be on the screen before it is its turn to show.
      const show = onScreen.has(figure) && Boolean(figure.closest("[data-live]"));
      if (show === seen.has(figure)) continue;
      const name = figure.dataset.count!;
      if (show) {
        seen.add(figure);
        count(figure, last[name] ?? 0, Number(figure.dataset.value));
        last[name] = Number(figure.dataset.value);
      } else {
        seen.delete(figure);
      }
      for (const other of figures) {
        if (other.dataset.count === name && !seen.has(other))
          write(other, last[name] ?? 0);
      }
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) onScreen.add(target);
        else onScreen.delete(target);
      }
      check();
    },
    { rootMargin: "0px 0px -15% 0px" },
  );
  for (const figure of figures) {
    write(figure, 0);
    observer.observe(figure);
  }
  return {
    check,
    stop() {
      observer.disconnect();
      for (const figure of figures) write(figure, Number(figure.dataset.value));
    },
  };
}

/** Steps get longer once they move. This keeps what somebody is reading in the same place. */
function keepPlace(track: Track, end: HTMLElement | null, change: () => void) {
  const placeOf = () => [
    ...track.steps.map(({ top }) => top),
    end ? end.getBoundingClientRect().top + window.scrollY : Infinity,
  ];
  const middle = window.scrollY + window.innerHeight / 2;
  const before = placeOf();
  const reading = before.findLastIndex((top) => top <= middle);
  const scroll = window.scrollY;
  change();
  track.measure();
  if (reading === -1) return;
  const moved = placeOf()[reading] - before[reading];
  if (moved) window.scrollTo({ top: scroll + moved, behavior: "instant" });
}

/**
 * Lets values glide to where they should be. A mouse wheel moves the page in jumps; without
 * this the drawings and the light behind the text would jump along.
 */
class Glider {
  private values = new Map<HTMLElement, Map<string, { now: number; goal: number }>>();

  set(element: HTMLElement, name: string, goal: number) {
    const own = this.values.get(element) ?? new Map();
    this.values.set(element, own);
    const value = own.get(name);
    if (value) value.goal = goal;
    else {
      own.set(name, { now: goal, goal });
      element.style.setProperty(name, goal.toFixed(4));
    }
  }

  /** `share` is how much of the remaining way to go now: 1 arrives at once. */
  move(share: number) {
    for (const [element, own] of this.values) {
      for (const [name, value] of own) {
        const left = value.goal - value.now;
        if (left === 0) continue;
        value.now = Math.abs(left) < 0.0008 ? value.goal : value.now + left * share;
        element.style.setProperty(name, value.now.toFixed(4));
      }
    }
  }
}

interface Part {
  step: HTMLElement;
  marks: HTMLElement[];
  /** Where the drawing and the marked sentences are, for steps that scroll along. */
  drawing: number;
  sentences: { top: number; height: number }[];
}

function measureParts(steps: readonly HTMLElement[]): Part[] {
  const topOf = (element: Element) =>
    element.getBoundingClientRect().top + window.scrollY;
  return steps.map((step) => {
    const marks = [...step.querySelectorAll<HTMLElement>("[data-mark]")];
    return {
      step,
      marks,
      drawing: topOf(step.querySelector("[data-drawing]")!),
      sentences: marks.map((mark) => ({
        top: topOf(mark),
        height: mark.getBoundingClientRect().height,
      })),
    };
  });
}

/** Tells the style sheet how far each step is, as numbers from 0 to 1. */
function follow(part: Part, index: number, track: Track, glider: Glider) {
  const { step, marks } = part;
  const { screen, pinned } = track;
  const last = index === track.steps.length - 1;
  const top = track.steps[index].top - window.scrollY;
  const bottom = track.steps[index].bottom - window.scrollY;
  if (bottom < -screen || top > screen * 1.5) {
    // Out of sight, but the flight may still be on its way past this step.
    glider.set(step, "--p", top > 0 ? 0 : 1);
    step.removeAttribute("data-live");
    return;
  }
  let progress: number;
  if (pinned) {
    // From the moment the step can be seen until the next one takes over.
    const end = bottom - top - (last ? 1 : 1.65) * screen;
    progress = clamp((screen * 0.4 - top) / (screen * 0.4 + end));
  } else {
    progress = clamp((screen * 0.9 - (part.drawing - window.scrollY)) / (screen * 0.75));
  }
  glider.set(step, "--p", progress);
  glider.set(step, "--enter", clamp(1 - top / screen));
  const leave = pinned && !last ? 2 - bottom / screen : 0;
  step.toggleAttribute("data-live", !pinned || (top <= screen * 0.4 && leave < 0.6));

  marks.forEach((mark, at) => {
    const size = 0.72 / marks.length;
    const box = part.sentences[at];
    const share = pinned
      ? (progress - 0.2 - at * size) / size
      : (screen * 0.66 - (box.top - window.scrollY)) / (box.height + screen * 0.18);
    glider.set(mark, "--mark", clamp(share));
  });
}

/** The glow of an engine that burns on into the next step does not dip in between. */
function lightAt(steps: readonly HTMLElement[], position: number) {
  const before = steps[Math.max(Math.floor(position), 0)];
  const after = steps[Math.max(Math.ceil(position), 0)];
  if ([before, after].every((step) => step.querySelector("[data-fire]"))) return 1;
  return clamp((0.5 - Math.abs(position - Math.round(position))) * 8);
}

/**
 * Brings a story to life: the sky, the smoke, the counting and the movement that follows the
 * scroll position. Without it, or for people who ask for less motion, the page shows every
 * step in its final state.
 */
export function Flight({
  ids,
  scenes,
  night,
}: {
  ids: readonly string[];
  scenes: readonly Scene[];
  night: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const still = useRef(false);

  useEffect(() => {
    const wish = window.matchMedia?.("(prefers-reduced-motion: no-preference)");
    const update = () => setMoving(Boolean(wish?.matches));
    update();
    wish?.addEventListener("change", update);
    return () => wish?.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    still.current = paused;
    canvas.current?.parentElement?.toggleAttribute("data-paused", paused);
    // Draws one more picture, or starts the drawing again.
    window.dispatchEvent(new Event("scroll"));
  }, [paused]);

  useEffect(() => {
    const element = canvas.current;
    const main = element?.parentElement;
    if (!moving || !element || !main) return;
    const steps = ids.flatMap((id) => document.getElementById(id) ?? []);
    const painter = new SkyPainter(element, scenes, night);
    let frame = 0;
    let before = performance.now();
    let scrolled = true;
    const track = new Track(steps);
    let parts: Part[] = [];
    /** Below 0 the reader is still on the way from the opening to the first step. */
    const placeOf = () => {
      const top = track.steps[0].top - window.scrollY;
      return top > 0 && track.pinned ? -clamp(top / track.screen) : track.position();
    };
    const opening = main.querySelector<HTMLElement>("[data-opening]")!;
    const choreography = new Choreography(opening, steps, track);
    let together = false;
    const lastScene = steps[steps.length - 1].firstElementChild!;
    /** A 3D model may follow along. */
    const tell = (detail: FlightMoment | null) =>
      main.dispatchEvent(new CustomEvent("flight", { detail }));
    const glider = new Glider();
    const counting = countOnSight(main);

    function draw(now: number) {
      frame = 0;
      // A slow or sleeping page must not make everything jump.
      const frames = clamp((now - before) / 16.7, 0, 3);
      before = now;
      const flying = track.steps[steps.length - 1].bottom > window.scrollY;
      main!.toggleAttribute("data-flying", flying);
      const position = placeOf();
      const { pinned } = track;
      if (scrolled) {
        scrolled = false;
        parts.forEach((part, index) => follow(part, index, track, glider));
        counting.check();
      }
      const share = still.current || !flying ? 1 : 1 - 0.9 ** frames;
      glider.move(share);
      shown += (position - shown) * share;
      if (Math.abs(position - shown) < 0.0005) shown = position;
      if (pinned) {
        steps.forEach((step, index) => {
          step.style.setProperty("--arrive", clamp(shown - index + 1).toFixed(4));
          const last = index === steps.length - 1;
          step.style.setProperty(
            "--depart",
            last ? "0" : clamp(shown - index).toFixed(4),
          );
        });
        opening.style.setProperty("--away", clamp(shown + 1).toFixed(4));
        choreography.update(shown);
      } else if (together) choreography.stop();
      together = pinned;
      tell(
        pinned
          ? {
              position: shown,
              places: choreography.places,
              shift:
                shown < 0
                  ? Math.max(track.steps[0].top - track.screen - window.scrollY, 0)
                  : Math.min(lastScene.getBoundingClientRect().top, 0),
              now: still.current ? 0 : now,
            }
          : null,
      );
      if (!flying) return;
      const nearest = Math.max(Math.round(shown), 0);
      painter.paint(
        hold(Math.max(shown, 0)),
        window.scrollY / window.innerHeight,
        still.current ? 0 : now,
        still.current ? 0 : frames,
        // A model brings its own fire and smoke.
        still.current || main!.dataset.scene === "own" ? undefined : steps[nearest],
        pinned ? lightAt(steps, shown) : 1,
      );
      if (!still.current) frame = requestAnimationFrame(draw);
    }
    const onScroll = () => {
      scrolled = true;
      frame ||= requestAnimationFrame(draw);
    };
    /** A link in a step that is out of sight brings that step into view. */
    const onFocus = ({ target }: FocusEvent) => {
      const step = steps.find((step) => step.contains(target as Node));
      if (step && !step.hasAttribute("data-live")) {
        step.scrollIntoView({ behavior: "instant" });
      }
    };
    const measure = () => {
      track.measure();
      parts = measureParts(steps);
      choreography.measure();
      painter.resize();
      onScroll();
    };

    keepPlace(track, document.getElementById("numbers"), () =>
      main.setAttribute("data-motion", ""),
    );
    let shown = placeOf();
    const stopMeasuring = onNewSize(measure);
    measure();
    main.addEventListener("focusin", onFocus);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      main.removeEventListener("focusin", onFocus);
      window.removeEventListener("scroll", onScroll);
      stopMeasuring();
      main.removeAttribute("data-motion");
      main.removeAttribute("data-flying");
      counting.stop();
      choreography.stop();
      tell(null);
      opening.style.removeProperty("--away");
      for (const step of steps) {
        step.removeAttribute("data-live");
        for (const name of ["--p", "--enter", "--arrive", "--depart"])
          step.style.removeProperty(name);
        for (const mark of step.querySelectorAll("[data-mark]")) {
          mark.removeAttribute("style");
        }
      }
    };
  }, [moving, ids, scenes, night]);

  return (
    <>
      <canvas ref={canvas} className={styles.sky} aria-hidden="true" />
      {moving && (
        <button
          type="button"
          className={styles.pause}
          onClick={() => setPaused((value) => !value)}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d={paused ? "M2 1L11 6L2 11Z" : "M2 1H5V11H2ZM7 1H10V11H7Z"} />
          </svg>
          <span>{paused ? "Play effects" : "Pause effects"}</span>
        </button>
      )}
    </>
  );
}
