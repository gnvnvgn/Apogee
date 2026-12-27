"use client";

import { type CategoryId, categories } from "@/lib/data/categories";
import { fitZoom, limitView, type View } from "@/lib/orbit/globe";
import { type OrbitRecord, positionAt } from "@/lib/orbit/position";
import dynamic from "next/dynamic";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { DataUpdated } from "../data-updated";
import { Info } from "../info";
import { Term } from "../term";
import ui from "../ui.module.css";
import { Controls } from "./controls";
import { BrightList, PassList, type Place } from "./passes";
import { PlaceSearch } from "./place-search";
import { SatelliteFacts } from "./satellite-facts";
import styles from "./satellites.module.css";
import { Tabs } from "./tabs";
import { useBrightPasses } from "./use-bright-passes";
import { useSatellites } from "./use-satellites";

const Globe = dynamic(() => import("./globe"), {
  ssr: false,
  loading: () => <p className={styles.canvas}>Loading the globe…</p>,
});

const ISS_NUMBER = 25544;
const isIss = (orbit: OrbitRecord) => orbit.NORAD_CAT_ID === ISS_NUMBER;
const categoryIds = Object.keys(categories) as CategoryId[];
const RESULTS = 8;

const tabs = [
  { id: "now", name: "Where it is" },
  { id: "sky", name: "Over your home" },
  { id: "find", name: "Find one" },
] as const;
type Tab = (typeof tabs)[number]["id"];

export interface CategoryText {
  id: string;
  name: string;
  summary: string;
}

interface SatelliteMapProps {
  /** The explanation of each group, from the content files. */
  texts: Record<CategoryId, CategoryText>;
  /** The title and the first words of the page. */
  children?: ReactNode;
}

export function SatelliteMap({ texts, children }: SatelliteMapProps) {
  const [category, setCategory] = useState<CategoryId>("stations");
  const [place, setPlace] = useState<Place>();
  const needed = useMemo<CategoryId[]>(
    () => ["stations", category, ...(place ? (["bright"] as const) : [])],
    [category, place],
  );
  const { results, retry } = useSatellites(needed);
  const [selected, setSelected] = useState<OrbitRecord>();
  const [tab, setTab] = useState<Tab>("now");
  const [isBright, setBright] = useState(false);
  const globe = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [search, setSearch] = useState("");
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [turned, setTurned] = useState<Partial<View>>({});

  const result = results[category];
  const orbits = useMemo(
    () => (result && result.status !== "unavailable" ? result.data : []),
    [result],
  );
  const stations = results.stations;
  const iss =
    stations && stations.status !== "unavailable" ? stations.data.find(isIss) : undefined;
  // The ISS has a list of its own.
  const brightResult = results.bright;
  const bright = useMemo(() => {
    if (!brightResult) return undefined;
    if (brightResult.status === "unavailable") return [];
    return brightResult.data.filter((orbit) => !isIss(orbit));
  }, [brightResult]);
  const brightPasses = useBrightPasses(bright, place);
  // Until the visitor zooms, the globe is as large as the chosen group allows.
  const fit = useMemo(() => (orbits.length > 0 ? fitZoom(orbits) : 0.8), [orbits]);
  const view: View = { longitude: 10, latitude: 25, zoom: fit, ...turned };

  const found = useMemo(() => {
    const words = search.trim().toLowerCase();
    if (!words) return [];
    return orbits.filter(({ OBJECT_NAME }) => OBJECT_NAME.toLowerCase().includes(words));
  }, [orbits, search]);

  function choose(next: CategoryId) {
    setCategory(next);
    setSelected(undefined);
    setSearch("");
    setTurned(({ longitude, latitude }) =>
      longitude === undefined ? {} : { longitude, latitude },
    );
  }

  const lookAt = (longitude: number, latitude: number) =>
    setTurned((previous) => ({ ...previous, longitude, latitude }));

  function select(orbit: OrbitRecord) {
    setSelected(isIss(orbit) ? undefined : orbit);
    setTab("now");
  }

  /** Selects a satellite from a list and turns the globe towards it. */
  function show(orbit: OrbitRecord) {
    select(orbit);
    const position = positionAt(orbit, new Date(pausedAt ?? Date.now()));
    if (position) lookAt(position.longitude, position.latitude);
  }

  /** On a phone the globe may be far above the list. */
  function bringGlobe() {
    const element = globe.current;
    if (!element || element.getBoundingClientRect().bottom > 120) return;
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ block: "center", behavior: isCalm ? "auto" : "smooth" });
  }

  function goTo(next: Place) {
    setPlace(next);
    setBright(false);
    lookAt(next.longitude, Math.min(Math.max(next.latitude, -60), 60));
  }

  // The search box goes away, so the focus moves to the answer.
  useEffect(() => {
    if (place) heading.current?.focus({ preventScroll: true });
  }, [place]);

  const step = Math.min(30, 12 / view.zoom);
  const turn = (longitude: number, latitude: number) =>
    setTurned(
      limitView({
        ...view,
        longitude: view.longitude + longitude * step,
        latitude: view.latitude + latitude * step,
      }),
    );
  const zoom = (factor: number) =>
    setTurned(limitView({ ...view, zoom: view.zoom * factor }));

  const followed = selected ?? iss;
  const followedName =
    followed &&
    (isIss(followed) ? "The International Space Station" : followed.OBJECT_NAME);

  return (
    <div className={styles.map}>
      <div className={styles.intro}>{children}</div>

      <div ref={globe} className={styles.globe}>
        <div className={styles.above}>
          <fieldset className={styles.groups}>
            <legend className={ui.hidden}>Show on the globe</legend>
            {categoryIds.map((id) => (
              <label key={id}>
                <input
                  type="radio"
                  name="group"
                  value={id}
                  checked={category === id}
                  onChange={() => choose(id)}
                />
                <span>{categories[id].label}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.group}>
            <p role="status">
              {!result && "Loading satellites…"}
              {orbits.length > 0 &&
                `${orbits.length.toLocaleString("en-GB")} objects on the globe.`}
            </p>
            <p>
              <Term id={texts[category].id}>What are these?</Term>
            </p>
            {result?.status === "unavailable" && (
              <>
                <DataUpdated result={result} />
                <button
                  type="button"
                  className={ui.button}
                  onClick={() => retry(category)}
                >
                  Try again
                </button>
              </>
            )}
          </div>
        </div>
        <Globe
          orbits={orbits}
          iss={iss}
          selected={selected}
          observer={place}
          view={view}
          pausedAt={pausedAt}
          onView={setTurned}
          onSelect={select}
        />
        <div className={styles.below}>
          <Controls
            isPaused={pausedAt !== null}
            onTurn={turn}
            onZoom={zoom}
            onPause={() => setPausedAt(pausedAt === null ? Date.now() : null)}
          />
          <Info id="about-globe" label="About this globe, and sources">
            <p>
              Drag the globe to turn it, or select a dot. The dots are far larger than
              real satellites. The bright half of the Earth is in daylight.
            </p>
            <p>
              Orbits: <a href="https://celestrak.org/NORAD/elements/">CelesTrak</a>. Your
              browser works out every position from them. Land:{" "}
              <a href="https://www.naturalearthdata.com/">Natural Earth</a>.
            </p>
            <p>
              <Link href="/data">Where all our data comes from</Link>
            </p>
          </Info>
        </div>
      </div>

      <div className={styles.side}>
        <Tabs label="Satellites" tabs={tabs} chosen={tab} onChoose={setTab}>
          {tab === "now" && (
            <section aria-labelledby="now-title">
              <div className={styles.title}>
                <h2 id="now-title">
                  {selected ? (
                    selected.OBJECT_NAME
                  ) : (
                    <Term id="iss">International Space Station</Term>
                  )}
                </h2>
                {followed && (
                  <p className={pausedAt === null ? styles.live : styles.small}>
                    {pausedAt === null ? "Live" : "Paused"}
                  </p>
                )}
              </div>
              {followed && <SatelliteFacts orbit={followed} pausedAt={pausedAt} />}
              {!followed && !stations && <p>Loading…</p>}
              {!followed && stations && (
                <DataUpdated result={{ status: "unavailable" }} />
              )}
              {followed && (
                <div className={styles.actions}>
                  {selected ? (
                    <button
                      type="button"
                      className={ui.button}
                      onClick={() => setSelected(undefined)}
                    >
                      Back to the space station
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={ui.button}
                      onClick={() => {
                        show(followed);
                        bringGlobe();
                      }}
                    >
                      Show the ISS on the globe
                    </button>
                  )}
                  <button
                    type="button"
                    className={ui.button}
                    onClick={() => {
                      setBright(false);
                      setTab("sky");
                    }}
                  >
                    When is it over my home?
                  </button>
                </div>
              )}
            </section>
          )}

          {tab === "sky" && (
            <section aria-labelledby="sky-title">
              <div className={styles.title}>
                <h2 id="sky-title" ref={heading} tabIndex={-1}>
                  {place
                    ? `Over ${place.name}${place.area ? `, ${place.area}` : ""}`
                    : "What flies over you?"}
                </h2>
                <Info id="about-passes" label="About your location and these times">
                  <p>
                    When you type a place, our server looks up the name with{" "}
                    <a href="https://open-meteo.com/en/docs/geocoding-api">Open-Meteo</a>,
                    which uses data from <a href="https://www.geonames.org">GeoNames</a>.
                    They do not see who asked. A location from your device or the globe
                    never leaves your browser.
                  </p>
                  <p>
                    We calculate the times ourselves from the orbit data, so they can be a
                    little off. They are in the time zone of your device. We list passes
                    that rise above 10°: 0° is the horizon and 90° is straight up. You can
                    only see a satellite when your sky is dark and it is still in
                    sunlight.
                  </p>
                </Info>
              </div>
              {!place && <PlaceSearch middle={view} onPlace={goTo} />}
              {place && (
                <>
                  <div className={styles.switch}>
                    <button
                      type="button"
                      aria-pressed={!isBright}
                      onClick={() => setBright(false)}
                    >
                      {selected ? selected.OBJECT_NAME : "Space station"}
                    </button>
                    <button
                      type="button"
                      aria-pressed={isBright}
                      onClick={() => setBright(true)}
                    >
                      Bright satellites
                    </button>
                    <button
                      type="button"
                      className={styles.change}
                      onClick={() => setPlace(undefined)}
                    >
                      Change place
                    </button>
                  </div>
                  {!isBright && followed && followedName && (
                    <PassList
                      orbit={followed}
                      name={followedName}
                      isIss={isIss(followed)}
                      place={place}
                    />
                  )}
                  {!isBright && !followed && (
                    <DataUpdated result={{ status: "unavailable" }} />
                  )}
                  {isBright &&
                    (brightResult?.status === "unavailable" ? (
                      <DataUpdated result={brightResult} />
                    ) : (
                      <BrightList
                        bright={brightPasses}
                        place={place}
                        onShow={(orbit) => {
                          if (category !== "bright") choose("bright");
                          show(orbit);
                          bringGlobe();
                        }}
                      />
                    ))}
                </>
              )}
            </section>
          )}

          {tab === "find" && (
            <section aria-labelledby="find-title">
              <h2 id="find-title">Find one by name</h2>
              <div className={styles.field}>
                <label htmlFor="name">In the group {categories[category].label}</label>
                <input
                  id="name"
                  type="search"
                  value={search}
                  placeholder={orbits[0]?.OBJECT_NAME}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <p role="status" className={styles.small}>
                {!search.trim()
                  ? "Choose another group above the globe to search there."
                  : found.length === 0
                    ? "Nothing in this group has that name."
                    : found.length > RESULTS
                      ? `${found.length.toLocaleString("en-GB")} found. The first ${RESULTS} are below.`
                      : `${found.length} found.`}
              </p>
              <ul className={styles.results}>
                {found.slice(0, RESULTS).map((orbit) => (
                  <li key={orbit.NORAD_CAT_ID}>
                    <button
                      type="button"
                      onClick={() => {
                        show(orbit);
                        bringGlobe();
                      }}
                    >
                      {orbit.OBJECT_NAME}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Tabs>
        {result && result.status !== "unavailable" && (
          <div className={styles.small}>
            <DataUpdated result={result} />
          </div>
        )}
      </div>
    </div>
  );
}
