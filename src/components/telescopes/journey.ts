import { noEarth, type Key, type Page, type Pose } from "./pose";

const TURN = Math.PI * 2;

/** The line from Earth to L2: the telescope flies along it while the kilometres count. */
export function makeTrip(
  { width, height, wide, find, topOf, first }: Page,
  { yaw, turns, size }: { yaw: number; turns: number; size: number },
) {
  const trip = find("trip");
  const at = topOf(trip);
  const long = trip.offsetHeight - height;
  // The line scrolls with its scene, which stands still from `at` on.
  const box = trip.querySelector("[data-line]")!.getBoundingClientRect();
  const y = (box.top - trip.firstElementChild!.getBoundingClientRect().top) / height;
  const small: Pose = {
    ...first,
    ...noEarth,
    x: box.left / width,
    y,
    size: (wide ? 0.24 : 0.13) * size,
    yaw: yaw + turns * TURN,
    tilt: 0.12,
    lean: -Math.PI / 2,
    ex: box.left / width,
    ey: y,
    er: 0.022,
  };
  const trek = { from: at, to: at + long * 0.85 };
  const arrived: Pose = { ...small, x: box.right / width, yaw: small.yaw + 2.1 };
  const gone: Pose = {
    ...arrived,
    x: 1.15,
    y: y - 0.3,
    size: 0.05,
    yaw: small.yaw + 3.5,
    ey: -0.3,
  };
  const keys: Key[] = [
    { at, pose: small, even: true },
    { at: trek.to, pose: arrived },
    { at: at + long, pose: { ...arrived, yaw: arrived.yaw + 0.2 } },
  ];
  return { trek, keys, gone };
}

/** At the top it stands still on wide screens. On narrow ones it scrolls with the page. */
export function makeStart({ height, wide, first }: Page): Key[] {
  const at = height * 0.45;
  return [
    { at: 0, pose: first },
    ...(wide ? [] : [{ at, pose: { ...first, y: first.y - 0.45 } }]),
  ];
}

/** It comes back for the last screen of the page, with a small Earth. */
export function makeEnd(
  { height, wide, find, topOf, end, first }: Page,
  last: Partial<Pose>,
) {
  const pose = {
    ...first,
    x: wide ? 0.835 : 0.6,
    y: wide ? 0.52 : 0.21,
    size: first.size * (wide ? 1 : 0.7),
    ex: wide ? 0.6 : 0.9,
    ey: wide ? 0.2 : 0.12,
    er: 0.02,
    ...last,
  } as Pose;
  const at = Math.min(topOf(find("end")), end);
  return [
    {
      at: at - height * 0.95,
      pose: { ...pose, x: 1.3, yaw: pose.yaw - 4, size: pose.size * 0.88, ex: 1.3 },
    },
    { at, pose },
    // On narrow screens it leaves together with the words below it.
    ...(wide || end - at < 1
      ? []
      : [{ at: end, pose: { ...pose, y: pose.y - (end - at) / height } }]),
  ];
}
