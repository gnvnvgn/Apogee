/** Satellite map categories and the CelesTrak groups behind them. Safe for the browser. */
export const categories = {
  stations: { label: "Space stations", groups: ["stations"] },
  bright: { label: "Brightest", groups: ["visual"] },
  starlink: { label: "Starlink", groups: ["starlink"] },
  gps: { label: "GPS", groups: ["gps-ops"] },
  weather: { label: "Weather", groups: ["weather"] },
  debris: {
    label: "Debris",
    groups: ["cosmos-2251-debris", "iridium-33-debris", "fengyun-1c-debris"],
  },
} as const satisfies Record<string, { label: string; groups: readonly string[] }>;

export type CategoryId = keyof typeof categories;

export function isCategoryId(value: string): value is CategoryId {
  return Object.hasOwn(categories, value);
}
