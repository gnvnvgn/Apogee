import { getExactness } from "@/lib/countdown";
import type { Launch } from "@/lib/data/launches";
import { describeDate, known } from "@/lib/launch-text";
import { LaunchTime } from "./countdown";
import styles from "./launch-details.module.css";
import { LiveTerm } from "./live-term";

interface LaunchDateProps {
  launch: Launch;
  style?: "long" | "short";
}

/** The planned date, no more exact than we know it. */
export function LaunchDate({ launch, style }: LaunchDateProps) {
  const exact = getExactness(launch);
  if (!exact) return <>{describeDate(launch.time, launch.precision?.name)}</>;
  return (
    <>
      {exact === "hour" && "Around "}
      <LaunchTime time={launch.time} style={style} />
    </>
  );
}

/** The facts about one launch. Names open their explanation. */
export function LaunchDetails({ launch }: { launch: Launch }) {
  const { rocket, provider, mission, pad, status } = launch;
  const cargo = mission && known(mission.name);
  return (
    <dl className={styles.details}>
      <div>
        <dt>Rocket</dt>
        <dd>
          <LiveTerm kind="rocket" {...rocket} />
        </dd>
      </div>
      <div>
        <dt>Launched by</dt>
        <dd>
          <LiveTerm kind="provider" id={provider.id} name={provider.name} />
        </dd>
      </div>
      <div>
        <dt>Mission</dt>
        <dd>
          {cargo ?? "Name not known"}
          {mission && known(mission.type) && (
            <>
              {" "}
              (<LiveTerm kind="mission" name={mission.type} />)
            </>
          )}
        </dd>
      </div>
      <div>
        <dt>From</dt>
        <dd>{[known(pad.name), pad.location].filter(Boolean).join(", ")}</dd>
      </div>
      <div>
        <dt>Planned lift-off</dt>
        <dd>
          <LaunchDate launch={launch} />
        </dd>
      </div>
      <div>
        <dt>Status</dt>
        <dd>
          <LiveTerm kind="status" name={status.name} />
        </dd>
      </div>
    </dl>
  );
}
