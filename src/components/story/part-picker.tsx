"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./part-picker.module.css";

export interface PickerPart {
  /** Matches `data-part` in the drawing. */
  part: string;
  name: string;
  text: ReactNode;
}

const partOf = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<SVGGElement>("[data-part]")?.dataset.part
    : undefined;

/** Moves the drawing so that the chosen part fills it, or shows the whole rocket again. */
function zoomTo(root: HTMLElement, part: string) {
  const svg = root.querySelector<SVGSVGElement>("figure svg");
  if (!svg) return;
  const groups = [...svg.querySelectorAll<SVGGElement>("[data-part]")];
  const chosen = groups.find(({ dataset }) => dataset.part === part);
  for (const group of groups) group.toggleAttribute("data-on", group === chosen);
  svg.toggleAttribute("data-picked", Boolean(chosen));
  if (!chosen) {
    svg.style.transform = "";
    return;
  }
  const { x, y, width, height } = chosen.getBBox();
  const view = svg.viewBox.baseVal;
  const fits = Math.min(view.height / height, view.width / width) * 0.82;
  const scale = Math.min(Math.max(fits, 1), 3);
  const shift = (from: number, size: number, start: number, length: number) =>
    ((start + length / 2 - (from + size / 2)) / length) * scale * 100;
  // Percentages of the drawing's height; its width can differ from the picture in it.
  const unit = svg.clientHeight / view.height;
  const moveX = (view.x + view.width / 2 - (x + width / 2)) * unit * scale;
  svg.style.transform = `translate(${moveX.toFixed(1)}px, ${shift(y, height, view.y, view.height).toFixed(2)}%) scale(${scale.toFixed(3)})`;
}

/**
 * Buttons for the parts of the rocket, next to the drawing. They are ordinary radio buttons,
 * so the keyboard works and the texts also change without this script. The script moves the
 * drawing along, and lets people click the rocket itself.
 */
export function PartPicker({
  title,
  intro,
  parts,
  whole = "Whole rocket",
  children,
}: {
  title: string;
  intro: ReactNode;
  parts: readonly PickerPart[];
  /** The first button, which shows everything. */
  whole?: string;
  /** The drawing. */
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Browsers may keep the choice after going back to the page.
    const chosen = root.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    if (chosen) zoomTo(root.current!, chosen);
  }, []);

  /** Choosing the same part again goes back to the whole rocket. */
  const onDrawing = (target: EventTarget | null) => {
    const part = partOf(target);
    const inputs = [...root.current!.querySelectorAll<HTMLInputElement>("input")];
    const input = inputs.find(({ value }) => value === part);
    (input?.checked ? inputs[0] : (input ?? inputs[0])).click();
  };

  return (
    <div ref={root} className={styles.picker}>
      <fieldset
        className={styles.choices}
        onChange={({ target }) =>
          zoomTo(root.current!, (target as unknown as HTMLInputElement).value)
        }
      >
        <legend>{title}</legend>
        <label>
          <input type="radio" name="part" value="" defaultChecked />
          <span>{whole}</span>
        </label>
        {parts.map(({ part, name }) => (
          <label key={part}>
            <input type="radio" name="part" value={part} />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
      <div className={styles.texts} aria-live="polite">
        <p>{intro}</p>
        {parts.map(({ part, text }) => (
          <p key={part}>{text}</p>
        ))}
      </div>
      {/* The buttons do the same for people who do not use a mouse. */}
      <div className={styles.whole} onClick={({ target }) => onDrawing(target)}>
        {children}
      </div>
    </div>
  );
}
