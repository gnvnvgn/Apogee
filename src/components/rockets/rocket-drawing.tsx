import { drawings, pathOf, widthOf } from "@/lib/rocket-drawings";
import { looks } from "@/lib/rocket-looks";
import styles from "./rocket-drawing.module.css";

interface RocketDrawingProps {
  id: string;
  /** In metres. */
  height: number;
}

/** Light from the left on everything round. Put this on the page once. */
export function RocketLight() {
  return (
    <svg className={styles.light} aria-hidden="true">
      <defs>
        <linearGradient id="rocket-light">
          <stop offset="0" stopOpacity="0.35" />
          <stop offset="0.28" stopOpacity="0" />
          <stop offset="0.55" stopOpacity="0.32" />
          <stop offset="1" stopOpacity="0.85" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Drawn at `--metre` per metre, so all drawings with the same `--metre` can be compared. */
export function RocketDrawing({ id, height }: RocketDrawingProps) {
  const parts = drawings[id] ?? [];
  const width = widthOf(parts);
  return (
    <svg
      className={styles.drawing}
      viewBox={`${-width / 2} ${-height} ${width} ${height}`}
      style={{
        width: `calc(var(--metre) * ${width})`,
        height: `calc(var(--metre) * ${height})`,
      }}
      aria-hidden="true"
    >
      {parts.map((part, index) => (
        <g key={index}>
          <path d={pathOf(part)} fill={looks[id]?.colours[index]} />
          <path d={pathOf(part)} fill="url(#rocket-light)" />
        </g>
      ))}
    </svg>
  );
}
