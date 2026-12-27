/** Gravity of Earth and days in its year, from the same fact sheet as the other planets. */
const EARTH = { gravity: 9.8, year: 365.2 };

/** What scales from Earth would show there, in kg. */
export const weightOn = (kg: number, gravity: number) => (kg * gravity) / EARTH.gravity;

/** An age in years of that planet. `year` is in Earth days. */
export const ageOn = (years: number, year: number) => (years * EARTH.year) / year;

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

/** A length of time in the largest unit that reads easily. */
export function timeText(hours: number) {
  if (hours <= 72) return `${short.format(hours)} hours`;
  const days = hours / 24;
  if (days < 1000) return `${whole.format(days)} days`;
  const years = days / EARTH.year;
  return `${(years < 100 ? short : whole).format(years)} years`;
}

export const kmText = (km: number) => `${whole.format(km)} km`;
export const farText = (millions: number) =>
  millions < 1000
    ? `${short.format(millions)} million km`
    : `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(millions / 1000)} billion km`;
export const degreesText = (degrees: number) => `${String(degrees).replace("-", "−")} °C`;
