"use client";

import { SkyLife } from "@/components/sky-life";
import ui from "@/components/ui.module.css";
import { decadeOf, describeLength, findMoments } from "@/lib/content/find-moments";
import type { Moment } from "@/lib/content/schema";
import Image from "next/image";
import { type MouseEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import styles from "./archive.module.css";
import { formatDate, still, watchUrl } from "./film";
import { Theatre } from "./theatre";

const kinds: { kind: Moment["kind"] | ""; title: string }[] = [
  { kind: "", title: "All" },
  { kind: "people", title: "People in space" },
  { kind: "moon", title: "The Moon" },
  { kind: "rockets", title: "Rockets" },
  { kind: "probes", title: "Planets and asteroids" },
  { kind: "stations", title: "Stations and telescopes" },
];

const onHash = (change: () => void) => {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
};
const readHash = () => window.location.hash.slice(1);

/** Changes the address without a step in the history, and without scrolling. */
function setHash(id: string) {
  const { pathname, search } = window.location;
  window.history.replaceState(
    window.history.state,
    "",
    id ? `#${id}` : pathname + search,
  );
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function Archive({ moments }: { moments: readonly Moment[] }) {
  const field = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const shown = useMemo(
    () => findMoments(moments, search, kind),
    [moments, search, kind],
  );
  const decades = useMemo(() => [...new Set(moments.map(decadeOf))], [moments]);
  const [isNewest, setNewest] = useState(false);
  const inOrder = <T,>(list: readonly T[]) => (isNewest ? list.toReversed() : list);

  /** The open film is in the address, so that you can share it. */
  const openId = useSyncExternalStore(onHash, readHash, () => "");
  const open = moments.find(({ id }) => id === openId);
  /** A film starts by itself only after a press on play, not when you follow a link. */
  const [hasPlayed, setHasPlayed] = useState(false);
  const list = inOrder(open && !shown.includes(open) ? moments : shown);
  const at = open ? list.indexOf(open) : -1;

  function play(event: MouseEvent, moment: Moment) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setHasPlayed(true);
    setHash(moment.id);
  }

  const hero = moments.find(({ id }) => id === "mccandless") ?? moments[0];
  const count = `${shown.length} ${shown.length === 1 ? "film" : "films"}`;
  return (
    <>
      <SkyLife />
      <div className={styles.top}>
        <div className={styles.view} aria-hidden="true">
          <Image
            src={still(hero)}
            alt=""
            fill
            sizes="(width < 56rem) 100vw, 70vw"
            preload
          />
        </div>
        <h1>Space history, on film</h1>
        <form
          className={styles.search}
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label>
            <span className={ui.hidden}>Search the archive</span>
            <input
              ref={field}
              type="search"
              value={search}
              placeholder="Moon, Gagarin, 1969…"
              autoComplete="off"
              onChange={({ target }) => setSearch(target.value)}
            />
          </label>
          <fieldset className={styles.kinds}>
            <legend className={ui.hidden}>Show</legend>
            {kinds.map(({ kind: value, title }) => (
              <label key={value}>
                <input
                  type="radio"
                  name="kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                />
                <span>{title}</span>
              </label>
            ))}
          </fieldset>
        </form>
        <p className={styles.about}>
          <button
            type="button"
            className={styles.sort}
            onClick={() => setNewest(!isNewest)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M6 3V17M2.5 13.5 6 17 9.500 13.500M14 17V3M10.500 6.500 14 3 17.500 6.500" />
            </svg>
            {isNewest ? "Newest first" : "Oldest first"}
            <span className={ui.hidden}>. Turn the order around</span>
          </button>
          <strong role="status">{count}</strong>
        </p>
        <a
          className={styles.credit}
          href={watchUrl(hero)}
          onClick={(event) => play(event, hero)}
        >
          Bruce McCandless, {hero.date.slice(0, 4)}. Play this film
        </a>
      </div>

      <nav className={styles.years} aria-label="Go to a decade">
        {decades.map((decade) => {
          const inDecade = moments.filter((moment) => decadeOf(moment) === decade);
          const hasAny = inDecade.some((moment) => shown.includes(moment));
          return (
            <a key={decade} href={hasAny ? `#from-${decade}` : undefined}>
              <span className={styles.ticks} aria-hidden="true">
                {inDecade.map((moment) => (
                  <i
                    key={moment.id}
                    data-off={shown.includes(moment) ? undefined : ""}
                    data-major={moment.major && ""}
                    style={{ left: `${yearShare(moment.date) * 100}%` }}
                  />
                ))}
              </span>
              {decade}
            </a>
          );
        })}
      </nav>

      <div className={styles.reel}>
        {inOrder(decades).map((decade) => {
          const films = inOrder(shown.filter((moment) => decadeOf(moment) === decade));
          if (films.length === 0) return null;
          return (
            <section
              key={decade}
              id={`from-${decade}`}
              className={styles.decade}
              aria-label={decade}
            >
              <h2>{decade}</h2>
              <ol>
                {films.map((moment) => (
                  <li key={moment.id} data-major={moment.major && ""}>
                    <a
                      href={watchUrl(moment)}
                      aria-haspopup="dialog"
                      aria-label={`Play: ${moment.title}, ${formatDate(moment.date)}`}
                      aria-describedby={`about-${moment.id}`}
                      onClick={(event) => play(event, moment)}
                    >
                      <span className={styles.still}>
                        <Image
                          src={still(moment)}
                          alt=""
                          fill
                          sizes={
                            moment.major
                              ? "(width < 48rem) 100vw, 45vw"
                              : "(width < 48rem) 100vw, 28vw"
                          }
                        />
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M8 5.5V18.5L19 12Z" />
                        </svg>
                        <small>{describeLength(moment.video.seconds)}</small>
                      </span>
                      <time dateTime={moment.date}>{formatDate(moment.date)}</time>
                      <strong>{moment.title}</strong>
                      <span id={`about-${moment.id}`} className={styles.summary}>
                        {moment.summary}
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
        {shown.length === 0 && (
          <div className={styles.nothing}>
            <p>We have no film like that yet.</p>
            <button
              type="button"
              className={ui.button}
              onClick={() => {
                setSearch("");
                setKind("");
                field.current?.focus();
              }}
            >
              Show all films
            </button>
          </div>
        )}
      </div>

      {open && (
        <Theatre
          moment={open}
          isPlaying={hasPlayed}
          onPlay={() => setHasPlayed(true)}
          list={list}
          at={at}
          onChoose={(moment) => setHash(moment.id)}
          onClose={() => setHash("")}
        />
      )}
    </>
  );
}

/** Where a date stands inside its decade, from 0 to 1. */
const yearShare = (date: string) =>
  (Number(date.slice(3, 4)) + (Number(date.slice(5, 7)) - 1) / 12) / 10;
