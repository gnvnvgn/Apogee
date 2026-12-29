# Apogee

A free, public guide to rockets, launches, satellites and space telescopes, in plain language. With a rocket simulator, a live satellite map, eight planets in 3D and an archive of space films.

## Run it on your computer

**Windows, without typing:** choose **Code > Download ZIP** on GitHub, unpack it in a short folder such as Documents, and double-click `start.cmd`. It offers to install Node.js if you do not have it, installs the packages once, and opens the site in your browser.

**With Claude Code:** open an empty folder and ask: "Clone https://github.com/gnvnvgn/Apogee and run the website."

**By hand, on any system**, with [Node.js](https://nodejs.org) 24.15 or later:

```
git clone https://github.com/gnvnvgn/Apogee.git
cd Apogee
node scripts/start.mjs
```

The site runs at http://localhost:3000, or at the next free port. No account or API key is needed. The first visit to a live page downloads its data and can take a few seconds.

Settings are optional: copy `.env.example` to `.env.local` to change them. Never commit `.env.local`.

## Put it online

`render.yaml` holds all settings for [Render](https://render.com). Sign in there, choose **New > Blueprint**, pick this repository and confirm. It uses the smallest paid plan with a 1 GB disk. `LAUNCH_LIBRARY_API_KEY` may stay empty. After that, every push to `main` goes online by itself.

For another host: the site needs a server that runs Node.js: `npm run build`, then `npm start`. **GitHub Pages does not work**, because it only serves fixed files, and the live launches, satellites and ISS come from our own server.

That server needs a disk that survives restarts, set with `DATA_CACHE_DIR`. Our sources limit how often we may download, so the last good copy is kept there. On hosting without such a disk, replace `fileStore` in `src/lib/data/store.ts` first. See decision 9 in `docs/decisions.md`.

## Commands

| Command             | What it does                 |
| ------------------- | ---------------------------- |
| `npm run dev`       | Local site on localhost:3000 |
| `npm run build`     | Production build             |
| `npm start`         | Runs the production build    |
| `npm run lint`      | ESLint                       |
| `npm run typecheck` | TypeScript                   |
| `npm run format`    | Prettier                     |
| `npm test`          | Vitest                       |

Project rules are in `CLAUDE.md`, and the reasons behind them in `docs/decisions.md`.

## Data and images from others

- Launches: [Launch Library 2](https://thespacedevs.com/llapi). News: [Spaceflight News API](https://www.spaceflightnewsapi.net). Orbits: [CelesTrak](https://celestrak.org). All sources, limits and terms are in `docs/data.md`.
- Planet maps: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0, changed by us.
- Films play from YouTube and stay with their makers. None are stored here.
