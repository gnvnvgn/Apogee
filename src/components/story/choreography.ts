import { clamp } from "./sky";
import type { Track } from "./track";

/** Where a part of a rocket is on the screen, how large it is and which way it points. */
export interface Pose {
  x: number;
  y: number;
  scale: number;
  /** In radians. */
  angle: number;
}

/** Slow at both ends, so a movement never starts or stops with a jerk. */
export const ease = (share: number) => share * share * (3 - 2 * share);

/** A pose on the way from one to the other. It turns the short way round. */
export function between(from: Pose, to: Pose, share: number): Pose {
  const turn = Math.atan2(
    Math.sin(to.angle - from.angle),
    Math.cos(to.angle - from.angle),
  );
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    scale: from.scale * (to.scale / from.scale) ** share,
    angle: from.angle + turn * share,
  };
}

interface Place {
  svg: SVGSVGElement;
  /** Where the box of the drawing is on the screen. */
  x: number;
  y: number;
  /** From the units of the drawing to pixels in its box. */
  scale: DOMMatrix;
}

const svgIn = (root: HTMLElement) =>
  root.querySelector<SVGSVGElement>("[data-drawing] svg, figure svg")!;

/** The part that two drawings share. What falls off in the second one cannot lead the way. */
export function sharedBody(from: SVGSVGElement, to: SVGSVGElement) {
  for (const next of to.querySelectorAll<SVGGElement>("[data-body]:not([data-loose])")) {
    const last = from.querySelector<SVGGElement>(`[data-body="${next.dataset.body}"]`);
    if (last) return [last, next] as const;
  }
}

/** The middle of a part, in its own coordinates. */
function middleOf(body: SVGGElement) {
  if (body.dataset.middle) return { x: 0, y: Number(body.dataset.middle) };
  const { x, y, width, height } = body.getBBox();
  return { x: x + width / 2, y: y + height / 2 };
}

function poseOf(matrix: DOMMatrix, { x, y }: { x: number; y: number }): Pose {
  return {
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f,
    scale: Math.hypot(matrix.a, matrix.b),
    angle: Math.atan2(matrix.b, matrix.a),
  };
}

const inDrawing = (body: SVGGElement) => {
  const { a, b, c, d, e, f } = body.getCTM()!;
  return new DOMMatrix([a, b, c, d, e, f]);
};

/** From the units of a drawing to pixels in its box. A drawing fits its box, in the middle. */
function scaleOf(svg: SVGSVGElement) {
  const { x, y, width, height } = svg.viewBox.baseVal;
  const scale = Math.min(svg.clientWidth / width, svg.clientHeight / height);
  return new DOMMatrix()
    .translate(svg.clientWidth / 2, svg.clientHeight / 2)
    .scale(scale)
    .translate(-x - width / 2, -y - height / 2);
}

const partsOf = (svg: SVGSVGElement, name: string) =>
  svg.querySelectorAll<SVGGElement>(`[data-${name}]`);

/**
 * Makes one flight of the separate drawings. Between two steps the part they share moves,
 * turns and grows from its place in the one to its place in the other. Both drawings follow
 * that movement exactly, so nobody sees the moment when the next one takes over.
 */
export class Choreography {
  places: Place[] = [];
  private middles = new WeakMap<Element, { x: number; y: number }>();

  constructor(
    private opening: HTMLElement,
    private steps: readonly HTMLElement[],
    private track: Track,
  ) {}

  /** The scenes stand still, so their places only change with the size of the window. */
  measure() {
    this.places = [this.opening, ...this.steps].map((root, index) => {
      const svg = svgIn(root);
      const box = svg.parentElement!.getBoundingClientRect();
      const scene = index > 0 && root.firstElementChild!.getBoundingClientRect();
      const top = scene
        ? scene.top
        : // The place it has when the first step comes into view.
          this.track.steps[0].top - this.track.screen - window.scrollY;
      return { svg, x: box.x, y: box.y - top, scale: scaleOf(svg) };
    });
  }

  /** `position` is -1 at the opening, 0 at the first step, 1 at the second, and so on. */
  update(position: number) {
    const first = Math.floor(position);
    const share = position - first;
    this.steps.forEach((step, index) => {
      const seen = index === first || (index === first + 1 && share > 0);
      const { style } = svgIn(step);
      style.visibility = seen ? "" : "hidden";
      if (!seen || share === 0) {
        style.transform = "";
        style.opacity = "";
        this.settle(svgIn(step));
      }
    });
    svgIn(this.opening).style.visibility = first < 0 && share === 0 ? "" : "hidden";
    if (share === 0 || first + 1 >= this.steps.length) return;

    const from = this.places[first + 1];
    const to = this.places[first + 2];
    if (!from || !to) return;
    const bodies = sharedBody(from.svg, to.svg);
    if (!bodies) return;
    const [last, next] = bodies;
    let middle = this.middles.get(next);
    if (!middle) this.middles.set(next, (middle = middleOf(next)));

    const start = inDrawing(last);
    const end = inDrawing(next);
    const zoomed = first < 0 ? this.chosenPart(from.svg).multiply(start) : start;
    const at = between(
      poseOf(new DOMMatrix().translate(from.x, from.y).multiply(zoomed), middle),
      poseOf(new DOMMatrix().translate(to.x, to.y).multiply(end), middle),
      ease(clamp((share - 0.04) / 0.92)),
    );
    // Seen from another side: the ship rolls until you see its edge, and then on.
    const rolls = last.dataset.view !== next.dataset.view;
    const roll = rolls
      ? Math.max(Math.abs(Math.cos(Math.PI * clamp((share - 0.18) / 0.6))), 0.2)
      : 1;
    const follow = ({ svg, x, y, scale }: Place, body: DOMMatrix, seen: number) => {
      const matrix = new DOMMatrix()
        .translate(at.x - x, at.y - y)
        .rotate((at.angle * 180) / Math.PI)
        .scale(at.scale * roll, at.scale)
        .translate(-middle.x, -middle.y)
        .multiply(body.inverse());
      svg.style.transform = matrix.toString();
      // The ground, the sea and the path do not fly along.
      const scenery = partsOf(svg, "scenery");
      if (!scenery.length) return;
      const still = scale.inverse().multiply(matrix.inverse()).multiply(scale);
      for (const part of scenery) {
        part.style.transform = still.toString();
        part.style.opacity = String(seen);
      }
    };
    follow(to, end, clamp((share - 0.55) / 0.35));
    if (first < 0) {
      to.svg.style.opacity = "";
      this.lightUp(from.svg, to.svg, share);
      return;
    }
    follow(from, start, 1 - clamp((share - 0.05) / 0.35));
    if (rolls) {
      // Loose parts do not roll along with the ship.
      for (const part of partsOf(from.svg, "loose"))
        part.style.opacity = String(1 - clamp(share / 0.2));
      for (const part of partsOf(to.svg, "late"))
        part.style.opacity = String(clamp((share - 0.62) / 0.25));
    }
    // The next drawing appears on top. Only then does the last one, now hidden, go away. What
    // they share stays solid, so only the differences fade, and slowly.
    const [comes, coming] = rolls ? [0.42, 0.1] : [0.24, 0.36];
    const [goes, going] = rolls ? [0.46, 0.08] : [0.6, 0.24];
    to.svg.style.opacity = String(ease(clamp((share - comes) / coming)));
    from.svg.style.opacity = String(1 - ease(clamp((share - goes) / going)));
  }

  /** The opening may show one part larger. The flight then starts from there. */
  private chosenPart(svg: SVGSVGElement) {
    const { transform } = getComputedStyle(svg);
    if (transform === "none") return new DOMMatrix();
    const x = svg.parentElement!.clientWidth / 2;
    const y = svg.clientHeight / 2;
    return new DOMMatrix()
      .translate(x, y)
      .multiply(new DOMMatrix(transform))
      .translate(-x, -y);
  }

  /** Parts that were dimmed in the opening become bright again on the way. */
  private lightUp(from: SVGSVGElement, to: SVGSVGElement, share: number) {
    const chosen = from.querySelector<SVGGElement>("[data-on]")?.dataset.part;
    for (const part of to.querySelectorAll<SVGGElement>("[data-part]")) {
      const dim = chosen !== undefined && part.dataset.part !== chosen;
      part.style.opacity = dim ? String(0.25 + 0.75 * clamp(share * 3)) : "";
    }
  }

  private settle(svg: SVGSVGElement) {
    for (const name of ["scenery", "loose", "late"]) {
      for (const { style } of partsOf(svg, name)) {
        style.transform = "";
        style.opacity = "";
      }
    }
  }

  /** Puts every drawing back in its own place. */
  stop() {
    for (const root of [this.opening, ...this.steps]) {
      const { style } = svgIn(root);
      style.visibility = "";
      if (root === this.opening) continue;
      style.transform = "";
      style.opacity = "";
      this.settle(svgIn(root));
    }
  }
}
