"use client";

import { type RefObject, useEffect, useState } from "react";

/**
 * The `data-row` of the row the reader is at: the one under the mouse, the one with the
 * focus, or else the one nearest to the middle of the screen. Undefined until the page has
 * scrolled or a row was touched.
 */
export function useActiveRow(list: RefObject<HTMLElement | null>, key: unknown) {
  const [active, setActive] = useState<string>();

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    let frame = 0;
    let isPointing = false;
    const choose = (target: EventTarget | null) => {
      const row = (target as Element | null)?.closest?.<HTMLElement>("[data-row]");
      if (row) setActive(row.dataset.row);
    };
    const onOver = ({ target, pointerType }: PointerEvent) => {
      if (pointerType !== "mouse") return;
      isPointing = true;
      choose(target);
    };
    const onLeave = () => (isPointing = false);
    const onFocus = ({ target }: FocusEvent) => choose(target);
    const measure = () => {
      frame = 0;
      if (isPointing) return;
      const middle = window.innerHeight * 0.45;
      let best: HTMLElement | undefined;
      let least = Infinity;
      for (const row of element.querySelectorAll<HTMLElement>("[data-row]")) {
        const { top, bottom } = row.getBoundingClientRect();
        const gap = Math.max(top - middle, middle - bottom, 0);
        if (gap < least) [best, least] = [row, gap];
      }
      if (best) setActive(best.dataset.row);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(measure);
    };
    onScroll();
    element.addEventListener("pointerover", onOver);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("focusin", onFocus);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("pointerover", onOver);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("focusin", onFocus);
      window.removeEventListener("scroll", onScroll);
    };
  }, [list, key]);

  return active;
}
