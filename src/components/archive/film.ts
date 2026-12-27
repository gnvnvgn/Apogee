import type { Moment } from "@/lib/content/schema";

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const formatDate = (date: string) => day.format(new Date(date));

export const still = ({ video }: Moment) =>
  `https://i.ytimg.com/vi/${video.id}/${video.still === "large" ? "maxresdefault" : "hqdefault"}.jpg`;

export const watchUrl = ({ video }: Moment) =>
  `https://www.youtube.com/watch?v=${video.id}${video.start ? `&t=${video.start}s` : ""}`;

/** YouTube's player in its privacy mode, without its own buttons. */
export const playerUrl = ({ video }: Moment) => {
  const wishes = new URLSearchParams({
    autoplay: "1",
    controls: "0",
    disablekb: "1",
    enablejsapi: "1",
    fs: "0",
    iv_load_policy: "3",
    origin: window.location.origin,
    playsinline: "1",
    rel: "0",
  });
  if (video.start) wishes.set("start", String(video.start));
  return `https://www.youtube-nocookie.com/embed/${video.id}?${wishes}`;
};
