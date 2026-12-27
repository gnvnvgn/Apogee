import type { CSSProperties } from "react";
import styles from "./planet-picture.module.css";

/** A planet without 3D: its map in a circle, with light from the left. */
export function PlanetPicture({ id, label }: { id: string; label?: string }) {
  return (
    <span
      className={styles.planet}
      data-planet={id}
      style={
        {
          "--map": `url(/planets/${id === "venus" ? "venus-clouds" : id}-1024.webp)`,
        } as CSSProperties
      }
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span />
    </span>
  );
}
