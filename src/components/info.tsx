import type { ReactNode } from "react";
import ui from "./ui.module.css";

/** Keeps sources and small notes one tap away, so the page itself stays calm. */
export function Info({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={ui.info}>
      <button type="button" popoverTarget={id} aria-label={label}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8.5" />
          <path d="M10 9V14.4M10 5.6V7" />
        </svg>
      </button>
      <div id={id} popover="auto" role="note" className={ui.note}>
        {children}
      </div>
    </div>
  );
}
