"use client";

import { type RefObject, useEffect, useState } from "react";

const home = "https://www.youtube-nocookie.com";

/** What YouTube tells us about the film. Every message holds only what changed. */
interface News {
  currentTime?: number;
  duration?: number;
  playerState?: number;
  muted?: boolean;
  volume?: number;
  videoLoadedFraction?: number;
}

const PLAYING = 1;
const WAITING = 3;
const ENDED = 0;

/**
 * Talks to the player of YouTube in a frame, with the messages that its own script uses. So we
 * can show our own controls without loading a script of YouTube in our page.
 */
export function usePlayer(frame: RefObject<HTMLIFrameElement | null>) {
  const [news, setNews] = useState<News>({});

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let hasAnswer = false;
    const listen = () =>
      element.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: "film", channel: "widget" }),
        home,
      );
    const onMessage = (event: MessageEvent) => {
      if (event.source !== element.contentWindow || event.origin !== home) return;
      if (typeof event.data !== "string") return;
      try {
        const { info } = JSON.parse(event.data) as { info?: News | number };
        hasAnswer = true;
        if (info && typeof info === "object") setNews((old) => ({ ...old, ...info }));
      } catch {
        // Not a message for us.
      }
    };
    window.addEventListener("message", onMessage);
    element.addEventListener("load", listen);
    // The player only answers once it is ready, so ask again until it does.
    const again = setInterval(() => {
      if (hasAnswer) clearInterval(again);
      else listen();
    }, 250);
    return () => {
      clearInterval(again);
      window.removeEventListener("message", onMessage);
      element.removeEventListener("load", listen);
    };
  }, [frame]);

  const tell = (func: string, ...args: unknown[]) =>
    frame.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args, id: "film", channel: "widget" }),
      home,
    );

  const state = news.playerState ?? -1;
  return {
    isReady: news.duration !== undefined && news.duration > 0,
    isPlaying: state === PLAYING || state === WAITING,
    hasEnded: state === ENDED,
    hasBegun: state === PLAYING || state === ENDED || state === 2,
    isMuted: news.muted === true || news.volume === 0,
    time: news.currentTime ?? 0,
    length: news.duration ?? 0,
    loaded: news.videoLoadedFraction ?? 0,
    play: () => tell("playVideo"),
    pause: () => tell("pauseVideo"),
    /** `isDone` is false while a finger still drags the bar. */
    seek(time: number, isDone = true) {
      setNews((old) => ({ ...old, currentTime: time }));
      tell("seekTo", time, isDone);
    },
    mute: (isMuted: boolean) => tell(isMuted ? "mute" : "unMute"),
    showWords(isShown: boolean) {
      if (!isShown) return tell("unloadModule", "captions");
      tell("loadModule", "captions");
      tell("setOption", "captions", "track", { languageCode: "en" });
    },
  };
}
