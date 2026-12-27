"use client";

import { useEffect, useRef } from "react";
import ui from "../ui.module.css";
import styles from "./telescope.module.css";

const format = new Intl.NumberFormat("en-GB");

/** Counts the kilometres along with the telescope on the line below it. */
export function TripDistance({ km }: { km: number }) {
  const figure = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const scene = figure.current?.closest("section");
    if (!scene || typeof MutationObserver === "undefined") return;
    // The scene keeps its progress in its style.
    const observer = new MutationObserver(() => {
      const share = Number(scene.style.getPropertyValue("--p") || 1);
      const shown = Math.round((km * Math.min(1, share / 0.85)) / 1000) * 1000;
      figure.current!.textContent = format.format(shown);
    });
    observer.observe(scene, { attributeFilter: ["style"] });
    return () => observer.disconnect();
  }, [km]);

  return (
    <p className={styles.distance}>
      <span className={ui.hidden}>About {format.format(km)} kilometres from Earth</span>
      <span ref={figure} aria-hidden="true">
        {format.format(km)}
      </span>
      <span aria-hidden="true">km from Earth</span>
    </p>
  );
}
