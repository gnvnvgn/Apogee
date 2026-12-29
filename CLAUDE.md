@AGENTS.md

# Apogee

A free, public, English-language website about rockets, launches, satellites and space telescopes. These rules come from the project brief and apply to every session.

## Product

- Audience: the general public. Someone with no space background must understand every screen.
- Informative first. Every rocket, launch, satellite, mission or instrument shown is clickable and opens a plain-language explanation. Explain jargon the first time it appears.
- Free: no accounts, paywalls or premium features.
- Core features: upcoming launches with countdown and filters; rocket timeline from the 1950s to today at true relative scale; scroll-driven rocket deep dives; live 3D satellite map with passes over the visitor; live ISS panel; Nancy Grace Roman Space Telescope mission page; glossary and explainer panel.

## Rules that cannot be traded away

- Never invent facts, dates, numbers or images. Every factual statement has a source link in the UI. If it cannot be verified, label it "sample data" or leave it out.
- Never present sample data as live. Label it wherever it appears.
- WCAG 2.2 AA: keyboard access to everything, visible focus, `prefers-reduced-motion` respected with the final state still shown.
- Works from 360 px to 2560 px wide.
- The first screen loads fast. 3D code loads only on pages that need it.
- Explanations read at about grade 8: short sentences, concrete examples, everyday comparisons.
- API keys live in environment variables only, listed in `.env.example`, never prefixed `NEXT_PUBLIC_`.

## Design: avoid

- Purple-to-blue gradient heroes, or one gradient on every section.
- Inter, or any single "safe" font, for everything.
- Identical rounded cards in a three-column grid with the same shadow.
- Emoji as icons or section markers.
- Everything centred; filler copy ("Revolutionising the future of space").
- The stock hero: big headline, subline, two buttons.
- Decorative blobs or glows with no meaning.

Aim for an editorial, mission-control feel: confident type, a clear grid, real data in the layout, motion that reveals information. The inspiration sites supply principles only. Never copy their code, images, fonts, logos or text.

## Data (Phase 3)

- The browser never calls a rate-limited API. Fetch on the server, cache, validate every response at runtime.
- Sources: Launch Library 2, Spaceflight News API and CelesTrak GP data (CSV, not legacy TLE). Satellite positions, the ISS and passes are computed with SGP4. Do not use Open Notify (wrong ISS positions when checked against NASA) or N2YO; see `docs/data.md`.
- Check each provider's current limits and policy in its own docs before relying on them. Back off on HTTP 429.
- Every live screen shows "data last updated", falls back to the last cached result, and says clearly when data is unavailable.
- Document caching in `docs/data.md`. Unit test orbit calculations; the ISS should come out at roughly 400 to 430 km.

## Content (Phase 4)

- Structured files in `content/`, never inside components: a one-sentence summary, an 80 to 150 word explanation, at least one primary source.
- `reviewed` becomes true only after the facts are checked against the sources.
- Every rocket, provider, mission or other name on a screen is a `<Term>`, or a `<LiveTerm>` when it comes from live data. See `content/README.md`.
- First deep dives: Saturn V, Space Shuttle, Falcon 9.

## On a new computer

- GitHub (`gnvnvgn/Apogee`, branch `main`) is the only copy that travels. A Claude account does not carry project files along.
- First time: check that Node.js 24.15 or later is there, run `npm ci`, then start `apogee` from `.claude/launch.json`. No API key is needed.
- Start of a session: `git fetch`, and pull if `main` is behind and there are no local changes. End of a session: remind the owner that work that is not pushed stays on that computer.
- Before a first commit there, set a GitHub `noreply` address as `user.email` for this repository. The repository is public.

## Way of working

- Phases run in order: 0 setup, 1 inspiration, 2 art direction, 3 data, 4 content, 5 screens. Meet each exit check before the next phase.
- Art direction: B, "Altitude" (chosen 2026-12-25). Follow the tokens and rules in `docs/art-direction.md`.
- Phase 5 order starts with the global header (wide and transparent, collapsing on scroll into a blurred pill, scroll progress, keyboard accessible, mobile menu), then the homepage. The brief we were given is cut off in the homepage item; ask for the rest before planning beyond it.
- Record major technical and design decisions, with reasons, in `docs/decisions.md`.
- Before calling work done: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`.
