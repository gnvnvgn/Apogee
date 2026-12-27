"use client";

import type { Word } from "@/lib/content/word-map";
import { useActiveRow } from "@/lib/use-active-row";
import { useEffect, useMemo, useRef, useState } from "react";
import { useExplain } from "../explainer";
import { SkyLife } from "../sky-life";
import { HeaderStatus } from "../header-status";
import { Term } from "../term";
import ui from "../ui.module.css";
import styles from "./glossary.module.css";
import { WordSky } from "./word-sky";

interface GlossaryProps {
  words: Word[];
  kinds: readonly { kind: Word["kind"]; title: string }[];
}

const simple = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every word as a line in a list and as a star in a sky. They light up together. */
export function Glossary({ words, kinds }: GlossaryProps) {
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<WordSky>(undefined);
  const wake = useRef<() => void>(undefined);
  const explain = useExplain();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const row = useActiveRow(list, `${search}|${kind}`);

  const shown = useMemo(() => {
    const wanted = simple(search.trim());
    const inKind = words.flatMap((word, i) => (!kind || word.kind === kind ? [i] : []));
    const named = inKind.filter((i) => simple(words[i].name).includes(wanted));
    // Nothing has this name: perhaps an explanation mentions it.
    return named.length > 0
      ? named
      : inKind.filter((i) => simple(words[i].summary).includes(wanted));
  }, [words, search, kind]);

  /** The word with the most links is the heart of the map, until the reader picks one. */
  const heart = useMemo(
    () =>
      shown.reduce(
        (best, i) => (words[i].links.length > words[best].links.length ? i : best),
        shown[0] ?? 0,
      ),
    [shown, words],
  );
  const chosen = shown.find((i) => words[i].id === row);
  const [hasMoved, setHasMoved] = useState(false);
  const active = (hasMoved ? chosen : undefined) ?? heart;
  /**
   * The sky and the text below it wait until the reader rests at a word for a moment.
   * Otherwise they would run through all words during a quick scroll.
   */
  const [rested, setRested] = useState(active);
  useEffect(() => {
    const rest = setTimeout(() => setRested(active), 180);
    return () => clearTimeout(rest);
  }, [active]);
  const word = words[rested];

  const latest = useRef({ rested, shown: new Set(shown) });
  useEffect(() => {
    latest.current = { rested, shown: new Set(shown) };
    wake.current?.();
  }, [rested, shown]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const painter = new WordSky(element, context, words);
    sky.current = painter;
    let frame = 0;
    let before = 0;
    const step = (now: number) => {
      frame = 0;
      const seconds = Math.min(Math.max((now - before) / 1000, 0.008), 0.04);
      before = now;
      const still = !window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
      const { rested, shown } = latest.current;
      if (painter.step(rested, shown, still ? undefined : seconds)) schedule();
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(step);
    };
    wake.current = schedule;
    const onResize = () => {
      painter.resize();
      schedule();
    };
    const onScroll = () => {
      setHasMoved(window.scrollY > 40);
      schedule();
    };
    onResize();
    void document.fonts?.ready.then(schedule);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, [words]);

  const count = `${shown.length} ${shown.length === 1 ? "word" : "words"}`;
  return (
    <>
      <canvas ref={canvas} className={ui.backdrop} aria-hidden="true" />
      <SkyLife />
      <HeaderStatus>
        <span aria-hidden="true">{words[active].name[0]}</span>
      </HeaderStatus>
      <div className={styles.top}>
        <h1>Space, word by word</h1>
        <form
          className={styles.search}
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label>
            <span className={ui.hidden}>Search the glossary</span>
            <input
              ref={field}
              type="search"
              value={search}
              placeholder="Search a word"
              autoComplete="off"
              onChange={({ target }) => setSearch(target.value)}
            />
          </label>
          <fieldset className={styles.kinds}>
            <legend className={ui.hidden}>Show</legend>
            {[{ kind: "", title: "All" }, ...kinds].map(({ kind: value, title }) => (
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
      </div>
      <p role="status" className={ui.hidden}>
        {count}
      </p>
      <div className={styles.body}>
        {shown.length > 0 ? (
          <ul
            ref={list}
            className={styles.words}
            onPointerOver={() => setHasMoved(true)}
            onFocus={() => setHasMoved(true)}
          >
            {shown.map((i) => (
              <li
                key={words[i].id}
                data-row={words[i].id}
                data-active={i === active ? "" : undefined}
              >
                <Term id={words[i].id}>{words[i].name}</Term>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.nothing}>
            <p>We have no word like that yet.</p>
            <button
              type="button"
              className={ui.button}
              onClick={() => {
                setSearch("");
                setKind("");
                field.current?.focus();
              }}
            >
              Show all words
            </button>
          </div>
        )}
        {/* A preview for people who can see it. Each word in the list opens the same. */}
        <div
          className={styles.reader}
          aria-hidden="true"
          onClick={({ clientX, clientY }) => {
            const found = sky.current?.find(clientX, clientY) ?? -1;
            if (found >= 0) explain({ id: words[found].id });
          }}
          onPointerMove={({ currentTarget, clientX, clientY }) => {
            const isOn = (sky.current?.find(clientX, clientY) ?? -1) >= 0;
            currentTarget.style.cursor = isOn ? "pointer" : "";
          }}
        >
          <p key={word.id}>{word.summary}</p>
        </div>
      </div>
    </>
  );
}
