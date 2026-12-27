import { plainText } from "./rich-text";
import type { Moment } from "./schema";

/** Ignores capitals and accents. */
const simple = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'").toLowerCase();

const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

const contents = (moment: Moment) =>
  simple(
    [
      moment.title,
      moment.summary,
      plainText(moment.text.join(" ")),
      moment.video.title,
      moment.video.channel,
      moment.date,
      `${Number(moment.date.slice(8))} ${month.format(new Date(moment.date))} ${moment.date.slice(0, 4)}`,
    ].join(" "),
  );

/** Moments of this kind that hold every word of the search, in any order. */
export function findMoments(moments: readonly Moment[], search: string, kind: string) {
  const wanted = simple(search).split(/\s+/).filter(Boolean);
  return moments.filter((moment) => {
    if (kind && moment.kind !== kind) return false;
    const text = contents(moment);
    return wanted.every((word) => text.includes(word));
  });
}

export const decadeOf = (moment: Moment) => `${moment.date.slice(0, 3)}0s`;

/** "48 sec", "4 min" or "1 h 16 min". */
export function describeLength(seconds: number) {
  if (seconds < 90) return `${seconds} sec`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
