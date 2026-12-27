"use client";

import { describePlace, lapMinutes, launchYear } from "@/lib/orbit/globe";
import { type OrbitRecord, positionAt, toSatRec } from "@/lib/orbit/position";
import { useNow } from "@/lib/use-now";
import { useMemo } from "react";
import { Term } from "../term";
import styles from "./satellites.module.css";

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

function lapTime(minutes: number) {
  if (minutes < 180) return `${Math.round(minutes)} minutes`;
  return `${(minutes / 60).toFixed(1).replace(/\.0$/, "")} hours`;
}

interface SatelliteFactsProps {
  orbit: OrbitRecord;
  pausedAt: number | null;
}

/** Where one satellite is now, worked out again every second. */
export function SatelliteFacts({ orbit, pausedAt }: SatelliteFactsProps) {
  const clock = useNow(undefined, 1000);
  const satrec = useMemo(() => toSatRec(orbit), [orbit]);
  const position = positionAt(satrec, new Date(pausedAt ?? clock));
  const year = launchYear(orbit);
  if (!position)
    return <p>We cannot work out where this one is. Its orbit data is too old.</p>;
  return (
    <dl className={styles.facts}>
      <div>
        <dt>Height</dt>
        <dd className={styles.number}>{whole.format(position.altitudeKm)} km</dd>
      </div>
      <div>
        <dt>Speed</dt>
        <dd className={styles.number}>{whole.format(position.speedKmS * 3600)} km/h</dd>
      </div>
      <div>
        <dt>Now above</dt>
        <dd>{describePlace(position.latitude, position.longitude)}</dd>
      </div>
      <div>
        <dt>
          Time for one <Term id="orbit">lap of Earth</Term>
        </dt>
        <dd>{lapTime(lapMinutes(orbit))}</dd>
      </div>
      {year && (
        <div>
          <dt>Launch year</dt>
          <dd>{year}</dd>
        </div>
      )}
    </dl>
  );
}
