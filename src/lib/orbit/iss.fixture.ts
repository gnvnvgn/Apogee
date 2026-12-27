import type { OrbitRecord } from "./position";

/** Real CelesTrak record for the ISS, downloaded on 2026-12-25. For tests only. */
export const issOrbit: OrbitRecord = {
  OBJECT_NAME: "ISS (ZARYA)",
  OBJECT_ID: "1998-067A",
  EPOCH: "2026-12-25T04:28:58.967040",
  MEAN_MOTION: 15.499865,
  ECCENTRICITY: 0.0006737,
  INCLINATION: 51.6324,
  RA_OF_ASC_NODE: 74.7365,
  ARG_OF_PERICENTER: 165.0456,
  MEAN_ANOMALY: 195.0733,
  NORAD_CAT_ID: 25544,
  ELEMENT_SET_NO: 999,
  BSTAR: 0.00011495376,
  MEAN_MOTION_DOT: 6.108e-5,
  MEAN_MOTION_DDOT: 0,
};
