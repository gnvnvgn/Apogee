import { clamp } from "./sky";

/** A box on the page, in pixels from the top of the document. */
interface Box {
  top: number;
  bottom: number;
}

/**
 * Where the steps of a flight are on the page. It measures once, and again when the page
 * changes size, so following the scroll position does not make the browser lay out the page.
 */
export class Track {
  screen = 0;
  /** On larger screens the scenes stand still, one on top of the other. */
  pinned = false;
  steps: Box[] = [];

  constructor(private elements: readonly HTMLElement[]) {
    this.measure();
  }

  measure() {
    const scene = this.elements[0]?.firstElementChild;
    this.pinned = Boolean(
      scene && ["fixed", "sticky"].includes(getComputedStyle(scene).position),
    );
    this.screen = window.innerHeight;
    // A pinned step starts one screen early: that is where it takes over from the last one.
    const lead = this.pinned ? this.screen : 0;
    this.steps = this.elements.map((element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return { top: top + window.scrollY + lead, bottom: bottom + window.scrollY };
    });
  }

  /** Where the reader is between the steps: 0 at the first, 1 at the second, and so on. */
  position() {
    const { steps, screen } = this;
    const last = steps.length - 1;
    if (this.pinned) {
      const next = steps.findIndex(({ top }, at) => at > 0 && top > window.scrollY);
      if (next === -1) return last;
      return next - 1 + clamp(1 - (steps[next].top - window.scrollY) / screen);
    }
    const middle = window.scrollY + screen / 2;
    const centres = steps.map(({ top, bottom }) => (top + bottom) / 2);
    const next = centres.findIndex((centre) => centre > middle);
    if (next === 0) return 0;
    if (next === -1) return last;
    return next - 1 + (middle - centres[next - 1]) / (centres[next] - centres[next - 1]);
  }
}

/** Runs `measure` when the page gets another size. Returns how to stop. */
export function onNewSize(measure: () => void) {
  window.addEventListener("resize", measure);
  const observer =
    typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
  observer?.observe(document.body);
  return () => {
    window.removeEventListener("resize", measure);
    observer?.disconnect();
  };
}
