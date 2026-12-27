"use client";

import { useEffect, useRef, useState } from "react";
import { HeaderStatus } from "../header-status";
import { onNewSize, Track } from "./track";
import styles from "./ruler.module.css";

export interface Tick {
  id: string;
  title: string;
  /** Left out when no trustworthy figure exists. */
  height?: string;
  /** What happens there, in a word or two. */
  status: string;
}

/**
 * The steps of the flight in the order they happened, from top to bottom, like the page
 * itself. A light moves along the line and shows where you are; each name jumps to its step.
 */
export function Ruler({ ticks }: { ticks: readonly Tick[] }) {
  const ruler = useRef<HTMLDivElement>(null);
  /** The step in view, which the header shows too. */
  const [now, setNow] = useState<string>();

  useEffect(() => {
    const element = ruler.current;
    const steps = ticks.flatMap(({ id }) => document.getElementById(id) ?? []);
    if (!element || steps.length === 0) return;
    const items = [...element.querySelectorAll("li")];
    const track = new Track(steps);
    let frame = 0;
    let rest: ReturnType<typeof setTimeout> | undefined;

    function update() {
      frame = 0;
      const position = track.position();
      const current = Math.round(position);
      element!.style.setProperty(
        "--at",
        String(position / Math.max(steps.length - 1, 1)),
      );
      element!.dataset.zone = steps[current].dataset.zone;
      const middle = window.scrollY + track.screen / 2;
      const isShown =
        track.steps[0].top < middle && track.steps[steps.length - 1].bottom > middle;
      element!.toggleAttribute("data-shown", isShown);
      setNow(isShown ? ticks[current].status : undefined);
      items.forEach((item, index) => {
        item.toggleAttribute("data-passed", index < current);
        // Ticks near the reader are longer.
        item.style.setProperty(
          "--near",
          Math.max(0, 1 - Math.abs(index - position) / 2.5).toFixed(3),
        );
        const link = item.querySelector("a")!;
        if (index === current) link.setAttribute("aria-current", "step");
        else link.removeAttribute("aria-current");
      });
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    /** The light is brighter while the page moves. */
    const onScroll = () => {
      schedule();
      element.toggleAttribute("data-moving", true);
      clearTimeout(rest);
      rest = setTimeout(() => element.toggleAttribute("data-moving", false), 180);
    };

    const stopMeasuring = onNewSize(() => {
      track.measure();
      schedule();
    });
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(rest);
      window.removeEventListener("scroll", onScroll);
      stopMeasuring();
    };
  }, [ticks]);

  return (
    <div ref={ruler} className={styles.ruler}>
      {now && (
        <HeaderStatus>
          <span aria-hidden="true">{now}</span>
        </HeaderStatus>
      )}
      <nav aria-label="Steps of the flight">
        <ol>
          {ticks.map(({ id, status, height }) => (
            <li key={id}>
              <a href={`#${id}`}>
                <span className={styles.label}>
                  <strong>{status}</strong>
                  {height && <span>{height}</span>}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className={styles.track} aria-hidden="true">
        <span className={styles.fill} />
        <span className={styles.marker} />
      </div>
    </div>
  );
}
