/** What the launch list can be filtered on. Safe for the browser. */
export const filterNames = ["when", "who", "where", "mission"] as const;
export type FilterName = (typeof filterNames)[number];
/** An empty string means "any". */
export type Filters = Record<FilterName, string>;
export interface Option {
  value: string;
  label: string;
}
export type Options = Record<FilterName, Option[]>;

export interface LaunchFacts {
  who: string;
  where: string;
  mission: string;
  /** Planned lift-off in milliseconds, or null when not even the day is known. */
  day: number | null;
}

const DAY = 86_400_000;

export const whenOptions: Option[] = [
  { value: "7", label: "Next 7 days" },
  { value: "30", label: "Next 30 days" },
  { value: "known", label: "Any known day" },
  { value: "rough", label: "Only a rough date" },
];

export const noFilters: Filters = { when: "", who: "", where: "", mission: "" };

/** Reads filters from a web address and ignores values that are not on offer. */
export function readFilters(query: string, options: Options): Filters {
  const params = new URLSearchParams(query);
  const filters = { ...noFilters };
  for (const name of filterNames) {
    const value = params.get(name) ?? "";
    if (options[name].some((option) => option.value === value)) filters[name] = value;
  }
  return filters;
}

export function writeFilters(filters: Filters): string {
  const used = filterNames.filter((name) => filters[name] !== "");
  return new URLSearchParams(used.map((name) => [name, filters[name]])).toString();
}

function matchesWhen(day: number | null, when: string, now: number): boolean {
  if (when === "") return true;
  if (when === "rough") return day === null;
  if (day === null) return false;
  return when === "known" || day <= now + Number(when) * DAY;
}

export function matches(facts: LaunchFacts, filters: Filters, now: number): boolean {
  return (
    matchesWhen(facts.day, filters.when, now) &&
    (["who", "where", "mission"] as const).every(
      (name) => filters[name] === "" || filters[name] === facts[name],
    )
  );
}

/** Each different option once, in alphabetical order. */
export const uniqueOptions = (options: Option[]): Option[] =>
  [...new Map(options.map((option) => [option.value, option])).values()].sort((a, b) =>
    a.label.localeCompare(b.label, "en"),
  );
