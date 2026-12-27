# Art direction

**Status: direction B, Altitude, was chosen by the user on 2026-12-25.** Direction A is kept for reference. References to sites point to `docs/inspiration.md`.

## Direction A: Flight Plan

The site as a beautifully printed technical document. Rockets are line drawings with dimension lines, and launches read like a schedule.

- **Colour logic: one ink.** Navy ink on cool white film. Colour never decorates; it only marks status. Orange-red means "act" or "counting down", green means "live".
- **Type:** Newsreader (an editorial serif) for headlines, IBM Plex Sans for explanations, IBM Plex Mono for figures.
- **Motion: drawing and measuring.** Lines draw themselves, dimension lines extend to their number, then everything is still.
- **Why:** builds on Stripe's strict neutrals, where colour is an event, and on the web-labs.rs ruler and self-explaining line drawing.
- **Strength:** the calmest to read, the best fit for true-scale drawings and long text, the lightest to load.
- **Risk:** can feel like a manual. The satellite globe and the telescope gallery want darkness, so they would look like guests.

| Token    | Value     | Contrast on film |
| -------- | --------- | ---------------- |
| `film`   | `#F6F8F7` | background       |
| `ink`    | `#1A2456` | 13.8             |
| `soft`   | `#4B5478` | 6.9              |
| `action` | `#B4340F` | 5.7              |
| `live`   | `#17654A` | 6.6              |

## Direction B: Altitude (recommended)

The site as a climb. The background tells you how high you are: pale at the launch pad, blue in the air, near-black in orbit. Apogee means the highest point of an orbit, so the name and the design say the same thing.

- **Colour logic: colour is height.** Six flat background colours, each standing for a zone above Earth. A page sits in the zone its subject lives in, and a rocket story climbs through them. They are flat steps with a labelled edge, never a gradient.
- **Type:** Archivo, whose width can stretch from narrow to wide, for headlines and figures; Literata, designed for long reading, for explanations.
- **Motion: ascent.** Scrolling moves you up. An altitude ruler at the side shows where you are.
- **Why:** Stripe's six time-of-day skies show that a changing background can carry meaning. Vesper's single continuous scene and Premotio's tick ruler show how to tell a long story without losing the reader. The web-labs.rs headline shows type itself changing along the way.
- **Strength:** only a space site could look like this. Light launch pages and dark satellite pages belong to one system.
- **Risk:** more design work, because every component must work on light and dark zones. Readers could get lost, so the zone is always named in text and never shown by colour alone.

### Zones

| Zone           | Background | Mode  | Used for                                 |
| -------------- | ---------- | ----- | ---------------------------------------- |
| `pad`          | `#E4EBED`  | light | Launch list, rocket timeline, glossary   |
| `sky`          | `#B5D3E1`  | light | First part of a launch story             |
| `stratosphere` | `#1F5078`  | dark  | Middle of a launch story                 |
| `edge`         | `#12304F`  | dark  | Reaching space                           |
| `orbit`        | `#091624`  | dark  | Satellite map, ISS panel                 |
| `deep`         | `#04080D`  | dark  | Roman Space Telescope, the journey to L2 |

Heights, set in Phase 4 and stored with their sources in `content/zones.json`: `sky` from the ground, `stratosphere` from 12 km, `edge` from 50 km, `orbit` from 100 km (NASA's atmosphere page) and `deep` from 35,786 km, the height of geostationary orbit (ESA). The glossary page shows them. `orbit` starts at the Kármán line, a convention: space has no sharp edge.

**Exception: rocket stories.** At the user's request (2026-12-26) the pages below `/rockets/` use dark skies with gradients that flow from zone to zone, and more movement. The colours are in `src/components/story/sky.ts`; see decision 26. The homepage (decision 31) and `/telescopes`, `/glossary` and `/launches` (decision 32) are exceptions too: they stay in `deep`, with a drawing behind the text. Everywhere else the zones stay flat. `/rockets` and `/roman` also follow these dark skies, with 3D models (decision 33).

### Colour tokens

Contrast is the lowest result across the zones of that mode. WCAG AA asks for 4.5 for normal text and 3 for control outlines.

| Token   | Role                                   | Light zones      | Dark zones      |
| ------- | -------------------------------------- | ---------------- | --------------- |
| `ink`   | Main text                              | `#0C1C27` (11.0) | `#F1F6F7` (7.8) |
| `soft`  | Secondary text                         | `#334854` (6.1)  | `#C3D3DC` (5.5) |
| `flare` | Countdown, main action, current choice | `#9E2A08` (4.8)  | `#FFB08F` (4.8) |
| `live`  | Data is live                           | `#0A5540` (5.6)  | `#8FE8C4` (5.8) |
| `line`  | Control outlines, ruler ticks          | `#4A6270` (4.1)  | `#8FA9B8` (3.4) |

- Links are underlined, never marked by colour alone.
- Focus is a 3 px `ink` outline with a 3 px gap, so it shows in every zone.
- Sample data has a striped edge and the words "Sample data". Live data has the `live` colour and the word "Live".

### Type scale

| Role          | Face and setting                                    | Size                             | Line height |
| ------------- | --------------------------------------------------- | -------------------------------- | ----------- |
| `figure`      | Archivo 600, narrow (width 75), equal-width numbers | `clamp(3.5rem, 11vw, 11rem)`     | 0.9         |
| `display`     | Archivo 600, wide (width 112)                       | `clamp(2.25rem, 5.5vw, 5.5rem)`  | 1.0         |
| `title`       | Archivo 600, width 100                              | `clamp(1.5rem, 2.4vw, 2.25rem)`  | 1.15        |
| `explanation` | Literata 400                                        | `clamp(1.125rem, 1.3vw, 1.3rem)` | 1.6         |
| `interface`   | Archivo 500                                         | `1rem`                           | 1.4         |
| `caption`     | Archivo 500                                         | `0.875rem`, the smallest allowed | 1.4         |

Text lines stay under 65 characters. Both faces are open source and available through `next/font`, which serves them from our own site. Archivo has true equal-width numbers (measured on 2026-12-26), so the countdown needs no fixed slots.

### Layout

- 12 columns at 1024 px and above, 6 from 600 px, 4 below. Side margin `clamp(1.25rem, 4vw, 4rem)`.
- Content sits left of centre and the altitude ruler holds the right edge. On phones the ruler becomes the header's progress line.
- Sections are divided by rules and space, not cards. Corners are square; only the collapsed header, and on the homepage the buttons, the notes and the countdown frame, are round.

### Motion rules

| Token    | Value                             | Used for                            |
| -------- | --------------------------------- | ----------------------------------- |
| `quick`  | 160 ms                            | Hover, focus, pressed states        |
| `move`   | 380 ms                            | Header collapse, explainer panel    |
| `reveal` | 700 ms                            | Drawings and figures arriving, once |
| `ease`   | `cubic-bezier(0.2, 0.85, 0.2, 1)` | Everything timed                    |
| `scrub`  | Linear, tied to scroll            | Ascent scenes only                  |

1. Motion must reveal information: a height, an order, a position or a change of state.
2. Native scrolling only. No script takes over the scroll wheel.
3. A pinned scene lasts at most 4 screens and has a visible "skip" link.
4. The finished state is the default in HTML and CSS. Motion is added on top, so nothing is hidden if a script fails.
5. With `prefers-reduced-motion`, scenes become normal stacked sections in their final state, zones change without fading, and the countdown still updates.
6. Ongoing motion that lasts over 5 seconds, such as the turning globe, can be paused.

## Recommendation

**Direction B.** It gives the site an idea that belongs to its subject, it solves the split between light reading pages and dark map pages, and its colours teach something. We should borrow one thing from A whichever is chosen: rockets drawn as measured line drawings.
