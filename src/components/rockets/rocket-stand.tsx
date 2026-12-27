"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import { piecesOf, words } from "@/lib/rocket-pieces";
import { useMotion } from "../motion";
import { TurnButtons } from "../turn-buttons";
import { RocketDrawing } from "./rocket-drawing";
import styles from "./rocket-stand.module.css";

type Stand = NonNullable<ReturnType<typeof import("./stand").makeStand>>;

interface RocketStandProps {
  /** Without it we have no drawing, and only show the height and the width. */
  id?: string;
  name: string;
  height: number;
  width: number;
  /** A ruler beside the rocket, only when the height belongs to exactly this rocket. */
  hasRuler?: boolean;
}

/** One rocket, large, in front of you. Drag it to turn it, or take it apart. */
export function RocketStand({ id, name, height, width, hasRuler }: RocketStandProps) {
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const span = useRef<HTMLDivElement>(null);
  const signs = useRef<HTMLDivElement>(null);
  const stand = useRef<Stand>(undefined);
  const held = useRef<number>(undefined);
  const { moving, button } = useMotion();
  const wish = useRef(moving);
  const [isApart, setIsApart] = useState(false);
  const pieces = id ? piecesOf(id) : undefined;

  useEffect(() => {
    wish.current = moving;
    stand.current?.move(moving);
  }, [moving]);

  useEffect(() => {
    stand.current?.apart(isApart);
  }, [isApart]);

  useEffect(() => {
    const [box, element] = [room.current, canvas.current];
    if (!box || !element || typeof WebGLRenderingContext === "undefined") return;
    let isOver = false;
    const fit = () => {
      const from = box.getBoundingClientRect();
      const drawn = box.querySelector("[data-drawn] svg")!.getBoundingClientRect();
      const free = span.current!.getBoundingClientRect();
      stand.current?.fit({
        x: drawn.left + drawn.width / 2 - from.left,
        ground: drawn.bottom - from.top,
        metre: drawn.height / height,
        wide: free.width,
        high: free.height,
      });
    };
    /** The numbers under the loose pieces. Boosters look the same, so they share one. */
    const place = (places: { piece: number; x: number }[], share: number) => {
      const holder = signs.current;
      if (!holder) return;
      holder.style.opacity = String(share);
      holder.style.visibility = share ? "visible" : "hidden";
      [...holder.children].forEach((sign, i) => {
        const at = places.find(({ piece }) => piece === i);
        if (at) (sign as HTMLElement).style.left = `${at.x}px`;
      });
    };
    const size = new ResizeObserver(fit);
    void import("./stand").then(({ makeStand }) => {
      const made = isOver ? undefined : makeStand(element, id, { height, width }, place);
      if (!made) return;
      stand.current = made;
      made.move(wish.current);
      size.observe(box);
      fit();
      box.dataset.three = "";
    });
    return () => {
      isOver = true;
      size.disconnect();
      stand.current?.stop();
      stand.current = undefined;
      delete box.dataset.three;
    };
  }, [id, height, width]);

  function onPointerMove(event: PointerEvent) {
    if (held.current === undefined) return;
    stand.current?.turn((event.clientX - held.current) * 0.009);
    held.current = event.clientX;
  }
  const letGo = () => {
    held.current = undefined;
  };

  return (
    <div
      ref={room}
      className={styles.room}
      style={{ "--tall": height, "--across": width } as React.CSSProperties}
      data-apart={isApart ? "" : undefined}
      onPointerDown={(event) => {
        if (event.button || (event.target as Element).closest("button")) return;
        held.current = event.clientX;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={span} className={styles.span} />
      <div className={styles.place}>
        {hasRuler && (
          <p className={styles.ruler}>
            <span>{height} m</span>
          </p>
        )}
        <div
          data-drawn
          role="img"
          aria-label={
            id
              ? `${name}, next to a person`
              : `The height and width of ${name}, next to a person`
          }
        >
          {id ? (
            <RocketDrawing id={id} height={height} />
          ) : (
            <Outline height={height} width={width} />
          )}
        </div>
      </div>
      {pieces && (
        <div ref={signs} className={styles.signs} aria-hidden="true">
          {pieces.map(({ kind }, i) => (
            <span key={kind}>
              <b>{i + 1}</b>
              {words[kind].name}
            </span>
          ))}
        </div>
      )}
      <div className={styles.controls}>
        <TurnButtons
          label={`Turn ${name}`}
          onTurn={(way) => stand.current?.turn(way * 0.8)}
        >
          {pieces && (
            <button type="button" onClick={() => setIsApart(!isApart)}>
              {isApart ? "Put it together" : "Take it apart"}
            </button>
          )}
        </TurnButtons>
      </div>
      {button}
    </div>
  );
}

function Outline({ height, width }: { height: number; width: number }) {
  const [half, low] = [width / 2, -(height - width * 1.9)];
  return (
    <svg
      className={styles.outline}
      viewBox={`${-half} ${-height} ${width} ${height}`}
      style={{
        width: `calc(var(--metre) * ${width})`,
        height: `calc(var(--metre) * ${height})`,
      }}
      aria-hidden="true"
    >
      <path d={`M${-half} 0V${low}A${half} ${width * 1.9} 0 0 1 ${half} ${low}V0Z`} />
    </svg>
  );
}
