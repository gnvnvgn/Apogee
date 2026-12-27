import { CLEAR, isLocked, type MoonState, nextMoon } from "@/lib/simulator/moon";

/** One line of help at a time on the way down to the Moon. */
export function coachMoon(
  state: MoonState,
  isAuto: boolean,
): { text: string; isUrgent?: boolean } {
  const isUrgent = true;
  switch (nextMoon(state)) {
    case "undock":
      return { text: "You circle the Moon. Let go of the command module." };
    case "descent":
      return { text: "Move clear first. Then brake a little to come down." };
    case "brake":
      return { text: "Only 15 km high now. Start the engine to brake.", isUrgent };
    case "gate":
      return state.part === "braking"
        ? { text: "You fly feet first, face down. The engine brakes ahead of you." }
        : { text: "Tip the lander upright, to see where you are going.", isUrgent };
  }
  if (state.part === "approach") {
    return { text: "There is the ground. You take over at about 130 m." };
  }
  const isLow = state.height < 30;
  if (state.fuel < 250) return { text: "Almost no fuel left. Land now!", isUrgent };
  if (isLow && state.climb < -2.6) {
    return { text: "Too fast! Hold Slower.", isUrgent };
  }
  if (isLocked(state)) {
    return { text: "Clear ground below. Let it sink softly." };
  }
  if (isAuto) return { text: "Boulders below. The computer looks for a clear spot." };
  return state.distance < 0
    ? { text: "Boulders below! Hold Forward to the clear ground.", isUrgent }
    : { text: "Too far. Hold Back to the clear ground.", isUrgent };
}

/** What you see during the first steps, line by line. */
export const walkLines: readonly (readonly [at: number, text: string])[] = [
  [0, "The hatch is open. Go down the ladder backwards."],
  [10.6, "A small jump. You weigh six times less here than at home."],
  [15, "Fine grey dust sticks to your boots."],
  [20.4, "There is no wind and no sound. Above the hills hangs Earth."],
];

export function moonEndWords(state: MoonState): { title: string; text: string } {
  const speed = ((state.impact ?? 0) * 3.6).toFixed(0);
  const off = Math.abs(Math.round(state.distance));
  switch (state.ending) {
    case "landed":
      return {
        title: "You walked on the Moon",
        text: "You flew there, landed and stepped outside. The other ship waits in orbit to take you home.",
      };
    case "rocks":
      return {
        title: "Between the boulders",
        text: `One leg stands on a boulder, ${off} m from the clear ground. That is ${CLEAR} m wide on each side. Hold Forward until it locks on.`,
      };
    default:
      return {
        title: "A hard landing",
        text:
          state.fuel <= 0
            ? `The tank ran dry and the lander fell. It hit the ground at ${speed} km/h.`
            : `It hit the ground at ${speed} km/h, too much for the legs. Hold Slower when you come close.`,
      };
  }
}
