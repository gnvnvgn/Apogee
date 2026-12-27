import type { CargoId, Size, Width } from "@/lib/simulator/parts";
import styles from "./icons.module.css";

const cargoPaths: Record<CargoId, string> = {
  cubes: "M7 13H12V18H7ZM14 13H19V18H14ZM10.5 6.5H15.5V11.5H10.5Z",
  satellite:
    "M10.5 9H15.5V17H10.5ZM2 10.5H8V15.5H2ZM18 10.5H24V15.5H18ZM13 9V6M10.5 5.5H15.5",
  telescope: "M9 4H17V19H9ZM7 19H19V22H7ZM9 8H17M4 8V16M22 8V16",
  capsule: "M10 5H16L20 17H6ZM6 17H20V21H6ZM12 10H14V12.5H12Z",
  moonship: "M13 1V6M11.5 6H14.5L17 11H9ZM9 11H17V18H9ZM9 18H17L19.5 24H6.5Z",
};

export const CargoIcon = ({ id }: { id: CargoId }) => (
  <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
    <path d={cargoPaths[id]} />
  </svg>
);

const heights: Record<Size, number> = { small: 9, medium: 15, large: 22 };
export const TankIcon = ({ size }: { size: Size }) => (
  <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
    <rect x="8.5" y={24 - heights[size]} width="9" height={heights[size]} rx="2.5" />
  </svg>
);

/** The engines as you see them from below. */
export function EnginesIcon({ count }: { count: number }) {
  const hasMiddle = count === 1 || count > 3;
  const around = hasMiddle ? count - 1 : count;
  const r = count === 1 ? 5.5 : count === 3 ? 3.7 : count === 5 ? 3 : 2.4;
  const far = 10.6 - r;
  return (
    <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="12" />
      {hasMiddle && <circle className={styles.full} cx="13" cy="13" r={r} />}
      {Array.from({ length: around }, (_, i) => {
        const angle = (i * 2 * Math.PI) / around - Math.PI / 2;
        return (
          <circle
            key={i}
            className={styles.full}
            cx={(13 + Math.cos(angle) * far).toFixed(2)}
            cy={(13 + Math.sin(angle) * far).toFixed(2)}
            r={r}
          />
        );
      })}
    </svg>
  );
}

const bodies: Record<Width, [wide: number, tall: number]> = {
  slim: [2.4, 9],
  standard: [4.4, 18],
  wide: [6.6, 17],
  giant: [10.5, 24],
};
export function WidthIcon({ width }: { width: Width }) {
  const [wide, tall] = bodies[width];
  const [left, right, top] = [13 - wide / 2, 13 + wide / 2, 25 - tall];
  return (
    <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
      <path
        className={styles.full}
        d={`M${left} 25V${top + wide}Q${left} ${top + wide * 0.3} 13 ${top}Q${right} ${top + wide * 0.3} ${right} ${top + wide}V25Z`}
      />
    </svg>
  );
}

export const BoostersIcon = ({ count }: { count: 0 | 2 | 4 }) => (
  <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
    <circle cx="13" cy="13" r="5.5" />
    {Array.from({ length: count }, (_, i) => {
      const angle = (i * 2 * Math.PI) / count + (count === 4 ? Math.PI / 4 : 0);
      return (
        <circle
          key={i}
          className={styles.full}
          cx={(13 + Math.cos(angle) * 9.3).toFixed(2)}
          cy={(13 + Math.sin(angle) * 9.3).toFixed(2)}
          r="3"
        />
      );
    })}
  </svg>
);

export const Tick = () => (
  <svg className={styles.tickmark} viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="9" />
    <path d="M5.8 10.4L8.8 13.2L14.4 7" />
  </svg>
);

/** A small stage on top of a larger one. */
export const ThirdIcon = () => (
  <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
    <rect x="8" y="12" width="10" height="12" rx="1.5" />
    <rect className={styles.full} x="9.5" y="5" width="7" height="5.5" rx="1.5" />
  </svg>
);

/** The main stage on its legs. */
export const LegsIcon = () => (
  <svg className={styles.icon} viewBox="0 0 26 26" aria-hidden="true">
    <rect x="10" y="2" width="6" height="18" rx="1" />
    <path d="M10 14L4.5 23.5H7.5M16 14L21.5 23.5H18.5M10 5H6.5M16 5H19.5" />
  </svg>
);
