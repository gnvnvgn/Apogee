import Link from "next/link";
import type { ReactNode } from "react";
import { getEntry, timeline } from "@/lib/content/entries";
import type { Milestone } from "@/lib/content/schema";
import { Arrow } from "../arrow";
import { Term } from "../term";
import ui from "../ui.module.css";
import { RocketDrawing } from "./rocket-drawing";
import styles from "./timeline.module.css";
import { Walk } from "./walk";

const marks = [25, 50, 75, 100, 125];

/** Rockets with a flight to scroll through, and what you do there. */
const flights: Record<string, string | undefined> = {
  "saturn-v": "Climb to the Moon",
  "space-shuttle": "Fly to orbit and back",
  "falcon-9": "Land it upright",
  electron: "Catch it with a helicopter",
};

export const nameOf = ({ id, name }: Milestone) => name ?? getEntry(id)?.name ?? id;
const yearOf = ({ firstFlight }: Milestone) => firstFlight.slice(0, 4);

/** All rockets in a row at one scale, in order of first flight. */
export function Timeline({ children }: { children: ReactNode }) {
  return (
    <Walk
      labelledBy="rockets-title"
      rockets={timeline.map((rocket) => ({
        id: rocket.id,
        height: rocket.height,
        name: nameOf(rocket),
      }))}
    >
      <div className={styles.marks} aria-hidden="true">
        {marks.map((metres) => (
          <span key={metres} data-metres={metres}>
            {metres} m
          </span>
        ))}
      </div>
      <div className={styles.opening}>{children}</div>
      <ol className={styles.rockets}>
        {timeline.map((rocket, index) => (
          <li key={rocket.id} id={`rocket-${rocket.id}`} data-rocket={index}>
            <div className={styles.drawing}>
              <RocketDrawing id={rocket.id} height={rocket.height} />
            </div>
            <div className={styles.words}>
              <p className={styles.year}>{yearOf(rocket)}</p>
              <h2>
                <Term id={rocket.id}>{nameOf(rocket)}</Term>
              </h2>
              <p className={styles.known}>{rocket.known}</p>
              <p className={styles.height}>{rocket.height} m</p>
              <Link className={ui.button} href={`/rockets/${rocket.id}`}>
                {flights[rocket.id] ?? "See it up close"}
                <span className={ui.hidden}>: {nameOf(rocket)}</span> <Arrow />
              </Link>
            </div>
          </li>
        ))}
      </ol>
      <nav className={styles.strip} aria-label="All rockets">
        <ul>
          {timeline.map((rocket, index) => (
            <li key={rocket.id}>
              <a
                href={`#rocket-${rocket.id}`}
                data-to={index}
                aria-label={`${nameOf(rocket)}, ${yearOf(rocket)}`}
              >
                <RocketDrawing id={rocket.id} height={rocket.height} />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </Walk>
  );
}
