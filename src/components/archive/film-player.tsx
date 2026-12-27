"use client";

import ui from "@/components/ui.module.css";
import type { Moment } from "@/lib/content/schema";
import Image from "next/image";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { playerUrl, still } from "./film";
import styles from "./film-player.module.css";
import { usePlayer } from "./use-player";

/** "3:07" or "1:02:45". */
function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const two = (value: number) => String(value).padStart(2, "0");
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** The film with our own bar below it, so that nothing lies over the picture. */
export function FilmPlayer({ moment }: { moment: Moment }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const player = usePlayer(frame);
  const [hasWords, setHasWords] = useState(false);
  const [isFull, setFull] = useState(false);
  const { isPlaying, isMuted, time, length, loaded, hasEnded } = player;

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    if (isPlaying) return player.pause();
    if (hasEnded) player.seek(moment.video.start ?? 0);
    player.play();
  };
  const share = (part: number) => `${Math.min(100, Math.max(0, part * 100))}%`;

  return (
    <div
      ref={box}
      className={styles.player}
      data-playing={isPlaying ? "" : undefined}
      style={
        {
          "--at": share(length ? time / length : 0),
          "--loaded": share(loaded),
        } as CSSProperties
      }
    >
      <div className={styles.picture} onClick={toggle}>
        {hasEnded && (
          <Image src={still(moment)} alt="" fill sizes="(width < 64rem) 100vw, 70vw" />
        )}
        <iframe
          ref={frame}
          hidden={hasEnded}
          src={playerUrl(moment)}
          title={`Film: ${moment.video.title}`}
          allow="autoplay; encrypted-media; picture-in-picture"
          tabIndex={-1}
        />
      </div>
      <div className={styles.bar} role="group" aria-label="Film controls">
        <button type="button" onClick={toggle} aria-label={isPlaying ? "Pause" : "Play"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d={
                isPlaying ? "M7 5H10.5V19H7ZM13.5 5H17V19H13.5Z" : "M7.5 4.5V19.5L20 12Z"
              }
            />
          </svg>
        </button>
        <span className={styles.time}>
          {clock(time)} <span>/ {clock(length || moment.video.seconds)}</span>
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.round(length || moment.video.seconds))}
          step={1}
          value={Math.round(time)}
          aria-label="Place in the film"
          aria-valuetext={`${clock(time)} of ${clock(length || moment.video.seconds)}`}
          onChange={({ target }) => player.seek(Number(target.value))}
        />
        <button
          type="button"
          aria-pressed={hasWords}
          className={styles.words}
          onClick={() => {
            player.showWords(!hasWords);
            setHasWords(!hasWords);
          }}
        >
          <span aria-hidden="true">CC</span>
          <span className={ui.hidden}>Subtitles</span>
        </button>
        <button
          type="button"
          onClick={() => player.mute(!isMuted)}
          aria-label={isMuted ? "Sound on" : "Sound off"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.500H7.500L12.500 5V19L7.500 14.500H4Z" />
            <path
              className={styles.line}
              d={
                isMuted
                  ? "M16 9.500 21 14.500M21 9.500 16 14.500"
                  : "M15.500 9C17 10.500 17 13.500 15.500 15M18 6.500C21 9.500 21 14.500 18 17.500"
              }
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => {
            if (isFull) void document.exitFullscreen();
            else void box.current?.requestFullscreen?.();
          }}
          aria-label={isFull ? "Leave full screen" : "Full screen"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              className={styles.line}
              d={
                isFull
                  ? "M9 4V9H4M15 4V9H20M9 20V15H4M15 20V15H20"
                  : "M4 9V4H9M20 9V4H15M4 15V20H9M20 15V20H15"
              }
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
