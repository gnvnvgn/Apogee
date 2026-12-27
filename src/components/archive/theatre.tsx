"use client";

import { RichText } from "@/components/rich-text";
import ui from "@/components/ui.module.css";
import type { Moment } from "@/lib/content/schema";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { FilmPlayer } from "./film-player";
import { formatDate, still, watchUrl } from "./film";
import styles from "./theatre.module.css";

interface TheatreProps {
  moment: Moment;
  isPlaying: boolean;
  onPlay: () => void;
  /** The films in the order of the page, and where this one stands. */
  list: readonly Moment[];
  at: number;
  onChoose: (moment: Moment) => void;
  onClose: () => void;
}

/** One film with its story next to it, and the films around it below. */
export function Theatre({
  moment,
  isPlaying,
  onPlay,
  list,
  at,
  onChoose,
  onClose,
}: TheatreProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const strip = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    dialog.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
    const row = strip.current;
    const here = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && here) {
      row.scrollTo?.({
        left: here.offsetLeft + here.offsetWidth / 2 - row.clientWidth / 2,
      });
    }
  }, [moment]);

  /** Closing the dialog itself brings the focus back to the film in the list. */
  const close = () => dialog.current?.close();
  const { video, sources, date } = moment;
  const [previous, next] = [list[at - 1], list[at + 1]];
  return (
    <dialog
      ref={dialog}
      className={styles.theatre}
      aria-labelledby="film-title"
      onClose={(event) => {
        // React opens it twice while we develop, so it can be open again by now.
        if (event.target === event.currentTarget && !event.currentTarget.open) onClose();
      }}
    >
      {/* The room takes the colours of the film, like the light of a screen. */}
      <div key={video.id} className={styles.light} aria-hidden="true">
        <Image src={still(moment)} alt="" fill sizes="20vw" />
      </div>
      <div className={styles.room}>
        <div className={styles.top}>
          <p>
            Film {at + 1} of {list.length}
          </p>
          <button
            type="button"
            disabled={!previous}
            onClick={() => previous && onChoose(previous)}
            aria-label={previous ? `Previous: ${previous.title}` : "Previous film"}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12.500 4 6.500 10 12.500 16" />
            </svg>
          </button>
          <button
            type="button"
            disabled={!next}
            onClick={() => next && onChoose(next)}
            aria-label={next ? `Next: ${next.title}` : "Next film"}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M7.500 4 13.500 10 7.500 16" />
            </svg>
          </button>
          <button type="button" onClick={close} aria-label="Close the film">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4 16 16M16 4 4 16" />
            </svg>
          </button>
        </div>

        <div className={styles.screen}>
          {isPlaying ? (
            <FilmPlayer key={video.id} moment={moment} />
          ) : (
            <button type="button" onClick={onPlay} aria-label={`Play: ${video.title}`}>
              <Image
                src={still(moment)}
                alt=""
                fill
                sizes="(width < 64rem) 100vw, 70vw"
              />
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.5V18.5L19 12Z" />
              </svg>
            </button>
          )}
        </div>

        <div key={moment.id} className={styles.story}>
          <time dateTime={date}>
            <b>{date.slice(0, 4)}</b>
            {formatDate(date).slice(0, -5)}
          </time>
          <h2 id="film-title" ref={title} tabIndex={-1}>
            {moment.title}
          </h2>
          <p className={styles.summary}>{moment.summary}</p>
          {moment.text.map((paragraph) => (
            <p key={paragraph}>
              <RichText>{paragraph}</RichText>
            </p>
          ))}
          <div className={styles.sources}>
            <p>
              Film: <a href={watchUrl(moment)}>{video.title}</a>, {video.channel} on
              YouTube
            </p>
            {sources.map((source) => (
              <p key={source.url}>
                Source: <a href={source.url}>{source.title}</a>, {source.publisher}
              </p>
            ))}
          </div>
        </div>

        <nav className={styles.more} aria-label="More films">
          <ul ref={strip}>
            {list.map((film) => (
              <li key={film.id} aria-current={film === moment ? "true" : undefined}>
                <button
                  type="button"
                  tabIndex={film === moment ? -1 : undefined}
                  onClick={() => onChoose(film)}
                >
                  <span>
                    <Image src={still(film)} alt="" fill sizes="12rem" />
                  </span>
                  <small>{film.date.slice(0, 4)}</small>
                  {film.title}
                  {film === moment && <span className={ui.hidden}> (now open)</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </dialog>
  );
}
