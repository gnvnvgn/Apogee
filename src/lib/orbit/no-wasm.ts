/**
 * Stands in for the WebAssembly builds inside satellite.js, see `next.config.ts`. We only
 * use its plain JavaScript functions.
 */
export default function unavailable(): never {
  throw new Error("The WebAssembly build of satellite.js is not included");
}
