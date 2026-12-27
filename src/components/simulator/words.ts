import {
  dueIn,
  type FlightState,
  isDue,
  isSpent,
  nextAction,
  type Reading,
  type Verdict,
} from "@/lib/simulator/flight";
import { DECK, type LandingState, LOCK, nextLanding } from "@/lib/simulator/landing";
import type { CargoId, Rocket } from "@/lib/simulator/parts";

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function heightText(metres: number) {
  const up = Math.max(0, metres);
  if (up < 1_000) return [whole.format(up), "m"] as const;
  return [(up < 100_000 ? short : whole).format(up / 1000), "km"] as const;
}

export const speedText = (speed: number) => whole.format(speed * 3.6);
export const tonsText = (kilos: number) => whole.format(kilos / 1000);
export const oneText = (value: number) => short.format(value);

export function clockText(time: number) {
  if (time < 0) return `T−${Math.ceil(-time)}`;
  const seconds = Math.floor(time);
  return `T+${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const verdicts: Record<Verdict, { title: string; text: string }> = {
  orbit: {
    title: "Can reach orbit",
    text: "Our computer flew this rocket and made it. Can you?",
  },
  heavy: {
    title: "Too heavy to lift off",
    text: "The engines push less than the rocket weighs. Add engines or boosters, or take a smaller tank.",
  },
  weak: {
    title: "Too weak without boosters",
    text: "Once the boosters are gone, the main stage cannot carry the rest. Add main engines.",
  },
  fuel: {
    title: "Too little fuel",
    text: "It will fly, but it runs out before it reaches orbit. Take larger tanks or lighter cargo.",
  },
  slow: {
    title: "Falls short of orbit",
    text: "It climbs too slowly and wastes its fuel. Add engines, or carry less.",
  },
};

/** One line of help at a time: what matters most right now. */
export function coach(
  rocket: Rocket,
  state: FlightState,
  now: Reading,
  advice: number,
  isAuto: boolean,
  cargo: CargoId,
): { text: string; isUrgent?: boolean } {
  if (!state.isLit) return { text: "Ready on the pad. Start the engines when you are." };
  if (state.time < 0)
    return { text: "Engines are starting. Clamps hold the rocket down." };
  if (!state.hasLeft) return { text: "Full power, but it is too heavy to rise." };
  if (now.load > 0.6) {
    return {
      text: "The wind bends the rocket! Steer back towards the orange mark.",
      isUrgent: true,
    };
  }
  const action = nextAction(rocket, state);
  const isLast = state.stage === rocket.stages.length - 1;
  if (isSpent(rocket, state))
    return { text: "No fuel left. It will fall back to Earth." };
  if (action && isDue(rocket, state)) {
    const isUrgent = true;
    switch (action) {
      case "boosters":
        return { text: "The boosters are empty. Let them go.", isUrgent };
      case "cut":
        if (isLast) return { text: "You are in orbit. Engines off!", isUrgent };
        return rocket.reserve
          ? { text: "Engines off now. The booster needs the rest to land.", isUrgent }
          : { text: "The tank is almost empty. Engines off!", isUrgent };
      case "separate":
        return { text: "Engines off. Now let go of the empty stage.", isUrgent };
      case "start":
        return { text: "You are falling freely. Start the next engine.", isUrgent };
      case "nose":
        return { text: "No more air here. The fairing is only weight now.", isUrgent };
      case "deploy":
        return cargo === "moonship"
          ? { text: "You are in orbit. One more burn, and off to the Moon!", isUrgent }
          : { text: "You made it. Let the cargo go.", isUrgent };
    }
  }
  if (state.wait > 0) return { text: "The next engine starts." };
  const soon = dueIn(rocket, state);
  if (action === "cut" && soon !== undefined && soon < 12) {
    return { text: "The tank is running low. Get ready for engine cut-off." };
  }
  const off = state.course - advice;
  if (!isAuto && Math.abs(off) > 9 && now.height > 700) {
    return {
      text:
        off > 0
          ? "You fly too flat. Point a bit more up."
          : "Lean over more, to the east. Orbit is about going sideways.",
    };
  }
  if (now.height < 700) return { text: "Go straight up first, away from the tower." };
  if (now.wind > 25_000) {
    return { text: "The air presses hardest here. Keep the nose into the wind." };
  }
  if (now.height < 60_000) return { text: "Lean over slowly. Follow the orange mark." };
  if (now.low > -2_000_000) return { text: "Almost fast enough. Keep going flat." };
  return { text: "Hardly any air left. Now build up speed sideways." };
}

/** Help on the way back down. */
export function coachBack(back: LandingState, off: number, isAuto: boolean) {
  const isUrgent = true;
  switch (nextLanding(back)) {
    case "flip":
      return { text: "The booster flies on by itself. Turn its engines forward." };
    case "fins":
      return { text: "Still rising, without any push. Unfold the fins." };
    case "entry":
      return back.height < 62_000
        ? { text: "The air comes closer fast. Brake now!", isUrgent }
        : { text: "A long fall. The first burn starts at about 60 km." };
    case "entry-off":
      return { text: "Three engines brake. Stop them at about 3,400 km/h." };
  }
  if (!isAuto && Math.abs(off) > DECK * 0.7) {
    if (Math.abs(off) < LOCK)
      return { text: "Locked on. The fins bring it above the ship." };
    return {
      text:
        off < 0
          ? "Short of the ship. Hold Further until it locks on."
          : "Past the ship. Hold Back until it locks on.",
      isUrgent: back.height < 15_000,
    };
  }
  if (nextLanding(back) === "landing") {
    return back.height < 4_000
      ? { text: "Get ready. One engine has to stop the fall.", isUrgent }
      : { text: "Right on course. The air does the braking." };
  }
  if (nextLanding(back) === "legs")
    return { text: "Slowing down. Legs out below 400 m." };
  return { text: "Keep it above the ship." };
}

/** What you see while the cargo unfolds, line by line. */
export const shows: Record<CargoId, { name: string; lines: [number, string][] }> = {
  cubes: {
    name: "Small satellites",
    lines: [
      [0, "Springs push them out of their boxes, one after the other."],
      [3.6, "Each one is about as large as a shoebox."],
      [7, "Tiny solar wings and an antenna fold out."],
    ],
  },
  satellite: {
    name: "Satellite",
    lines: [
      [0, "It drifts away from the last stage."],
      [2.4, "The solar wings unfold and turn sunlight into electricity."],
      [6, "The dishes swing out, to talk to Earth."],
      [9.4, "Everything works. Its job can begin."],
    ],
  },
  telescope: {
    name: "Space telescope",
    lines: [
      [0, "It drifts away from the last stage."],
      [2.6, "The solar wings unfold and turn sunlight into electricity."],
      [5.6, "Two antennas swing out, to send pictures home."],
      [7.6, "The lid opens. The mirror catches its first starlight."],
    ],
  },
  capsule: {
    name: "Crew capsule",
    lines: [
      [0, "The capsule floats free of the last stage."],
      [2.6, "Solar cells on its lower half give it electricity."],
      [5.4, "The nose opens. Under it is the ring to dock with a space station."],
      [9.4, "The crew is on its way."],
    ],
  },
  moonship: {
    name: "Moon ship",
    lines: [
      [0, "The crew ship moves away from the last stage."],
      [2.8, "Four panels open. The Moon lander stands inside."],
      [6.4, "Four dishes swing out, to talk to Earth from far away."],
      [9.6, "Next stop: the Moon."],
    ],
  },
};

export function landingWords(back: LandingState): { title: string; text: string } {
  const speed = Math.round((back.impact ?? 0) * 3.6);
  switch (back.ending) {
    case "landed":
      return {
        title: "The booster has landed",
        text: `It touched the deck at ${speed} km/h. After a check it can fly again, and that saves a whole new stage.`,
      };
    case "sea":
      return {
        title: "Next to the ship",
        text: `It came down ${Math.abs(Math.round(back.distance - back.ship))} m from the middle of the deck. Start steering as soon as the air gets thicker.`,
      };
    case "toppled":
      return {
        title: "It fell over",
        text: "A soft landing, but the legs were not out yet. Unfold them below 400 m.",
      };
    case "burnt":
      return {
        title: "Too fast into the air",
        text: "Without braking first, the air tore the booster apart. Start the entry burn at about 60 km.",
      };
    default:
      return {
        title: "A hard landing",
        text: `It hit the deck at ${speed.toLocaleString("en-GB")} km/h. Start the landing burn a little earlier.`,
      };
  }
}

export function endWords(state: FlightState): { title: string; text: string } {
  const [top, unit] = heightText(state.top);
  switch (state.ending) {
    case "orbit":
      return {
        title: "Mission accomplished",
        text: "Your cargo falls around Earth, so fast that it never hits the ground. That is an orbit.",
      };
    case "broken":
      return {
        title: "The rocket broke up",
        text: "It flew too far sideways through thick air. Lean over more slowly next time.",
      };
    case "cargo":
      return {
        title: "The cargo is lost",
        text: "The fairing came off where the air is still thick. Wait until about 100 km.",
      };
    case "crash":
      return {
        title: "Back on Earth",
        text:
          state.top < 1_000
            ? `It lost its push at ${top} ${unit} and fell back. Keep the engines on until the tank is almost empty.`
            : `It reached ${top} ${unit} and fell back. Going up is not enough: you also need speed sideways.`,
      };
    default:
      return state.hasLeft
        ? {
            title: "Out of fuel",
            text: `It reaches ${top} ${unit} and then falls back. It was not fast enough for orbit.`,
          }
        : {
            title: "It never left the pad",
            text: "The rocket weighs more than its engines can lift. Add engines or carry less.",
          };
  }
}
