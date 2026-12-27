import type { Moment, Step } from "@/lib/simulator/events";
import styles from "./flight.module.css";
import { Tick } from "./icons";
import { clockText } from "./words";

/** The steps of the flight as a line you follow: done, now and still to come. */
export function FlightPlan({
  title,
  plan,
  moments,
  time,
}: {
  title: string;
  plan: readonly Step[];
  moments: readonly Moment[];
  time: number;
}) {
  const done = moments.filter(({ id }) => plan.some((step) => step.id === id));
  const ahead = plan.filter(({ id }) => !done.some((moment) => moment.id === id));
  const rows: (Step & { time?: number })[] = [...done, ...ahead];
  const now = done.length;
  return (
    <section className={styles.plan} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <p>{clockText(time)}</p>
      </header>
      <ol>
        {rows.map((step, i) => (
          <li
            key={step.id}
            data-state={i < now ? "done" : i === now ? "now" : undefined}
            data-far={i < now - 2 || i > now + 3 ? "" : undefined}
            data-near={i === now || i === now - 1 ? "" : undefined}
          >
            <i aria-hidden="true" data-done={i < now ? "" : undefined}>
              {i < now && <Tick />}
            </i>
            <span>
              {step.name}
              {step.code && <abbr>{step.code}</abbr>}
            </span>
            {step.time !== undefined && <time>{clockText(step.time)}</time>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** How long a message stays, in seconds of the flight. */
const STAYS = 7;

/** The last thing you achieved, large in the middle for a moment. */
export function Achieved({
  moments,
  time,
  pace,
}: {
  moments: readonly Moment[];
  time: number;
  pace: number;
}) {
  const last = moments.at(-1);
  const isFresh = last && time - last.time < STAYS * Math.max(1, Math.min(pace, 4));
  return (
    <div className={styles.achieved} role="status">
      {isFresh && (
        <p key={last.id} data-done="">
          <Tick />
          <span>
            <strong>
              {last.name}
              {last.code && <abbr>{last.code}</abbr>}
            </strong>
            {last.note}
          </span>
        </p>
      )}
    </div>
  );
}
