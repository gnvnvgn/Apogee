# Content

One JSON file per explanation, in a folder per kind: `rockets/`, `providers/`, `satellites/`, `missions/`, `planets/`, `instruments/` and `terms/`. `src/lib/content/schema.ts` defines the format, and `npm test` checks every file. `zones.json` holds the heights behind the background colours. `timeline.json` holds the rockets of the timeline, by first flight, with a source for each height and date. The drawings are in `src/lib/rocket-drawings.ts`. `saturn-v-story.json`, `space-shuttle-story.json`, `falcon-9-story.json` and `electron-story.json` hold the flights on `/rockets/saturn-v`, `/rockets/space-shuttle`, `/rockets/falcon-9` and `/rockets/electron`: each step has a time, a zone, its sources and, where a trustworthy figure exists, a height. `status` is the word or two on the ruler. `light` says whether the rocket left by day or night, and `hot` marks a step that glows. `hubble-story.json`, `webb-story.json` and `roman-story.json` hold the texts and figures of `/telescopes/hubble`, `/telescopes/webb` and `/telescopes/roman`; a `part` there must exist in the drawing of that telescope in `src/components/telescopes/`. `telescopes.json` holds the comparison on `/telescopes`. `planet-stories.json` holds the texts and figures of `/planets` and its eight pages; `to` is where a layer ends as a share of the way to the surface, and `show` changes the view of a place, and `mark` is the name next to the ring when it differs from the title. On the rocket stories the sources are behind the small "i" button next to "About these figures". `facts` are the five figures to remember there, the most important first; they must come from the steps. `notes` say how the figures were made, and `next` what happened after the flight.

## Rules

- `summary`: one sentence in plain English.
- `explanation`: 80 to 150 words in total, split into paragraphs. Short sentences and an everyday comparison.
- Link to another entry with `[[orbit]]` or `[[orbit|orbits]]`.
- `sources`: at least one page from NASA, ESA, the operator or another primary source. Read the page before you add it.
- `facts`: each one names its source by its position in `sources`, counted from 1.
- `reviewed` becomes `true`, with a `reviewedOn` date, only after every statement has been compared with the sources. After changing a fact, set it back to `false` and remove the date until it has been checked again.

## Links with live data

- `launchLibraryIds`: the rockets or providers in Launch Library that this entry explains.
- `matches`: Launch Library labels, such as `orbit:Polar Orbit`.
- `satelliteCategory`: a category on the satellite map.

A live name without an entry still opens the panel. The panel then says we have not written about it yet.

## Comparisons

Comparisons are our own sums. Building heights use about 3.1 metres per storey, from NASA's Saturn V comparison (111 metres, 36 storeys). Cars weigh 1.5 tonnes unless the text says otherwise.

## Archive

`archive.json` lists the films on `/archive`, oldest first. Each moment has a date, kind, title, one line, a short story of at most 80 words with links like `[[orbit]]`, one film and at least one source. `major` gives a wider picture. `still` is `large` only when YouTube has `maxresdefault.jpg` for that film. `start` skips the wait in a long broadcast.
