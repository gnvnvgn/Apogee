"use client";

import {
  createProjection,
  lapMinutes,
  limitView,
  toVector,
  type View,
} from "@/lib/orbit/globe";
import {
  type OrbitRecord,
  type SatRec,
  toSatRec,
  type Vector,
  vectorAt,
} from "@/lib/orbit/position";
import { useEffect, useRef } from "react";
import { EarthPainter, readLand } from "../home/earth";
import landFile from "../home/land-dots.json";
import type { Place } from "./passes";
import styles from "./satellites.module.css";

const RADIANS = Math.PI / 180;
const land = readLand(landFile);

/** Milliseconds between drawings while nobody touches the globe. Saves battery. */
const REST = 100;
/** Every satellite gets a new position once in this many drawings, so about each second. */
const SHARE = 10;

interface GlobeProps {
  orbits: readonly OrbitRecord[];
  iss?: OrbitRecord;
  selected?: OrbitRecord;
  observer?: Place;
  view: View;
  /** The moment the picture is frozen at, or null when it is live. */
  pausedAt: number | null;
  onView: (view: View) => void;
  onSelect: (orbit: OrbitRecord) => void;
}

interface Satellite {
  orbit: OrbitRecord;
  satrec?: SatRec;
  place: Vector | null;
}

/** The path over the next lap, as seen from the turning Earth. */
function pathOf(orbit: OrbitRecord, from: number): Vector[] {
  const satrec = toSatRec(orbit);
  const lap = lapMinutes(orbit) * 60_000;
  return Array.from({ length: 181 }, (_, i) =>
    vectorAt(satrec, new Date(from + (lap * i) / 180)),
  ).filter((place) => place !== null);
}

/** All places from which something at this height is just at the horizon. */
function horizonAround({ latitude, longitude }: Place, radius: number): Vector[] {
  const wide = Math.acos(1 / radius);
  const up = toVector(latitude, longitude);
  const north = toVector(latitude + 90, longitude);
  const east = toVector(0, longitude + 90);
  return Array.from({ length: 121 }, (_, i) => {
    const angle = (i / 60) * Math.PI;
    const at = (axis: 0 | 1 | 2) =>
      up[axis] * Math.cos(wide) +
      Math.sin(wide) * (north[axis] * Math.cos(angle) + east[axis] * Math.sin(angle));
    return [at(0), at(1), at(2)];
  });
}

export default function Globe(props: GlobeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const satellites = useRef<Satellite[]>([]);
  const changed = useRef(true);
  const drag = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null);
  /** What the globe shows now. It glides to the view it should have. */
  const shown = useRef(props.view);
  const { orbits } = props;

  useEffect(() => {
    satellites.current = orbits.map((orbit) => ({ orbit, place: null }));
  }, [orbits]);

  useEffect(() => {
    latest.current = props;
    changed.current = true;
  });

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const css = getComputedStyle(element);
    const color = (name: string) => css.getPropertyValue(`--${name}`).trim();
    const ink = color("ink");
    const live = "#8fe8c4";
    const flare = "#ffc79a";
    const painter = new EarthPainter(element);
    painter.land = land;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const font = `600 14px ${css.fontFamily}`;

    let width = 0;
    let height = 0;
    const resize = new ResizeObserver(() => {
      ({ clientWidth: width, clientHeight: height } = element);
      painter.resize(Math.max(width, 1), Math.max(height, 1));
      changed.current = true;
    });
    resize.observe(element);

    let turn = 0;
    function move(now: number) {
      const date = new Date(now);
      const list = satellites.current;
      for (let i = turn; i < list.length; i += SHARE) {
        const satellite = list[i];
        satellite.satrec ??= toSatRec(satellite.orbit);
        satellite.place = vectorAt(satellite.satrec, date);
      }
      turn = (turn + 1) % SHARE;
    }

    let path: { orbit: OrbitRecord; at: number; places: Vector[] } | null = null;

    function draw(ctx: CanvasRenderingContext2D, now: number) {
      const { iss, selected, observer } = latest.current;
      const view = shown.current;
      const radius = (view.zoom * Math.min(width, height)) / 2;
      const [cx, cy] = [width / 2, height / 2];
      const project = createProjection(view);
      const screen = ([x, y, z]: Vector) => {
        const point = project(x, y, z);
        return { ...point, x: cx + point.x * radius, y: cy - point.y * radius };
      };

      ctx.clearRect(0, 0, width, height);
      const { longitude, latitude } = view;
      painter.paintEarth(
        { x: cx, y: cy, radius, longitude, latitude, satellites: 0 },
        now,
      );
      const trace = (places: readonly Vector[]) => {
        ctx.beginPath();
        let isDrawing = false;
        for (const place of places) {
          const point = screen(place);
          if (point.inFront && isDrawing) ctx.lineTo(point.x, point.y);
          else ctx.moveTo(point.x, point.y);
          isDrawing = point.inFront;
        }
        ctx.stroke();
      };

      const list = satellites.current;
      const size = list.length > 2000 ? 1.7 : list.length > 200 ? 2.4 : 4;
      ctx.fillStyle = live;
      ctx.globalAlpha = list.length > 2000 ? 0.8 : 1;
      for (const { place } of list) {
        if (!place) continue;
        const point = screen(place);
        if (point.inFront) {
          ctx.fillRect(point.x - size / 2, point.y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;

      if (selected) {
        if (path?.orbit !== selected || Math.abs(now - path.at) > 60_000) {
          path = { orbit: selected, at: now, places: pathOf(selected, now) };
        }
        ctx.strokeStyle = flare;
        ctx.lineWidth = 1.5;
        trace(path.places);
      }

      ctx.font = font;
      ctx.textBaseline = "middle";
      const mark = (place: Vector | null, label: string, tint: string) => {
        const point = place && screen(place);
        if (!point?.inFront) return;
        ctx.strokeStyle = tint;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 7, 0, 2 * Math.PI);
        ctx.stroke();
        // A dark edge keeps the name readable on top of the dots.
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#03060d";
        ctx.strokeText(label, point.x + 13, point.y);
        ctx.fillStyle = tint;
        ctx.fillText(label, point.x + 13, point.y);
      };
      /** A pin with its point on the place. */
      const pin = ({ x, y }: { x: number; y: number }, label: string) => {
        const name =
          label === "your location" ? "You" : label === "this place" ? "" : label;
        ctx.fillStyle = flare;
        ctx.strokeStyle = "#03060d";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x - 3, y - 9, x - 9, y - 12, x - 9, y - 18);
        ctx.arc(x, y - 18, 9, Math.PI, 0);
        ctx.bezierCurveTo(x + 9, y - 12, x + 3, y - 9, x, y);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#03060d";
        ctx.beginPath();
        ctx.arc(x, y - 18, 3.4, 0, 7);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeText(name, x + 15, y - 18);
        ctx.fillStyle = "#fff";
        ctx.fillText(name, x + 15, y - 18);
      };
      const date = new Date(now);
      if (observer) {
        const passing = selected ?? iss;
        const above = passing && vectorAt(toSatRec(passing), date);
        if (above) {
          // While it is inside this ring, it is above the horizon of the visitor.
          const far = Math.hypot(...above);
          const ring = horizonAround(observer, far);
          ctx.strokeStyle = flare;
          ctx.globalAlpha = 0.7;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 5]);
          trace(ring);
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
        const point = screen(toVector(observer.latitude, observer.longitude));
        if (point.inFront) pin(point, observer.name);
      }
      if (iss && iss !== selected) mark(vectorAt(toSatRec(iss), date), "ISS", ink);
      if (selected) {
        mark(vectorAt(toSatRec(selected), date), selected.OBJECT_NAME, flare);
      }

      // The middle of the globe, which can be used as a place for passes.
      if (observer) return;
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy);
      ctx.lineTo(cx + 6, cy);
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx, cy + 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /** Brings the globe a little closer to the view it should have. */
    function glide(time: number) {
      const goal = latest.current.view;
      const { longitude, latitude, zoom } = shown.current;
      const isHeld = drag.current?.moved || still.matches;
      const frames = Math.min((time - movedAt) / 16.7, 3);
      movedAt = time;
      const turn = ((((goal.longitude - longitude + 180) % 360) + 360) % 360) - 180;
      const lift = goal.latitude - latitude;
      const grow = Math.log(goal.zoom / zoom);
      if (Math.abs(turn) + Math.abs(lift) < 0.02 && Math.abs(grow) < 0.001) return;
      const share = isHeld ? 1 : 1 - 0.92 ** frames;
      shown.current = {
        longitude: longitude + turn * share,
        latitude: latitude + lift * share,
        zoom: zoom * Math.exp(grow * share),
      };
      changed.current = true;
    }

    let frame = 0;
    let movedAt = 0;
    let drawnAt = 0;
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      glide(time);
      const isDue = time - drawnAt >= REST;
      if (!isDue && !changed.current) return;
      const now = latest.current.pausedAt ?? Date.now();
      if (isDue) {
        move(now);
        drawnAt = time;
      }
      changed.current = false;
      draw(context, now);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, []);

  function pick(event: React.PointerEvent<HTMLCanvasElement>) {
    const { width, height, left, top } = event.currentTarget.getBoundingClientRect();
    const { iss, onSelect } = latest.current;
    const view = shown.current;
    const radius = (view.zoom * Math.min(width, height)) / 2;
    const project = createProjection(view);
    const x = event.clientX - left - width / 2;
    const y = height / 2 - (event.clientY - top);
    let nearest = event.pointerType === "mouse" ? 14 : 24;
    let found: OrbitRecord | undefined;
    const consider = (orbit: OrbitRecord, place: Vector | null) => {
      if (!place) return;
      const point = project(...place);
      const distance = Math.hypot(point.x * radius - x, point.y * radius - y);
      if (point.inFront && distance < nearest) {
        nearest = distance;
        found = orbit;
      }
    };
    const now = new Date(latest.current.pausedAt ?? Date.now());
    if (iss) consider(iss, vectorAt(toSatRec(iss), now));
    for (const { orbit, place } of satellites.current) consider(orbit, place);
    if (found) onSelect(found);
  }

  return (
    <canvas
      ref={canvas}
      className={styles.canvas}
      role="img"
      aria-label="Globe with satellites. The buttons below turn it. You can also find a satellite by name."
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          x: event.clientX,
          y: event.clientY,
          view: shown.current,
          moved: false,
        };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        start.moved ||= Math.hypot(dx, dy) > 5;
        if (!start.moved) return;
        const { clientWidth, clientHeight } = event.currentTarget;
        const radius = (start.view.zoom * Math.min(clientWidth, clientHeight)) / 2;
        // The ground follows the pointer. A tiny globe should not spin wildly.
        const degrees = 1 / RADIANS / Math.max(radius, 80);
        props.onView(
          limitView({
            ...start.view,
            longitude: start.view.longitude - dx * degrees,
            latitude: start.view.latitude + dy * degrees,
          }),
        );
      }}
      onPointerUp={(event) => {
        if (drag.current && !drag.current.moved) pick(event);
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    />
  );
}
