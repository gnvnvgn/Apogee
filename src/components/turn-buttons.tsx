import type { ReactNode } from "react";
import styles from "./turn-buttons.module.css";

/** For who cannot or does not want to drag. */
export function TurnButtons({
  label,
  onTurn,
  children,
}: {
  label: string;
  /** -1 to the left, 1 to the right. */
  onTurn: (way: -1 | 1) => void;
  children?: ReactNode;
}) {
  const arrow = (way: -1 | 1) => (
    <button
      type="button"
      className={styles.arrow}
      aria-label={way < 0 ? "Turn left" : "Turn right"}
      onClick={() => onTurn(way)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d={way < 0 ? "M12 4L6 10L12 16" : "M8 4L14 10L8 16"} />
      </svg>
    </button>
  );
  return (
    <div className={styles.turn} role="group" aria-label={label} data-turn>
      {arrow(-1)}
      <span>Drag to turn</span>
      {arrow(1)}
      {children}
    </div>
  );
}
