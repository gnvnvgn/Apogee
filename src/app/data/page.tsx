import { DataUpdated } from "@/components/data-updated";
import { LiveTerm } from "@/components/live-term";
import { Term } from "@/components/term";
import { getCategoryEntry, type LiveName } from "@/lib/content/entries";
import { type CategoryId, categories } from "@/lib/data/categories";
import { getIssNow } from "@/lib/data/iss";
import { getPastLaunches, getUpcomingLaunches } from "@/lib/data/launches";
import { getLaunchNews } from "@/lib/data/news";
import { getSatellites } from "@/lib/data/satellites";
import type { Result } from "@/lib/data/source";
import type { Metadata } from "next";
import { connection } from "next/server";
import { type ReactNode, Suspense } from "react";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Where our data comes from" };

interface RowProps<T> {
  title: string;
  /** The entry that explains the title. */
  explain?: string;
  source: { name: string; url: string };
  get: () => Promise<Result<T>>;
  summary: (data: T) => ReactNode;
}

async function Row<T>({ title, explain, source, get, summary }: RowProps<T>) {
  await connection();
  const result = await get();
  return (
    <>
      <h2>{explain ? <Term id={explain}>{title}</Term> : title}</h2>
      {result.status !== "unavailable" && <p>{summary(result.data)}</p>}
      <DataUpdated result={result} />
      <p>
        Source: <a href={source.url}>{source.name}</a>
      </p>
    </>
  );
}

function Section<T>(props: RowProps<T>) {
  return (
    <section>
      <Suspense fallback={<p>Loading {props.title.toLowerCase()}…</p>}>
        <Row {...props} />
      </Suspense>
    </section>
  );
}

/** Every distinct name in the launch list, each opening its explanation. */
async function LaunchNames() {
  await connection();
  const results = await Promise.all([getUpcomingLaunches(), getPastLaunches()]);
  const names = new Map<string, LiveName>();
  for (const result of results) {
    if (result.status === "unavailable") continue;
    for (const { rocket, provider, mission, status } of result.data) {
      const found: LiveName[] = [
        { kind: "rocket", ...rocket },
        { kind: "provider", id: provider.id, name: provider.name },
        { kind: "status", name: status.name },
      ];
      if (mission) found.push({ kind: "mission", name: mission.type });
      if (mission?.orbit) found.push({ kind: "orbit", name: mission.orbit });
      for (const name of found) names.set(`${name.kind}:${name.name}`, name);
    }
  }
  return (
    <>
      <h2>Names in our launch list</h2>
      {[...Map.groupBy(names.values(), ({ kind }) => kind)].map(([kind, list]) => (
        <div key={kind}>
          <h3>{groupTitles[kind]}</h3>
          <ul className={styles.names}>
            {list
              .sort((a, b) => a.name.localeCompare(b.name, "en"))
              .map((name) => (
                <li key={name.name}>
                  <LiveTerm {...name} />
                </li>
              ))}
          </ul>
        </div>
      ))}
      {results.map((result, index) => (
        <DataUpdated key={index} result={result} />
      ))}
    </>
  );
}

const groupTitles: Record<LiveName["kind"], string> = {
  rocket: "Rockets",
  provider: "Launch providers",
  mission: "Types of mission",
  orbit: "Orbits",
  status: "Launch status",
};

const launchLibrary = { name: "Launch Library 2", url: "https://thespacedevs.com/llapi" };
const celestrak = { name: "CelesTrak", url: "https://celestrak.org/NORAD/elements/" };

export default function DataPage() {
  return (
    <main className={styles.main}>
      <h1>Where our data comes from</h1>
      <p>
        This page shows each live source and when we last heard from it. Select any
        underlined name to read what it means.
      </p>
      <Section
        title="Upcoming launches"
        source={launchLibrary}
        get={getUpcomingLaunches}
        summary={(list) =>
          `${list.length} launches loaded. First in the list: ${list[0].name}.`
        }
      />
      <Section
        title="Past launches"
        source={launchLibrary}
        get={getPastLaunches}
        summary={(list) =>
          `${list.length} launches loaded. Most recent: ${list[0].name}.`
        }
      />
      <section>
        <Suspense fallback={<p>Loading names…</p>}>
          <LaunchNames />
        </Suspense>
      </section>
      <Section
        title="Launch news"
        source={{
          name: "Spaceflight News API",
          url: "https://www.spaceflightnewsapi.net/",
        }}
        get={getLaunchNews}
        summary={(list) => `${list.length} articles loaded.`}
      />
      <Section
        title="International Space Station"
        explain="iss"
        source={celestrak}
        get={getIssNow}
        summary={(iss) =>
          `About ${Math.round(iss.altitudeKm)} km up, moving at ${iss.speedKmS.toFixed(1)} km every second.`
        }
      />
      {(Object.keys(categories) as CategoryId[]).map((id) => (
        <Section
          key={id}
          title={`Satellites: ${categories[id].label}`}
          explain={getCategoryEntry(id)?.id}
          source={celestrak}
          get={() => getSatellites(id)}
          summary={(list) => `${list.length.toLocaleString("en-GB")} objects tracked.`}
        />
      ))}
    </main>
  );
}
