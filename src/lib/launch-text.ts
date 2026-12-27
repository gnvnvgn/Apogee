import type { Launch } from "@/lib/data/launches";

/** Launch Library writes "Unknown Payload" or "Unknown Pad" when it has no name. */
export const known = (name: string) => (name.startsWith("Unknown") ? undefined : name);

/** Launch Library's text about the mission, unless it only says that details will follow. */
export function missionText(launch: Launch) {
  const text = launch.mission?.description?.trim();
  return text && !/^details tb[dca]/i.test(text) ? text : undefined;
}

const dayPrecisions = ["Second", "Minute", "Hour", "Morning", "Afternoon", "Day"];

/** True when we know at least on which day the launch is planned. */
export const isDayKnown = (launch: Launch) =>
  dayPrecisions.includes(launch.precision?.name ?? "");

const format = (time: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(time),
  );
const longDay = { day: "numeric", month: "long", year: "numeric" } as const;

const quarters: Record<string, string> = {
  "Quarter 1": "January to March",
  "Quarter 2": "April to June",
  "Quarter 3": "July to September",
  "Quarter 4": "October to December",
  "Year Half 1": "January to June",
  "Year Half 2": "July to December",
};

/**
 * The planned date in words, no more exact than Launch Library's `precision`. Times known
 * to the hour or better are shown by `LaunchTime`, in the visitor's time zone.
 */
export function describeDate(time: string, precision: string | undefined): string {
  const year = format(time, { year: "numeric" });
  switch (precision) {
    case "Second":
    case "Minute":
    case "Hour":
    case "Day":
      return format(time, longDay);
    case "Morning":
    case "Afternoon":
      return `${format(time, longDay)}, ${precision.toLowerCase()} at the launch site`;
    case "Week":
      return `Week of ${format(time, longDay)}`;
    case "Month":
      return format(time, { month: "long", year: "numeric" });
    case "Year":
      return `Some time in ${year}`;
    case "Fiscal Year":
      return `Budget year ${year}`;
    case "Decade":
      return `In the ${year.slice(0, 3)}0s`;
    default: {
      const months = quarters[precision ?? ""];
      return months ? `${months} ${year}` : "Date not certain";
    }
  }
}

/** "1st", "22nd", "113th". */
export function ordinal(value: number) {
  const endings = { one: "st", two: "nd", few: "rd" } as Record<string, string>;
  const kind = new Intl.PluralRules("en", { type: "ordinal" }).select(value);
  return `${value}${endings[kind] ?? "th"}`;
}

/** Degrees as on a map: "28.6° north, 80.6° west". */
export function placeText(latitude: number, longitude: number) {
  const part = (value: number, plus: string, minus: string) =>
    `${Math.abs(value).toFixed(1)}° ${value < 0 ? minus : plus}`;
  return `${part(latitude, "north", "south")}, ${part(longitude, "east", "west")}`;
}

const landings: Record<string, string | undefined> = {
  "Autonomous Spaceport Drone Ship": "on a ship at sea",
  "Return to Launch Site": "back on land, near the launch site",
};

/** What we know about a first stage: earlier flights, and where it should come down. */
/** What we know about one first stage. Afterwards we only know what the plan was. */
export function boosterText(
  { serial, flight, landing, landsAt }: Launch["boosters"][0],
  isOver = false,
) {
  const name = serial && known(serial);
  const parts: string[] = [];
  if (name && flight === 1) parts.push(`Its first stage, ${name}, is new.`);
  if (name && flight && flight > 1) {
    parts.push(
      `Its first stage, ${name}, ${isOver ? "made" : "is planned for"} its ${ordinal(flight)} flight.`,
    );
  }
  const where = landing && landings[landing];
  if (where) {
    const place = landsAt && known(landsAt);
    parts.push(
      `${parts.length > 0 ? "It" : "The first stage"} ${isOver ? "was meant to" : "should"} land ${where}${place ? `: ${place}` : ""}.`,
    );
  }
  return parts.length > 0 ? parts.join(" ") : undefined;
}

/** The same for all first stages together: a Falcon Heavy has three. */
export function boosterTexts(boosters: Launch["boosters"], isOver = false) {
  const texts = boosters
    .map((one) => boosterText(one, isOver))
    .filter((text) => text !== undefined);
  if (boosters.length < 2) return texts;
  const counts = ["One", "Two", "Three", "Four"];
  return [...new Set(texts)].map((text) => {
    const count = texts.filter((one) => one === text).length;
    const who = `${counts[count - 1] ?? count} of its lower stages`;
    const together = text.replace(/^The first stage|^Its first stage/, who);
    return count > 1 ? together.replace(" was meant", " were meant") : together;
  });
}
