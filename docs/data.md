# Data

All requests to providers are made by our server. Limits below were read from the providers' pages, or measured, on 2026-12-25.

| Data                                | Provider                                                                                                        | Their rule                                                                                                                               | We refresh                                                       | Code            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------- |
| Upcoming and past launches, 50 each | [Launch Library 2](https://thespacedevs.com/llapi)                                                              | 15 requests an hour without a key (also confirmed by its `api-throttle` address)                                                         | Every 60 min, 2 requests                                         | `launches.ts`   |
| Launch news, 100 articles           | [Spaceflight News API](https://www.spaceflightnewsapi.net/)                                                     | No limit stated on the pages we could read                                                                                               | Every 30 min                                                     | `news.ts`       |
| Satellite orbits, 8 groups          | [CelesTrak](https://celestrak.org/usage-policy.php)                                                             | Checks for new data every 2 hours; one download per update; prefers CSV and compressed requests; stop on any error                       | Every 2 h 10 min                                                 | `satellites.ts` |
| ISS position                        | Computed from the CelesTrak data                                                                                | None                                                                                                                                     | Every request                                                    | `iss.ts`        |
| Places by name                      | [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api), from [GeoNames](https://www.geonames.org) | Free without a key for non-commercial sites without ads: 600 requests a minute, 5,000 an hour, 10,000 a day; CC BY 4.0 (read 2026-12-27) | Only when somebody searches; at most 60 a minute and 5,000 a day | `places.ts`     |

Launches are asked with `mode=detailed`, so the page of a launch (`/launches/[id]`) also has the first stage, the landing, the maker and the counts of the pad. That page reads the same cached lists and never makes a request of its own. A launch that is no longer in the lists gets a page that says so. When the shape of the saved data changes, raise the version in the cache key (now `v2`).

Refreshes happen when someone visits, never on a timer. A quiet site makes no requests.

## How the cache works

`createSource` in `src/lib/data/source.ts` wraps every download.

1. While data is within its refresh time, it is served from memory.
2. After that, one request goes out, however many visitors are waiting.
3. Each result is checked against a schema. Up to 5% bad rows are dropped; more than that rejects the whole download.
4. The result and the next allowed request time are saved in `.data-cache/` (`DATA_CACHE_DIR`), so a restart does not cause a download.

When a download fails, we keep the last good copy and wait 15 minutes, then 30, 60 and so on up to 6 hours. A `Retry-After` header is respected if it asks for longer. HTTP 403 and 404 wait at least the full refresh time, because CelesTrak blocks addresses that repeat them. CelesTrak's "has not updated" answer counts as success if we already have a copy.

## What visitors see

| Status        | Meaning                                                   | Message                                                 |
| ------------- | --------------------------------------------------------- | ------------------------------------------------------- |
| `fresh`       | The last refresh worked                                   | "Data last updated" with the date                       |
| `stale`       | The last refresh failed, or part of a category is missing | The date, plus a note that some data may be out of date |
| `unavailable` | We have never had a copy                                  | "This data is not available right now"                  |

Every live screen must include the `DataUpdated` component. `/data` lists all sources with their status.

## Addresses for the browser

- `/api/satellites/[category]`: `stations`, `bright` (CelesTrak's "100 (or so) Brightest"), `starlink`, `gps`, `weather` or `debris`. The debris category covers three major break-ups, not all debris, and must be labelled that way.
- `POST /api/places`: up to six places with a name. The name comes in the body, so it does not end up in the logs of web servers. We keep answers for a day, in memory only, because they say where visitors are. Open-Meteo sees the name and our server, not the visitor, and keeps its own logs for 90 days. A location from the device or the globe never leaves the browser.
- `/api/iss`: position, height and speed now.

- `/api/sky`: all of `stations`, `starlink`, `gps` and `weather` in one small binary file for the homepage: place and direction at one moment. The browser moves the dots along circles from there, which is good enough for a picture. A test keeps the ISS within 150 km after half an hour.

All return HTTP 503 when data is unavailable. `/satellites` uses only the first one and calculates the ISS itself, so an open page sends no further requests.

## Accuracy checks

The tests in `src/lib/orbit/orbit.test.ts` compare the ISS with [NASA's published trajectory](https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt) and check that its average height is between 400 and 430 km. At single moments it can be somewhat higher, about 438 km, because Earth is not a perfect ball.

Open Notify failed this check. At 21:09 UTC on 2026-12-25 it reported 9.5° N, 24.3° E. Our calculation and a second tracker, wheretheiss.at, both gave 50.8° S, 55.2° W.

## Films in the archive

The archive uses no YouTube API and no key. `content/archive.json` holds the id of each film. Next.js fetches the stills from `i.ytimg.com` (`images` in `next.config.ts`), makes them smaller and caches them, so the browser of a visitor does not contact YouTube until someone presses play. A film can disappear: `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=ID` answers with an error when it is gone or may not be shown on other sites. Check the list now and then and change `checkedOn`.

## To remember

- Many Launch Library images have the licence "Unknown". Show an image only when its licence allows it.
- `time` on a launch is only as exact as its `precision`. Do not show a seconds countdown for a launch that is only known to the day or month.
- Launch Library and Spaceflight News did not state attribution terms on the pages we could read. We credit and link them anyway.
- The planet maps in `public/planets/` are by Solar System Scope, licence CC BY 4.0. Keep the credit on every page that shows them, and say what we changed.
