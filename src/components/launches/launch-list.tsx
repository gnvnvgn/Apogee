"use client";

import {
  type FilterName,
  type Filters,
  filterNames,
  type LaunchFacts,
  matches,
  noFilters,
  type Options,
  readFilters,
  writeFilters,
} from "@/lib/launch-filters";
import { useActiveRow } from "@/lib/use-active-row";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useMemo, useRef, useState } from "react";
import ui from "../ui.module.css";
import { LaunchGlobe, type Place } from "./launch-globe";
import styles from "./launches.module.css";

export interface LaunchItem {
  id: string;
  facts: LaunchFacts;
  /** The planned time has passed, but we have no news yet. */
  isPast?: boolean;
  /** The launch site, when we know where it is. */
  place?: Place;
  /** The finished row, made on the server. */
  row: ReactNode;
}

const labels: Record<FilterName, { label: string; any: string }> = {
  when: { label: "When", any: "Any date" },
  who: { label: "Launched by", any: "Anyone" },
  where: { label: "Launched from", any: "Anywhere" },
  mission: { label: "Type of mission", any: "Any type" },
};

const WEEK = 7 * 86_400_000;
const groups = ["This week", "Later", "Only a rough date", "Waiting for news"] as const;

function groupOf({ facts, isPast }: LaunchItem, now: number): (typeof groups)[number] {
  if (isPast) return "Waiting for news";
  if (facts.day === null) return "Only a rough date";
  return facts.day <= now + WEEK ? "This week" : "Later";
}

interface LaunchListProps {
  items: LaunchItem[];
  options: Options;
  /** The server's clock, so both sides filter on the same moment. */
  now: number;
  /** The title of the page, above the filters. */
  title?: ReactNode;
  /** Where the list comes from, next to the filters. */
  about?: ReactNode;
}

/** The launch list with filters. The filters live in the address, so a view can be shared. */
export function LaunchList({ items, options, now, title, about }: LaunchListProps) {
  const form = useRef<HTMLFormElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const [seen, setSeen] = useState(query);
  const [filters, setFilters] = useState(() => readFilters(query, options));
  // The address changed without a filter being used, for example by the back button.
  if (query !== seen) {
    setSeen(query);
    setFilters(readFilters(query, options));
  }
  const row = useActiveRow(list, filters);

  function change(next: Filters) {
    setFilters(next);
    const search = writeFilters(next);
    window.history.replaceState(null, "", search ? `${pathname}?${search}` : pathname);
  }

  function clear() {
    change(noFilters);
    // The button disappears, so keyboard users continue at the first filter.
    form.current?.querySelector("select")?.focus();
  }

  const shown = items.filter(({ facts }) => matches(facts, filters, now));
  const isFiltered = filterNames.some((name) => filters[name] !== "");
  const sorted = groups.flatMap((group) => {
    const members = shown.filter((item) => groupOf(item, now) === group);
    return members.length > 0 ? [{ group, members }] : [];
  });
  const current =
    shown.find(({ id }) => id === row) ?? sorted.at(0)?.members.at(0) ?? items.at(0);
  const places = useMemo(
    () => [
      ...new Map(
        items.flatMap(({ place }) => (place ? [[place.name, place] as const] : [])),
      ).values(),
    ],
    [items],
  );

  return (
    <LaunchGlobe place={current?.place} places={places}>
      <div className={styles.top}>
        {title}
        <div className={styles.tools}>
          <form
            ref={form}
            className={styles.filters}
            onSubmit={(event) => event.preventDefault()}
          >
            {filterNames.map((name) => (
              <label key={name}>
                <span className={ui.hidden}>{labels[name].label}</span>
                <select
                  name={name}
                  value={filters[name]}
                  data-used={filters[name] ? "" : undefined}
                  onChange={(event) => change({ ...filters, [name]: event.target.value })}
                >
                  <option value="">{labels[name].any}</option>
                  {options[name].map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {isFiltered && (
              <button type="button" onClick={clear}>
                Clear filters
              </button>
            )}
          </form>
          {about}
        </div>
        <p role="status" className={shown.length === 0 ? styles.none : ui.hidden}>
          {shown.length === 0
            ? "No launch matches these filters."
            : `Showing ${shown.length} of ${items.length} launches.`}
        </p>
      </div>
      <div ref={list} className={styles.list}>
        {sorted.map(({ group, members }) => (
          <section key={group}>
            <h2>
              {group} <span aria-hidden="true">{members.length}</span>
            </h2>
            <ul>
              {members.map(({ id, row }) => (
                <li
                  key={id}
                  data-row={id}
                  data-active={id === current?.id ? "" : undefined}
                >
                  {row}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </LaunchGlobe>
  );
}
