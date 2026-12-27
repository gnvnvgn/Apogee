"use client";

import Link from "next/link";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useMemo,
  useRef,
  useState,
} from "react";
import { judge } from "@/lib/simulator/flight";
import { missions } from "@/lib/simulator/missions";
import {
  buildRocket,
  canLand,
  cargos,
  type CargoId,
  copies,
  type Design,
  type Fuel,
  liftOf,
  massOf,
  type Paint,
  presets,
  type RealId,
  type Size,
  speedOf,
  type Width,
  widths,
} from "@/lib/simulator/parts";
import { Arrow } from "../arrow";
import { Term } from "../term";
import ui from "../ui.module.css";
import styles from "./builder.module.css";
import {
  BoostersIcon,
  CargoIcon,
  EnginesIcon,
  LegsIcon,
  TankIcon,
  ThirdIcon,
  Tick,
  WidthIcon,
} from "./icons";
import type { PartId } from "./ship";
import shared from "./simulator.module.css";
import type { Game } from "./use-game";
import { clearLog, useLog } from "./use-log";
import { heightText, oneText, tonsText, verdicts } from "./words";

/** What a rocket needs in this game: the speed of an orbit, and what gravity and air cost. */
const NEEDED = 9_500;

const fuels: Record<Fuel, [name: string, flame: string, note: string]> = {
  kerosene: ["Kerosene", "#ff9d2e", "Heavy, but strong"],
  methane: ["Methane", "#9a9dff", "In between"],
  hydrogen: ["Hydrogen", "#bfe0ff", "Light and thrifty"],
};
const sizes: Record<Size, string> = { small: "Small", medium: "Medium", large: "Large" };
const paints: Record<Paint, [name: string, colour: string]> = {
  white: ["White", "#eef0f1"],
  orange: ["Orange foam", "#b5622c"],
  steel: ["Bare steel", "#aeb6bc"],
  black: ["Black", "#26292d"],
};
const cargoNames: Record<CargoId, [name: string, note: string]> = {
  cubes: ["Small satellites", "Eight at once"],
  satellite: ["Satellite", "For phones and TV"],
  telescope: ["Telescope", "Looks at the stars"],
  capsule: ["Crew", "People on board"],
  moonship: ["Moon ship", "With a lander"],
};
const widthNames: Record<Width, string> = {
  slim: "Slim",
  standard: "Normal",
  wide: "Wide",
  giant: "Giant",
};
const examples = { light: "Light", allround: "All-round", heavy: "Heavy" } as const;

/** What the page knows about the real rocket behind a copy. */
export interface Real {
  id: RealId;
  name: string;
  height: number;
  note?: string;
  drawing: ReactNode;
}

type Tab = "copies" | PartId | "look";

const isSame = (a: Design, b: Design) => JSON.stringify(a) === JSON.stringify(b);
const entries = <Id extends string, Value>(record: Record<Id, Value>) =>
  Object.entries(record) as [Id, Value][];

interface Option<Value> {
  id: Value;
  name: ReactNode;
  note?: ReactNode;
  picture: ReactNode;
}

/** One question, with a card for every answer. */
function Choice<Value extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
  isLarge,
}: {
  name: string;
  legend: ReactNode;
  options: readonly Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** With a photo instead of a small icon. */
  isLarge?: boolean;
}) {
  return (
    <fieldset className={styles.choice} data-large={isLarge ? "" : undefined}>
      <legend>{legend}</legend>
      <div>
        {options.map(({ id, name: label, note, picture }) => (
          <label key={id}>
            <input
              type="radio"
              name={name}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            <span>
              {picture}
              <strong>{label}</strong>
              {note && <small>{note}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Something extra that you add or leave out. */
function Extra({
  name,
  note,
  picture,
  isOn,
  onChange,
}: {
  name: string;
  note: string;
  picture: ReactNode;
  isOn: boolean;
  onChange: () => void;
}) {
  return (
    <fieldset className={styles.choice}>
      <legend>Extra</legend>
      <div>
        <label>
          <input type="checkbox" checked={isOn} onChange={onChange} />
          <span>
            {picture}
            <strong>{name}</strong>
            <small>{note}</small>
          </span>
        </label>
      </div>
    </fieldset>
  );
}

const flame = (fuel: Fuel) => (
  <i className={styles.dot} style={{ background: fuels[fuel][1] }} aria-hidden="true" />
);
const fuelOptions = entries(fuels).map(([id, [name, , note]]) => ({
  id,
  name,
  note,
  picture: flame(id),
}));
const tankOptions = entries(sizes).map(([id, name]) => ({
  id,
  name,
  picture: <TankIcon size={id} />,
}));

export function Builder({ game, real }: { game: Game; real: readonly Real[] }) {
  const { design, part } = game;
  const { cargo, upper, main, boosters, extra, paint, width } = design;
  const { verdict } = useMemo(() => judge(design), [design]);
  const rocket = useMemo(() => buildRocket(design), [design]);
  const lift = liftOf(rocket);
  const speed = speedOf(rocket);
  const words = verdicts[verdict];
  const [other, setOther] = useState<"copies" | "look">("copies");
  const tab: Tab = part ?? other;
  const dock = useRef<HTMLDivElement>(null);
  const set = (change: Partial<Design>) => {
    const next = { ...design, ...change };
    // Legs and the pattern of a real rocket only fit the width they were made for.
    if (next.width !== width || !next.trim) delete next.trim;
    game.choose(next);
  };
  const open = (next: Tab) => {
    const isPart = next !== "copies" && next !== "look";
    game.choosePart(isPart ? next : undefined);
    if (!isPart) setOther(next);
  };
  const copy = real.find(({ id }) => isSame(copies[id].design, design));

  const tabs: { id: Tab; name: string; text: string }[] = [
    { id: "copies", name: "Real rockets", text: copy?.name ?? "Or start simple" },
    { id: "cargo", name: "Cargo", text: cargoNames[cargo][0] },
    {
      id: "upper",
      name: "Top stage",
      text: `${fuels[upper.fuel][0]}, ${upper.tank}`,
    },
    {
      id: "main",
      name: "Main stage",
      text: `${fuels[main.fuel][0]}, ${main.engines} engine${main.engines > 1 ? "s" : ""}`,
    },
    { id: "outside", name: "Boosters", text: boosters ? String(boosters) : "None" },
    {
      id: "look",
      name: "Look",
      text: `${widthNames[width]}, ${paints[paint][0].toLowerCase()}`,
    },
  ];
  const onKey = (event: KeyboardEvent) => {
    const at = tabs.findIndex(({ id }) => id === tab);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[
      event.key
    ];
    if (to === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    const next = tabs[(to + tabs.length) % tabs.length].id;
    open(next);
    dock.current?.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  };

  const panels: Record<Tab, () => ReactNode> = {
    copies: () => (
      <>
        <ul className={styles.copies}>
          {real.map(({ id, name, height, note, drawing }) => (
            <li key={id} data-on={copy?.id === id ? "" : undefined}>
              <button
                type="button"
                aria-pressed={copy?.id === id}
                aria-label={`Build a copy of ${name}${copies[id].toMoon ? ", for a Moon landing" : ""}`}
                onClick={() => game.choose(copies[id].design)}
              >
                <span
                  className={styles.figure}
                  style={{ "--tall": height } as CSSProperties}
                >
                  {drawing}
                </span>
                <strong>{name}</strong>
                <small>{copies[id].note}</small>
                {copies[id].toMoon && (
                  <span className={styles.moon}>
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M12.6 2.2A8 8 0 1 0 17.8 13.4 6.6 6.6 0 0 1 12.600 2.200Z" />
                    </svg>
                    Moon Landing
                  </span>
                )}
              </button>
              <Link href={`/rockets/${id}`} title={note}>
                The real one: {height} m<span className={ui.hidden}> tall, {name}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className={styles.examples}>
          <h3 id="examples">Or start simple</h3>
          <div role="group" aria-labelledby="examples">
            {entries(examples).map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={isSame(presets[id], design)}
                onClick={() => game.choose(presets[id])}
              >
                {name}
              </button>
            ))}
          </div>
          <p>
            Copies use the fuels, engines and stages of the real rocket. The weights and
            forces are ours.
          </p>
        </div>
      </>
    ),
    cargo: () => (
      <Choice
        name="cargo"
        isLarge
        legend={
          <>
            What goes up, the <Term id="payload">payload</Term>. The heavier it is, the
            larger the rocket must be.
          </>
        }
        options={entries(cargoNames).map(([id, [name, note]]) => ({
          id,
          name,
          note: `${note}, ${oneText(cargos[id].mass / 1000)} tons`,
          picture: game.photos[id] ? (
            // eslint-disable-next-line @next/next/no-img-element -- drawn on this page
            <img src={game.photos[id]} alt="" width={150} height={105} />
          ) : (
            <CargoIcon id={id} />
          ),
        }))}
        value={cargo}
        onChange={(next) => set({ cargo: next })}
      />
    ),
    upper: () => (
      <>
        <Choice
          name="upper-fuel"
          legend="Fuel"
          options={fuelOptions}
          value={upper.fuel}
          onChange={(fuel) => set({ upper: { ...upper, fuel } })}
        />
        <Choice
          name="upper-tank"
          legend="Tank"
          options={tankOptions}
          value={upper.tank}
          onChange={(tank) => set({ upper: { ...upper, tank } })}
        />
        <Extra
          name="Third stage"
          note="A small one on top"
          picture={<ThirdIcon />}
          isOn={extra}
          onChange={() => set({ extra: !extra })}
        />
      </>
    ),
    main: () => (
      <>
        <Choice
          name="main-fuel"
          legend="Fuel"
          options={fuelOptions}
          value={main.fuel}
          onChange={(fuel) => set({ main: { ...main, fuel } })}
        />
        <Choice
          name="main-tank"
          legend="Tank"
          options={tankOptions}
          value={main.tank}
          onChange={(tank) => set({ main: { ...main, tank } })}
        />
        <Choice
          name="engines"
          legend="Engines"
          options={[1, 3, 5, 7, 9].map((count) => ({
            id: count,
            name: count,
            picture: <EnginesIcon count={count} />,
          }))}
          value={main.engines}
          onChange={(engines) => set({ main: { ...main, engines } })}
        />
        {width === "standard" && (
          <Extra
            name="Legs and fins"
            note="So that it can land"
            picture={<LegsIcon />}
            isOn={canLand(design)}
            onChange={() => set({ trim: canLand(design) ? undefined : "falcon" })}
          />
        )}
      </>
    ),
    outside: () => (
      <Choice
        name="boosters"
        legend={
          <>
            Extra rockets on the side, <Term id="booster">boosters</Term>. Once lit, they
            cannot be turned off.
          </>
        }
        options={([0, 2, 4] as const).map((count) => ({
          id: count,
          name: count || "None",
          note: ["The lightest", "", "A strong push", "", "The strongest"][count],
          picture: <BoostersIcon count={count} />,
        }))}
        value={boosters}
        onChange={(next) => set({ boosters: next })}
      />
    ),
    look: () => (
      <>
        <Choice
          name="width"
          legend="Width. Tanks and engines grow with it."
          options={entries(widthNames).map(([id, name]) => ({
            id,
            name,
            note: `${widths[id].wide} m`,
            picture: <WidthIcon width={id} />,
          }))}
          value={width}
          onChange={(next) => set({ width: next })}
        />
        <Choice
          name="paint"
          legend="Colour"
          options={entries(paints).map(([id, [name, colour]]) => ({
            id,
            name,
            picture: <i className={styles.paint} style={{ background: colour }} />,
          }))}
          value={paint}
          onChange={(next) => set({ paint: next })}
        />
      </>
    ),
  };

  return (
    <>
      <Challenges />
      <div className={styles.side}>
        <dl className={shared.figures}>
          <div>
            <dt>Height</dt>
            <dd>
              {Math.round(rocket.tall)} <span>m</span>
            </dd>
          </div>
          <div>
            <dt>Weight</dt>
            <dd>
              {tonsText(massOf(rocket))} <span>tons</span>
            </dd>
          </div>
        </dl>
        <Meter
          name={
            <>
              Push, the <Term id="thrust">thrust</Term>
            </>
          }
          value={`${oneText(lift)}× its weight`}
          share={lift / 2.5}
          mark={1 / 2.5}
          isGood={lift > 1.02}
        />
        <Meter
          name="Speed it can gain"
          value={`${oneText(speed / 1000)} km/s`}
          share={speed / 15_000}
          mark={NEEDED / 15_000}
          isGood={speed > NEEDED}
        />
        <div
          className={styles.verdict}
          data-good={verdict === "orbit" ? "" : undefined}
          role="status"
        >
          <h2>{words.title}</h2>
          <p>{words.text}</p>
        </div>
        <button type="button" className={shared.go} onClick={game.launch}>
          Go to launch <Arrow />
        </button>
      </div>

      <div className={styles.dock} ref={dock}>
        <div className={styles.tabs} role="tablist" aria-label="Parts of your rocket">
          {tabs.map(({ id, name, text }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls="tab-panel"
              tabIndex={tab === id ? 0 : -1}
              onClick={() => open(id)}
              onKeyDown={onKey}
            >
              {name}
              <span>{text}</span>
            </button>
          ))}
        </div>
        <div
          key={tab}
          id="tab-panel"
          className={styles.panel}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
        >
          {panels[tab]()}
        </div>
      </div>

      <div className={styles.labels}>
        {tabs.map(({ id, name, text }) =>
          id === "copies" || id === "look" || (id === "outside" && !boosters) ? null : (
            <div key={id} ref={game.follow(id)}>
              <button
                type="button"
                aria-pressed={tab === id}
                aria-label={`${name}: ${text}`}
                onClick={() => open(id)}
              >
                {name}
              </button>
            </div>
          ),
        )}
      </div>
    </>
  );
}

/** What to try next, and what you did before. */
function Challenges() {
  const log = useLog();
  const [isOpen, setOpen] = useState(false);
  const next = missions.find(({ id }) => !log.done.includes(id));
  const last = missions.findLast(({ id }) => log.done.includes(id));
  return (
    <section
      className={styles.challenges}
      aria-labelledby="challenges"
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <h2 id="challenges">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="challenge-list"
          onClick={() => setOpen(!isOpen)}
        >
          <span>
            Challenges
            <span className={ui.hidden}>,</span>
            <small>
              {log.done.length} of {missions.length} done
            </small>
          </span>
          <span className={styles.steps} aria-hidden="true">
            {missions.map(({ id }) => (
              <i key={id} data-done={log.done.includes(id) ? "" : undefined} />
            ))}
          </span>
          <span className={styles.goal}>{(next ?? last)?.name}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 6L8 11L13 6" />
          </svg>
        </button>
      </h2>
      <div id="challenge-list" hidden={!isOpen}>
        <ol>
          {missions.map(({ id, name, goal, hint }) => {
            const isDone = log.done.includes(id);
            return (
              <li key={id} data-done={isDone ? "" : undefined}>
                <Tick />
                <div>
                  <h3>
                    {name}
                    {isDone && <span className={ui.hidden}>, done</span>}
                  </h3>
                  <p>{goal}</p>
                  {!isDone && <p>{hint}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        {log.flights > 0 && (
          <dl className={styles.records}>
            <div>
              <dt>Flights</dt>
              <dd>{log.flights}</dd>
            </div>
            <div>
              <dt>In orbit</dt>
              <dd>{log.orbits}</dd>
            </div>
            <div>
              <dt>Highest</dt>
              <dd>{heightText(log.highest).join(" ")}</dd>
            </div>
            {log.lightest && (
              <div>
                <dt>Lightest to orbit</dt>
                <dd>{tonsText(log.lightest)} tons</dd>
              </div>
            )}
          </dl>
        )}
        <p>
          Kept in this browser only.{" "}
          {log.flights > 0 && (
            <button type="button" className={styles.link} onClick={clearLog}>
              Clear my results
            </button>
          )}
        </p>
      </div>
    </section>
  );
}

function Meter({
  name,
  value,
  share,
  mark,
  isGood,
}: {
  name: ReactNode;
  value: string;
  share: number;
  /** Where it is enough. */
  mark: number;
  isGood: boolean;
}) {
  return (
    <div className={styles.meter} data-good={isGood ? "" : undefined}>
      <p>
        <span>{name}</span> <strong>{value}</strong>
      </p>
      <div aria-hidden="true">
        <i style={{ width: `${Math.min(100, share * 100)}%` }} />
        <b style={{ left: `${mark * 100}%` }} />
      </div>
    </div>
  );
}
