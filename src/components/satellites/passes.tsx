"use client";

import { compass, lapMinutes } from "@/lib/orbit/globe";
import { findPasses, type Observer, type Pass } from "@/lib/orbit/passes";
import type { OrbitRecord } from "@/lib/orbit/position";
import { useNow } from "@/lib/use-now";
import { useMemo, useState } from "react";
import ui from "../ui.module.css";
import styles from "./satellites.module.css";
import type { BrightPasses } from "./use-bright-passes";

export interface Place extends Observer {
  name: string;
  /** Region and country. */
  area?: string;
  /** When the visitor chose this place. Passes are listed from this moment. */
  chosenAt: number;
}

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-GB", { weekday: "short" });

/** So many passes show at first. */
const FIRST = 4;

/** Higher satellites move too slowly across the sky to have short passes. */
const LONGEST_LAP = 225;
const HOUR = 3_600_000;

/** Also finds the pass that is going on now, which began before the chosen moment. */
export const passesFrom = (orbit: OrbitRecord, place: Place) =>
  findPasses(orbit, place, new Date(place.chosenAt - HOUR), 25).filter(
    ({ end }) => end.at.getTime() > place.chosenAt,
  );

function length(ms: number) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return "under a minute";
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

function timeUntil(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const parts = [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`];
  return parts.filter(Boolean).join(" ");
}

/** The path over your head: the higher the bow, the higher it climbs in your sky. */
function Bow({ up }: { up: number }) {
  return (
    <svg className={styles.bow} viewBox="0 0 64 34" aria-hidden="true">
      <path d="M2 32H62" />
      <path d={`M6 32Q32 ${32 - (up / 90) * 60} 58 32`} />
    </svg>
  );
}

function PassRow({
  pass: { start, peak, end, visible },
  isNow,
  sight,
  name,
  onShow,
}: {
  pass: Pass;
  isNow: boolean;
  /** Whether you can see it, in words. */
  sight?: string;
  name?: string;
  onShow?: () => void;
}) {
  return (
    <li data-visible={visible || undefined}>
      <p className={styles.when}>
        <span>{day.format(start.at)}</span>
        <time dateTime={start.at.toISOString()}>{time.format(start.at)}</time>
      </p>
      <Bow up={peak.elevation} />
      <div>
        {name && (
          <button type="button" className={styles.name} onClick={onShow}>
            {name}
          </button>
        )}
        <p>
          {isNow && <strong>Going on now. </strong>}
          {sight}
        </p>
        <p className={styles.small}>
          From {compass(start.azimuth)} to {compass(end.azimuth)}, up to{" "}
          {Math.round(peak.elevation)}°, for{" "}
          {length(end.at.getTime() - start.at.getTime())}
        </p>
      </div>
    </li>
  );
}

function NextPass({ passes, place }: { passes: readonly Pass[]; place: Place }) {
  const now = useNow(undefined, 1000);
  const next = passes.find(({ end }) => end.at.getTime() > now);
  if (!next) return null;
  const left = next.start.at.getTime() - now;
  return (
    <p className={styles.next}>
      <span>
        {left <= 0 ? "Above" : "Next over"} {place.name}
      </span>
      <strong>{left <= 0 ? "now" : `in ${timeUntil(left)}`}</strong>
    </p>
  );
}

function ShowAll({
  count,
  isAll,
  onChange,
}: {
  count: number;
  isAll: boolean;
  onChange: (isAll: boolean) => void;
}) {
  if (count <= FIRST) return null;
  return (
    <button type="button" className={ui.button} onClick={() => onChange(!isAll)}>
      {isAll ? "Show fewer" : `Show all ${count}`}
    </button>
  );
}

/** When one satellite comes over in the next 24 hours. */
export function PassList({
  orbit,
  name,
  isIss,
  place,
}: {
  orbit: OrbitRecord;
  name: string;
  isIss: boolean;
  place: Place;
}) {
  const [isAll, setAll] = useState(false);
  const passes = useMemo(
    () => (lapMinutes(orbit) > LONGEST_LAP ? null : passesFrom(orbit, place)),
    [orbit, place],
  );
  if (!passes) {
    return (
      <p>
        {name} is so high that it crosses the sky very slowly or seems to hang still. It
        has no short passes to list.
      </p>
    );
  }
  if (passes.length === 0) {
    return <p>{name} does not come high enough above this place in the next 24 hours.</p>;
  }
  const seen = isIss
    ? "You can see it if the sky is clear"
    : "The light is right, but it may be faint";
  return (
    <>
      <NextPass passes={passes} place={place} />
      <ol className={styles.passes} aria-label={`Passes of ${name}`}>
        {passes.slice(0, isAll ? undefined : FIRST).map((pass) => (
          <PassRow
            key={pass.start.at.getTime()}
            pass={pass}
            isNow={pass.start.at.getTime() <= place.chosenAt}
            sight={pass.visible ? seen : "Not visible: too light, or in shadow"}
          />
        ))}
      </ol>
      <ShowAll count={passes.length} isAll={isAll} onChange={setAll} />
    </>
  );
}

/** Everything bright enough to see in the next 24 hours. */
export function BrightList({
  bright: { passes, isDone },
  place,
  onShow,
}: {
  bright: BrightPasses;
  place: Place;
  onShow: (orbit: OrbitRecord) => void;
}) {
  const [isAll, setAll] = useState(false);
  return (
    <>
      <p role="status" className={styles.small}>
        {!isDone
          ? "Working out which bright ones pass over…"
          : passes.length === 0
            ? "None of the brightest ones can be seen in the next 24 hours."
            : `${passes.length} times in the next 24 hours one comes over while your sky is dark. High ones can be faint.`}
      </p>
      <ol className={styles.passes} aria-label="Bright satellites you may see">
        {passes.slice(0, isAll ? undefined : FIRST).map(({ orbit, pass }) => (
          <PassRow
            key={`${orbit.NORAD_CAT_ID}-${pass.start.at.getTime()}`}
            pass={pass}
            isNow={pass.start.at.getTime() <= place.chosenAt}
            name={orbit.OBJECT_NAME}
            onShow={() => onShow(orbit)}
          />
        ))}
      </ol>
      <ShowAll count={passes.length} isAll={isAll} onChange={setAll} />
    </>
  );
}
