import type { Metadata } from "next";
import { Info } from "@/components/info";
import { Simulator } from "@/components/simulator/simulator";
import { RocketDrawing, RocketLight } from "@/components/rockets/rocket-drawing";
import type { Real } from "@/components/simulator/builder";
import { Term } from "@/components/term";
import { getEntry, timeline } from "@/lib/content/entries";
import { copies, type RealId } from "@/lib/simulator/parts";

export const metadata: Metadata = {
  title: "Rocket simulator",
  description:
    "Build your own rocket from stages, tanks and boosters, and fly it to orbit yourself.",
};

const guide = "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics";

/** Name and height come from our own sourced pages about these rockets. */
const real: Real[] = (Object.keys(copies) as RealId[]).map((id) => {
  const { height, note } = timeline.find((rocket) => rocket.id === id)!;
  return {
    id,
    height,
    note,
    name: getEntry(id)!.name,
    drawing: <RocketDrawing id={id} height={height} />,
  };
});

export default function SimulatorPage() {
  return (
    <Simulator real={real}>
      <div>
        <RocketLight />
        Choose the parts, then fly it to <Term id="orbit">orbit</Term>.
        <Info id="about-simulator" label="About this simulator, and sources">
          <p>
            <strong>This is a game.</strong> We made up the parts. Their figures are close
            to those of real rockets, but they are not real rockets. That also goes for
            the copies of real rockets. Their heights come from our rocket pages, which
            name the sources.
          </p>
          <p>
            The flight itself follows real physics: gravity, air that gets thinner, and
            fuel that makes the rocket lighter as it burns. We left out weather, heat and
            broken parts.
          </p>
          <p>
            <strong>To the Moon:</strong> a rocket with the Moon ship can go on from
            orbit. We skip the three days of travel. The hills, craters and boulders there
            are drawn by us and are not a map of a real place. You land in the lunar
            module. The command module stays in orbit, as it did for{" "}
            <a href="/archive#apollo-11">Apollo 11</a>.
          </p>
          <p>
            <strong>Keys:</strong> left and right to steer, up and down for the engine
            power, space for the big button, P to pause, plus and minus to zoom. The
            scroll wheel zooms too. Above the Moon, left and right fly back and forward,
            and up and down sink slower and faster.
          </p>
          <p>
            Source: <a href={`${guide}/ideal-rocket-equation/`}>Ideal rocket equation</a>,
            NASA
          </p>
          <p>
            Source: <a href={`${guide}/flight-to-orbit/`}>Flight to orbit</a>, NASA
          </p>
          <p>
            Source:{" "}
            <a href={`${guide}/earth-atmosphere-equation-metric/`}>Earth atmosphere</a>,
            NASA
          </p>
          <p>
            Source:{" "}
            <a href="https://www.nasa.gov/history/apollo-11-mission-overview/">
              Apollo 11 mission overview
            </a>
            , NASA
          </p>
          <p>
            Earth map:{" "}
            <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>,
            CC BY 4.0, sharpened by us. The ground near the pad and the clouds are drawn
            by us.
          </p>
        </Info>
      </div>
      <noscript>
        <p>The simulator needs JavaScript.</p>
      </noscript>
    </Simulator>
  );
}
