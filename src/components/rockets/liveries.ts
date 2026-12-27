import { CylinderGeometry, Mesh, MeshStandardMaterial, RepeatWrapping } from "three";
import { paintTexture, series } from "../three/studio";

/**
 * What is painted on each rocket: bands, words, flags and soot. We looked at photos and drew
 * simple versions of our own. Company logos are left out.
 */
export interface Coat {
  from: number;
  to: number;
  radius: number;
  x?: number;
  paint: (brush: Brush) => void;
}

type FlagName =
  "us" | "china" | "india" | "japan" | "nz" | "fr" | "de" | "it" | "be" | "eu";

const navy = "#1f3f7f";
const red = "#a92832";
const dark = "#1b1d20";

/** Paints on an unrolled hull. Angles are in degrees, 0 is towards us. Heights in metres. */
class Brush {
  constructor(
    readonly c: CanvasRenderingContext2D,
    private width: number,
    private height: number,
    private coat: Coat,
  ) {}

  private get metre() {
    return this.height / (this.coat.to - this.coat.from);
  }
  private x = (angle: number) => this.width * (0.5 + angle / 360);
  private y = (metres: number) => (this.coat.to - metres) * this.metre;

  ring(from: number, to: number, colour: string) {
    this.c.fillStyle = colour;
    this.c.fillRect(0, this.y(to), this.width, (to - from) * this.metre);
  }

  /** A field from one angle to another. */
  field(left: number, right: number, from: number, to: number, colour: string) {
    this.c.fillStyle = colour;
    this.c.fillRect(
      this.x(left),
      this.y(to),
      this.x(right) - this.x(left),
      (to - from) * this.metre,
    );
  }

  /** Upright teeth, as on an open frame between two stages. */
  zigzag(from: number, to: number, count: number, colour: string) {
    const { c } = this;
    c.strokeStyle = colour;
    c.lineWidth = 0.16 * this.metre;
    c.beginPath();
    for (let i = 0; i <= count * 2; i++) {
      c.lineTo((this.width * i) / count / 2, this.y(i % 2 ? to : from));
    }
    c.stroke();
  }

  /** Letters below each other, or in a line that runs up the hull or around it. */
  word(
    text: string,
    angle: number,
    y: number,
    size: number,
    colour: string,
    way: "stack" | "up" | "around" = "stack",
  ) {
    const { c, metre } = this;
    c.fillStyle = colour;
    c.font = `700 ${size * metre}px Archivo, "Noto Sans SC", "Microsoft YaHei", Arial, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.save();
    c.translate(this.x(angle), this.y(y));
    if (way === "up") c.rotate(-Math.PI / 2);
    if (way === "stack") {
      const letters = [...text];
      letters.forEach((letter, i) =>
        c.fillText(letter, 0, (i - (letters.length - 1) / 2) * size * metre * 1.02),
      );
    } else c.fillText(text, 0, 0);
    c.restore();
  }

  /** Any shape, through points of (angle, metres) with soft corners between them. */
  shape(points: [angle: number, y: number][], colour: string) {
    const { c } = this;
    c.fillStyle = colour;
    c.beginPath();
    const at = points.map(([angle, y]) => [this.x(angle), this.y(y)] as const);
    const half = (i: number) => {
      const [a, b] = [at[i % at.length], at[(i + 1) % at.length]];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
    };
    c.moveTo(...half(0));
    for (let i = 1; i <= at.length; i++) {
      c.quadraticCurveTo(...at[i % at.length], ...half(i));
    }
    c.fill();
  }

  dot(angle: number, y: number, size: number, colour: string) {
    this.c.fillStyle = colour;
    this.c.beginPath();
    this.c.arc(this.x(angle), this.y(y), (size / 2) * this.metre, 0, 7);
    this.c.fill();
  }

  flag(name: FlagName, angle: number, y: number, wide: number) {
    const { c } = this;
    const [w, h] = [wide * this.metre, wide * this.metre * (name === "us" ? 0.55 : 0.64)];
    c.save();
    c.translate(this.x(angle) - w / 2, this.y(y) - h / 2);
    const bars = (colours: string[], isUpright: boolean) =>
      colours.forEach((colour, i) => {
        c.fillStyle = colour;
        const share = 1 / colours.length;
        if (isUpright) c.fillRect(w * share * i, 0, w * share + 0.5, h);
        else c.fillRect(0, h * share * i, w, h * share + 0.5);
      });
    if (name === "us") {
      bars(
        Array.from({ length: 13 }, (_, i) => (i % 2 ? "#f3f4f5" : "#b22a38")),
        false,
      );
      c.fillStyle = "#29386f";
      c.fillRect(0, 0, w * 0.42, (h * 7) / 13);
    } else if (name === "china") {
      bars(["#d3222a"], false);
      c.fillStyle = "#f8d64a";
      c.beginPath();
      c.arc(w * 0.2, h * 0.28, h * 0.13, 0, 7);
      c.fill();
    } else if (name === "japan") {
      bars(["#ffffff"], false);
      c.fillStyle = "#bc2436";
      c.beginPath();
      c.arc(w / 2, h / 2, h * 0.3, 0, 7);
      c.fill();
    } else if (name === "india") {
      bars(["#ee8f38", "#ffffff", "#2b7f3e"], false);
      c.strokeStyle = "#25357e";
      c.lineWidth = h * 0.03;
      c.beginPath();
      c.arc(w / 2, h / 2, h * 0.13, 0, 7);
      c.stroke();
    } else if (name === "nz") {
      bars(["#1d2f6f"], false);
      const stripe = (colour: string, thick: number) => {
        c.strokeStyle = colour;
        c.lineWidth = h * thick;
        c.beginPath();
        for (const [x1, y1, x2, y2] of [
          [0, 0, 0.5, 0.5],
          [0.5, 0, 0, 0.5],
          [0.25, 0, 0.25, 0.5],
          [0, 0.25, 0.5, 0.25],
        ]) {
          c.moveTo(w * x1, h * y1);
          c.lineTo(w * x2, h * y2);
        }
        c.stroke();
      };
      stripe("#f1f3f5", 0.11);
      stripe("#c02a35", 0.05);
      for (const [x, y] of [
        [0.75, 0.2],
        [0.62, 0.45],
        [0.88, 0.42],
        [0.75, 0.78],
      ]) {
        for (const [size, colour] of [
          [0.085, "#f1f3f5"],
          [0.055, "#c02a35"],
        ] as const) {
          c.fillStyle = colour;
          c.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = h * size * (i % 2 ? 0.42 : 1);
            const angle = (i * Math.PI) / 5 - Math.PI / 2;
            c.lineTo(w * x + Math.cos(angle) * r, h * y + Math.sin(angle) * r);
          }
          c.fill();
        }
      }
    } else if (name === "eu") {
      bars(["#24408e"], false);
      c.fillStyle = "#f4cf3a";
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        c.arc(
          w / 2 + Math.cos((i * Math.PI) / 6) * h * 0.32,
          h / 2 + Math.sin((i * Math.PI) / 6) * h * 0.32,
          h * 0.04,
          0,
          7,
        );
        c.fill();
      }
    } else {
      const colours = {
        fr: ["#273b8b", "#ffffff", "#d42f3b"],
        de: ["#1b1b1b", "#c9252d", "#f0c02e"],
        it: ["#2b8a48", "#ffffff", "#cb2f3a"],
        be: ["#1b1b1b", "#f3d23c", "#d8323f"],
      }[name];
      bars(colours, name !== "de");
    }
    c.restore();
  }

  /** Soot of earlier flights: thick above the engines, in streaks towards the top. */
  soot(from: number, to: number, strength: number, seed: number, wide = 1) {
    const { c, metre } = this;
    const next = series(seed);
    const [low, high] = [this.y(from), this.y(to)];
    const veil = c.createLinearGradient(0, low, 0, high);
    veil.addColorStop(0, `rgb(38 34 32 / ${strength})`);
    veil.addColorStop(0.55, `rgb(52 48 45 / ${strength * 0.66})`);
    veil.addColorStop(1, "rgb(70 66 62 / 0)");
    c.fillStyle = veil;
    c.fillRect(0, high, this.width, low - high);
    for (let i = 0; i < 260 / wide; i++) {
      const start = low - next() * (low - high) * 0.9;
      const long = (1 + next() * 9) * metre;
      const streak = c.createLinearGradient(0, start, 0, start - long);
      const isLight = next() > 0.62;
      const tone = isLight ? "214 214 212" : "24 22 21";
      streak.addColorStop(0, `rgb(${tone} / ${(next() * strength * 0.5).toFixed(3)})`);
      streak.addColorStop(1, `rgb(${tone} / 0)`);
      c.fillStyle = streak;
      c.fillRect(
        next() * this.width,
        start - long,
        (0.05 + next() * 0.5) * wide * metre,
        long,
      );
    }
  }

  /** Fine upright lines, as on insulation. */
  ribs(from: number, to: number, every: number, colour: string) {
    const { c } = this;
    c.fillStyle = colour;
    for (let angle = -180; angle < 180; angle += every) {
      c.fillRect(this.x(angle), this.y(to), 1.5, (to - from) * this.metre);
    }
  }
}

const both = (x: number, coat: Omit<Coat, "x">): Coat[] => [
  { ...coat, x: -x },
  { ...coat, x },
];

const falcon = (x: number, seed: number, strength: number): Coat => ({
  from: 1,
  to: 40.9,
  radius: 1.85,
  x,
  paint: (b) => {
    b.soot(1, 37, strength, seed);
    b.field(-180, 180, 13.2, 13.5, "rgb(20 20 22 / 0.35)");
    b.word("SPACEX", 0, 25, 1.95, "#1f4f94");
  },
});

export const liveries: Record<string, readonly Coat[]> = {
  "juno-1": [
    {
      from: 0.7,
      to: 13.9,
      radius: 0.89,
      paint: (b) => {
        for (const angle of [-150, -30, 90]) b.field(angle, angle + 60, 0.7, 4.6, dark);
        // The black arrowheads below the top.
        for (let angle = -180; angle < 180; angle += 90) {
          b.shape(
            [
              [angle, 11],
              [angle + 8, 11],
              [angle + 45, 13.9],
              [angle + 26, 13.9],
            ],
            dark,
          );
          b.shape(
            [
              [angle + 90, 11],
              [angle + 82, 11],
              [angle + 45, 13.9],
              [angle + 64, 13.9],
            ],
            dark,
          );
        }
        b.ring(13.5, 13.9, dark);
        b.word("UE", 0, 9.9, 0.62, dark, "around");
      },
    },
  ],
  "gemini-titan-ii": [
    {
      from: 1.6,
      to: 21.3,
      radius: 1.525,
      paint: (b) => {
        for (const angle of [-170, -80, 10, 100])
          b.field(angle, angle + 45, 3.4, 6.6, dark);
        for (const angle of [-125, -35, 55, 145])
          b.field(angle, angle + 45, 19, 21.3, dark);
        b.word("UNITED STATES", -10, 13, 0.92, red);
        b.flag("us", 34, 16.4, 1.3);
      },
    },
    {
      from: 21.5,
      to: 27,
      radius: 1.525,
      paint: (b) => {
        for (const angle of [-170, -80, 10, 100])
          b.field(angle, angle + 45, 22.4, 25.4, dark);
      },
    },
  ],
  "ariane-1": [
    {
      from: 1.2,
      to: 19.9,
      radius: 1.9,
      paint: (b) => {
        (["be", "de", "fr", "it", "be", "de", "fr", "it"] as const).forEach((name, i) =>
          b.flag(name, -66 + i * 20, 18.2, 0.62),
        );
        b.dot(-8, 16.2, 1.5, navy);
        b.word("ARIANE", -8, 10.4, 1.1, navy);
      },
    },
    {
      from: 34.4,
      to: 38.7,
      radius: 1.3,
      paint: (b) => {
        for (let angle = -180; angle < 180; angle += 24) {
          b.field(angle, angle + 13, 35.6, 38.2, "#3a3f46");
        }
      },
    },
  ],
  "long-march": [
    {
      from: 1.3,
      to: 23.9,
      radius: 1.675,
      paint: (b) => {
        for (let y = 2.4; y < 22; y += 1.7) {
          for (const angle of [-52, 52, -142, 142]) {
            b.field(angle - 3, angle + 3, y, y + 0.95, "#c02c33");
          }
        }
        b.word("中国航天", 0, 16.8, 1.3, navy);
        b.dot(0, 21.2, 1.4, navy);
        b.zigzag(22.6, 23.8, 14, dark);
        b.ring(22.4, 22.6, navy);
      },
    },
    {
      from: 24.1,
      to: 37.4,
      radius: 1.675,
      paint: (b) => {
        b.ring(24.1, 24.6, navy);
        b.word("CZ-2D", 0, 28.4, 0.78, dark, "around");
        b.ring(33.8, 34.15, navy);
        b.dot(0, 32.2, 1.1, "#3f6cb0");
        b.flag("china", 0, 36, 2.1);
      },
    },
  ],
  pslv: [
    {
      from: 1.1,
      to: 20.2,
      radius: 1.4,
      paint: (b) => {
        b.word("INDIA", 0, 15.8, 1.05, dark);
        b.ring(4.6, 4.8, dark);
      },
    },
    {
      from: 20.4,
      to: 32.9,
      radius: 1.4,
      paint: (b) => {
        b.word("PSLV", 0, 28.8, 0.95, dark);
        b.ring(26, 26.25, dark);
      },
    },
    {
      from: 35.6,
      to: 40.2,
      radius: 1.6,
      paint: (b) => {
        b.flag("india", 0, 39, 1.6);
        b.word("isro", 0, 37.1, 0.9, "#d2702c", "around");
      },
    },
  ],
  "ariane-5": [
    {
      from: 2.1,
      to: 30.4,
      radius: 2.7,
      paint: (b) => b.ribs(3, 29.5, 6, "rgb(60 66 72 / 0.32)"),
    },
    {
      from: 36.2,
      to: 45.4,
      radius: 2.7,
      paint: (b) => {
        b.word("ariane 5", 0, 43.4, 1.5, navy, "around");
        b.shape(
          [
            [-30, 40.4],
            [-10, 41.9],
            [32, 41.6],
            [6, 41],
          ],
          navy,
        );
        b.ring(36.3, 36.6, "#7d868f");
      },
    },
    ...both(4.25, {
      from: 2.1,
      to: 27.4,
      radius: 1.525,
      paint: (b) => {
        (["fr", "de", "it", "be"] as const).forEach((name, i) =>
          b.flag(name, 0, 25.2 - i * 1.15, 1.25),
        );
        b.word("esa", 0, 13, 1.15, navy, "around");
        b.flag("eu", 0, 11.4, 1.3);
        b.ring(2.1, 4.6, "#8b9198");
        for (const y of [8.2, 16.8]) b.ring(y, y + 0.22, "#6d747b");
      },
    }),
  ],
  "atlas-v": [
    {
      from: 1.6,
      to: 32.1,
      radius: 1.9,
      paint: (b) => {
        b.ribs(4, 30, 9, "rgb(60 26 8 / 0.34)");
        b.ring(1.6, 3.2, "#d8dadb");
        b.ring(16.4, 17.6, "rgb(60 26 8 / 0.4)");
        b.word("ATLAS V", 0, 24.4, 1.2, "#f2ede4");
      },
    },
    {
      from: 47.1,
      to: 52.7,
      radius: 2.1,
      paint: (b) => {
        b.word("ULA", 0, 51, 1.5, navy, "around");
        b.flag("us", 0, 48.8, 2.1);
      },
    },
  ],
  "falcon-9": [falcon(0, 91, 0.62), whiteTop()],
  "falcon-heavy": [falcon(-4.25, 17, 0.55), falcon(4.25, 53, 0.6), whiteTop()],
  electron: [
    {
      from: 0.4,
      to: 12,
      radius: 0.6,
      paint: (b) => {
        b.word("ROCKET LAB", 0, 7, 0.62, "#e8edf0");
        b.ring(0.4, 1.1, "#b9bfc5");
        b.ring(11.5, 11.7, "#c33a35");
        b.flag("nz", 48, 10.6, 0.5);
        b.flag("us", -48, 10.6, 0.5);
      },
    },
    {
      from: 12.2,
      to: 15.4,
      radius: 0.6,
      paint: (b) => {
        b.word("ELECTRON", 0, 13.8, 0.4, "#e8edf0", "up");
      },
    },
  ],
  sls: [
    {
      from: 3,
      to: 64.5,
      radius: 4.2,
      paint: (b) => {
        b.ring(46.8, 47.2, "#7d3d18");
        b.ribs(47.4, 54.5, 3, "rgb(88 38 12 / 0.42)");
        b.ring(54.6, 55, "#7d3d18");
        b.ribs(17.5, 23, 3, "rgb(88 38 12 / 0.36)");
        b.flag("us", 16, 59.6, 3.4);
      },
    },
    ...both(6.05, {
      from: 2.7,
      to: 49.4,
      radius: 1.85,
      paint: (b) => {
        b.word("NASA", 0, 28, 3, "#c8242c", "up");
        for (const y of [9.4, 18.6, 37.6, 46]) b.ring(y, y + 0.4, "#5b6066");
        for (const angle of [-120, -40, 40, 120]) {
          b.field(angle - 20, angle + 20, 43.4, 45.2, dark);
          b.field(angle + 20, angle + 60, 41.6, 43.4, dark);
        }
      },
    }),
    {
      from: 72.6,
      to: 83.4,
      radius: 2.55,
      paint: (b) => {
        b.word("esa", -22, 81.2, 1.2, navy, "around");
        b.word("NASA", 22, 81.2, 1, navy, "around");
        b.ring(78.8, 79.2, "#6d747b");
      },
    },
  ],
  h3: [
    {
      from: 2.1,
      to: 36.9,
      radius: 2.6,
      paint: (b) => {
        b.ribs(4, 35, 5, "rgb(88 38 12 / 0.22)");
        b.word("JAPAN", 0, 26, 2.1, "#f4f1ec");
      },
    },
    {
      from: 46.8,
      to: 56.9,
      radius: 2.6,
      paint: (b) => {
        b.word("H3", 0, 53.8, 2.9, dark, "around");
        b.flag("japan", 0, 50.2, 2.4);
        b.ring(46.9, 47.5, "#c9372c");
      },
    },
    ...both(3.85, {
      from: 2.1,
      to: 11.9,
      radius: 1.25,
      paint: (b) => {
        b.ring(2.1, 3.2, "#5b6066");
        b.ring(10.6, 10.9, "#c9372c");
      },
    }),
  ],
  vulcan: [
    {
      from: 2,
      to: 33.2,
      radius: 2.7,
      paint: (b) => {
        // A flame in one long curve around the first stage.
        b.shape(
          [
            [-150, 3],
            [-70, 12],
            [10, 15],
            [70, 24],
            [58, 33],
            [130, 27],
            [120, 16],
            [40, 9],
            [-60, 4],
          ],
          "#b5202e",
        );
        b.shape(
          [
            [-110, 14],
            [-40, 18],
            [20, 24],
            [22, 32],
            [44, 25],
            [0, 17],
            [-60, 12],
          ],
          "#8d9399",
        );
        b.shape(
          [
            [150, 5],
            [175, 14],
            [172, 24],
            [150, 14],
          ],
          "#b5202e",
        );
      },
    },
    {
      from: 33.9,
      to: 55.4,
      radius: 2.7,
      paint: (b) => {
        b.flag("us", 0, 38.6, 3.4);
        b.ring(45.7, 46, "#7d868f");
        b.word("ULA", 0, 48.6, 2, navy, "around");
        b.word("VULCAN", 0, 52.6, 1.1, "#b5202e", "around");
        for (const y of [35, 42.6]) b.ring(y, y + 0.14, "#8d9399");
      },
    },
  ],
  "ariane-6": [
    {
      from: 2.1,
      to: 30.3,
      radius: 2.7,
      paint: (b) => {
        b.ribs(3, 29, 7.5, "rgb(60 66 72 / 0.2)");
        b.word("ARIANE 6", 0, 25.4, 1.05, navy);
      },
    },
    {
      from: 40.1,
      to: 52.9,
      radius: 2.7,
      paint: (b) => {
        b.word("ariane 6", 0, 51, 1.5, navy, "around");
        (["fr", "de", "it", "be", "eu"] as const).forEach((name, i) =>
          b.flag(name, -40 + i * 20, 42.6, 0.75),
        );
        b.ring(40.2, 40.6, "#3f6cb0");
      },
    },
    ...both(4.4, {
      from: 2.1,
      to: 17.9,
      radius: 1.7,
      paint: (b) => {
        b.ring(2.1, 3.6, "#6d747b");
        b.word("esa", 0, 14.8, 1.2, navy, "around");
        b.ring(16.8, 17, "#8b9198");
        b.ribs(4, 16, 15, "rgb(60 66 72 / 0.16)");
      },
    }),
  ],
  "new-glenn": [
    {
      from: 8,
      to: 52,
      radius: 3.5,
      paint: (b) => {
        b.soot(8, 34, 0.3, 29);
        // One long feather: a shaft with vanes on both sides.
        b.shape(
          [
            [-8, 11],
            [-34, 20],
            [-32, 34],
            [-4, 48],
            [24, 35],
            [26, 22],
          ],
          "#2e6fd0",
        );
        for (let y = 15; y < 42; y += 3.2) {
          b.shape(
            [
              [-5, y],
              [-38, y + 3.4],
              [-38, y + 4],
              [-5, y + 0.7],
            ],
            "#e6e8ea",
          );
          b.shape(
            [
              [-3, y],
              [32, y + 3.4],
              [32, y + 4],
              [-3, y + 0.7],
            ],
            "#e6e8ea",
          );
        }
        b.field(-5, -3, 9, 47, "#e6e8ea");
      },
    },
    {
      from: 57.6,
      to: 87.9,
      radius: 3.5,
      paint: (b) => {
        b.word("BLUE ORIGIN", 0, 66.4, 1.5, "#2457b0");
        b.flag("us", 0, 78.4, 3);
        b.ring(75.8, 76.2, "#7d868f");
        b.word("NEW GLENN", 0, 82.6, 1.5, "#2457b0", "around");
      },
    },
  ],
};

function whiteTop(): Coat {
  return {
    from: 47.6,
    to: 56.9,
    radius: 1.85,
    paint: (b) => {
      b.flag("us", -6, 53.4, 2);
      b.ring(47.7, 48, "#8b9198");
      b.ring(56.4, 56.8, "#8b9198");
    },
  };
}

/** A thin layer of paint around the hull. */
export const makeCoats = (id: string) => (liveries[id] ?? []).map(makeCoat);

/** Paint as a thin layer around a hull. */
export function makeCoat(coat: Coat) {
  const high = coat.to - coat.from;
  const around = 2 * Math.PI * coat.radius;
  // Sharp enough to read from close by, without filling the memory of a phone.
  const metre = Math.min(90, Math.sqrt(1_500_000 / (high * around)));
  const texture = paintTexture(
    Math.round(around * metre),
    Math.round(high * metre),
    (c, width, height) => coat.paint(new Brush(c, width, height, coat)),
  );
  texture.wrapS = RepeatWrapping;
  const out = coat.radius + 0.028;
  const mesh = new Mesh(
    new CylinderGeometry(out, out, high, 72, 1, true, -Math.PI, Math.PI * 2),
    new MeshStandardMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
  );
  mesh.position.set(coat.x ?? 0, (coat.from + coat.to) / 2, 0);
  mesh.receiveShadow = true;
  return mesh;
}
