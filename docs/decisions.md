# Decisions

Newest last. Each entry says what was decided and why.

## 1. Next.js App Router with TypeScript (2026-12-25)

The brief's default. Server components let us call rate-limited APIs on the server and send little JavaScript to the first screen. Heavy 3D code can be split out per route.

## 2. CSS Modules with custom-property tokens, not Tailwind (2026-12-25)

The design depends on unusual layouts, scroll-linked animation and true-scale drawings. Those are easier to read as ordinary CSS than as long class lists. Tokens in `:root` keep colour, type and motion consistent, and there is no default palette to drift towards.

## 3. Cache Components on (2026-12-25)

The Next.js starter now enables `cacheComponents` and `partialPrefetching`, and its docs say both become standard in the next major version. It suits Apogee: a static page shell with cached live data streamed in. Phase 3 must still confirm that the cache can serve the last good result during an outage. If it cannot, we add our own store.

## 4. ESLint, Prettier, Vitest and Testing Library (2026-12-25)

ESLint uses the Next.js accessibility and performance rules; Prettier owns formatting. Vitest covers logic and synchronous components. The Next.js docs say it cannot test async server components, so those need browser tests when they appear.

TypeScript stays on the 5.x version the Next.js starter selects, although a newer major version exists, so that the framework and lint tools are used in the combination they ship with.

## 5. No typeface or colour yet (2026-12-25)

The starter's Geist fonts and artwork were removed. The placeholder uses system fonts so that nothing is settled before the art direction is chosen.

## 6. API keys are server-only (2026-12-25)

Keys go in `.env.local`, which git ignores. `.env.example` lists the names with empty values. Both keys are optional.

## 7. Native scrolling, no smooth-scroll library (2026-12-25)

Three of the four inspiration sites load a script that smooths or takes over scrolling. We will not: it can fight the visitor's own settings and assistive technology, and it adds weight. Scroll-driven scenes will use native scrolling, with the finished state as the default.

## 8. Art direction: Altitude (2026-12-25)

The user chose direction B in `docs/art-direction.md` after seeing a simple concept of each. Background colour stands for height above Earth. Rockets in the timeline are drawn as measured line drawings, an idea kept from direction A. The concept pages were throwaway and have been removed.

## 9. Our own data cache instead of the Next.js cache (2026-12-25)

CelesTrak refuses repeat downloads until its data changes, and Launch Library allows 15 anonymous requests an hour. The cache must therefore survive restarts, remember how long to back off, and report the age of the last good copy. A small file-based cache in `src/lib/data/source.ts` does this. This closes the question left open in decision 3.

**Consequence for hosting:** the site needs one server with a disk that survives restarts. On serverless hosting, replace `fileStore` with a shared store that offers the same `read` and `write`.

## 10. ISS position is computed; Open Notify is not used (2026-12-25)

The brief named Open Notify. On 2026-12-25 its position was thousands of kilometres away from NASA's published ISS trajectory, while our calculation from CelesTrak data stayed within about 25 km of it at 180 points over 12 hours. Showing Open Notify's position as live would be wrong.

## 11. N2YO is not used (2026-12-25)

We compute passes ourselves, so it adds nothing. Its terms also do not clearly say whether our use is allowed.

## 12. Passes are calculated in the visitor's browser (2026-12-25)

`src/lib/orbit/` has no server code, so a visitor's location never has to leave their device.

## 13. Explanations are JSON files checked by a schema (2026-12-25)

One file per entry in `content/`, read once on the server. `npm test` checks lengths, links, sources and that every `<Term>` in the code opens an existing entry. The rules are in `content/README.md`.

## 14. One explainer panel, and a page behind every term (2026-12-25)

A term is a normal link to `/explain/<id>`. With JavaScript it opens the same text in a modal `<dialog>`, which gives us focus handling and Escape from the browser itself. The panel fetches one entry at a time, so pages do not carry all the text.

## 15. Names without an official source stay unwritten (2026-12-25)

A live name without an entry still opens the panel, which says we have not written about it and links to the general explanation. On 2026-12-25 this applied to Angara, Ceres-2, KAIROS, Kuaizhou, Smart Dragon 3, Mitsubishi Heavy Industries, ExPace, China Rocket, Galactic Energy, Space One, the Russian Space Forces and lunar orbit.

## 16. Entries are marked as reviewed one by one (2026-12-25)

All 82 entries were compared with their sources, sentence by sentence. Statements the sources did not support were corrected, given a source or removed. An entry is marked `reviewed: true` only if it has a pass in `docs/content-review.md`. Changing a fact later sets it back to `false`.

## 17. The header moves finished shapes instead of changing its width (2026-12-25)

The site we studied animates the width of the bar, which makes the browser lay out the header on every frame. Ours draws the pill at its final size, fades it in, and slides the logo and links inwards with `transform`. It measured about 60 frames per second in the development build.

- **Colours:** the header reads the `data-zone` behind it and takes over those colours, so it stays readable on light and dark sections. Every full-width section that changes colour must therefore set `data-zone`.
- **Progress:** the line in the pill shows how much of the page has been read. It is decoration for screen readers, which have their own ways to report position.
- **Mobile menu:** a modal `<dialog>`, like the explainer panel. Without scripts the links stay visible in the bar.
- **Links:** only pages that exist are listed, in `src/lib/navigation.ts`. A test checks this.

## 18. Our own "page not found" screen (2026-12-25)

The default screen of Next.js turns black in dark mode, which made the header unreadable. `src/app/not-found.tsx` replaces it. The first request for an unknown `/explain/…` address answers with status 200 and a `noindex` tag, because Next.js has already started sending the page; later requests for the same address answer 404. Search engines skip it either way.

## 19. The homepage opens with the next launch (2026-12-26)

The brief names a hero with a live countdown and then breaks off. Only that part is built.

- **The countdown is the hero.** It is real data, not a slogan with two buttons. Beside it stand the six height zones, which introduce the colours used on every page.
- **No finer than we know.** A launch time known to the second counts seconds, one known to the minute stops at minutes, and one known to the hour reads "In about 2 hours". Launches known only to the day or later are skipped, and so are those marked "To Be Determined". The rules are in `src/lib/countdown.ts`.
- **After zero** the page says the planned time has passed and that we do not know the result yet. It never claims a launch happened.
- **Time zones:** the server sends UTC and the browser changes it to the visitor's own time.
- **Loading:** the heading and introduction are static. Only the launch itself waits for data.

## 20. The launch list filters in the browser (2026-12-26)

- **Filters:** when, who, where and type of mission. The server sends all 50 launches once and the browser hides what does not match, so a change is instant and causes no request. The choice is kept in the address, so a filtered view can be shared. Without scripts the filters are hidden and the full list is shown.
- **Two groups:** launches with a known day, and launches with only a rough date. Launch Library gives a "January" launch the date 31 January. Mixed into one list, that would look like a real day.
- **Dates in words:** `src/lib/launch-text.ts` covers all 17 kinds of precision in Launch Library's own list (`/config/net_precisions/`, read on 2026-12-26). An unknown kind reads "Date not certain".
- **"Next 7 days"** leaves out launches with a rough date, because we cannot say they fall in that week.
- **Mission descriptions** are Launch Library's own words and are labelled as such. They can contain jargon.
- **Rows** are native `<details>` elements, which work with a keyboard and without scripts.

## 21. The satellite map is drawn on a 2D canvas (2026-12-26)

- **No 3D engine.** The globe is a real three-dimensional calculation, drawn as seen from far away. That needs only `d3-geo`, `topojson-client` and a 55 KB coastline file from `world-atlas` (all ISC licence; the Natural Earth map data is in the public domain). It needs no WebGL and draws all Starlink satellites, over 11,000, smoothly.
- **Loading.** The globe code is loaded only on `/satellites`, after the text. A group of satellites is downloaded only when it is chosen.
- **Saving battery.** At rest the globe is drawn ten times a second and each satellite moves about once a second. While somebody drags it, it follows the screen. The browser stops the drawing in a hidden tab.
- **It does not spin by itself.** Everything that moves is a real movement, and "Pause" freezes it. The word "Live" then changes to "Paused".
- **Not only for a mouse.** Buttons turn and zoom the globe, and a search finds any satellite by name. On a phone, dragging sideways turns the globe and dragging up or down scrolls the page. The scroll wheel is never taken over.
- **Passes** use the visitor's location or the middle of the globe. Neither leaves the device. Satellites that take over 225 minutes a lap have no short passes, and the page says so. Only for the ISS do we say "Yes, if the sky is clear": for others we know the light is right, but not how bright they are.
- **satellite.js without WebAssembly.** The library's main file also loads two WebAssembly builds that we do not use. Bundled for the browser, they made `next build` hang without an error. `next.config.ts` replaces them with `src/lib/orbit/no-wasm.ts`. Check this again when the library is updated.

## 22. The rocket timeline stands on one ground line (2026-12-26)

- **One scale.** A single CSS length, `--metre`, sizes every drawing and the ruler, so the heights can be compared at any screen size. A test checks that each drawing is exactly as tall as the height in `content/timeline.json`.
- **Our own simplified drawings.** Heights have a source. Widths and shapes are approximate, and the page says so.
- **It scrolls sideways, with links per decade.** The timeline works without JavaScript and by keyboard. Shrinking 20 rockets to fit a phone would make the small ones unreadable.
- **A comparison of two.** On a phone you rarely see two far-apart rockets together, so visitors can put any two side by side, next to a person.
- **A table with every number.** It holds the sources and is easier to use with a screen reader.
- **Sources.** Operators and space agencies where we could read them. For the Sputnik and Vostok rockets we found no official figure, so we use RussianSpaceWeb, a specialist site that cites its own sources. Where a height belongs to one version, the table says which.

## 23. The Saturn V story is one real flight, told in normal page sections (2026-12-26)

- **Apollo 11 only.** Every time, height and speed comes from NASA's tables for that flight, so the numbers belong together. A test converts NASA's original units again and compares.
- **Nothing is pinned and scrolling is never taken over.** Each step is an ordinary section with its own drawing. The background is the height zone of that step.
- **Movement is CSS that follows the scroll position** (`animation-timeline`). It needs no script and no library. Browsers without it, and people who ask for less motion, see the final drawing at once.
- **The ruler at the right edge** climbs while you scroll down, and each mark is a link. Its marks are evenly spaced, not to scale. On small screens the line in the header shows the progress instead.
- **Drawings** reuse the parts of the timeline drawing, split by stage. The page says that they are simplified and not at one scale.
- **For the next stories:** see decision 24.

## 24. The Space Shuttle story is a round trip on STS-31 (2026-12-26)

- **Why this flight.** It carried Hubble, which visitors can already read about here, and NASA's press kit and mission report are both public.
- **Three kinds of figures.** Times and the landing speed come from the report after the flight. We found no measured heights for the climb, so those come from NASA's flight plan, and the heights on the way back from NASA's example of a shuttle landing. Each step and the table say "planned" or "typical". The field is `basis` in the story file.
- **One page for all stories.** `StoryPage` takes a story file and a drawing. A new rocket needs a file in `content/`, a drawing, a short page and a line in `src/lib/story-links.ts`.
- **The ruler goes up and down.** Each height has one row. Steps on the way back stand in a second column, so the marker really comes down again.
- **Source copy.** The mission report is linked at ibiblio, which keeps a scan of NASA's document.

## 25. The Falcon 9 story follows the first landing (2026-12-26)

- **Why this flight.** On 21 December 2015 a first stage came back and landed for the first time. That is what Falcon 9 is known for. The story follows the lower stage, not the satellites.
- **Fewer numbers, and we say so.** SpaceX publishes no table like NASA's. We found a height for the split (80 km, news reports) and one for the highest point (200 km, expected by SpaceX during the broadcast). For three steps we found none we could trust. Those steps say "Not known", and the background colour there is our estimate, which the note explains. `height` is now optional in a story file.
- **Planned times.** Most times come from SpaceX's timeline before the launch and say "(planned)". The field is `timePlanned`.
- **The ruler** puts a step without a height halfway between its neighbours and labels it "Unknown".
- **Two speeds.** Spaceflight Now reports 6,000 km/h at the split and Elon Musk said 5,000 that evening. The page shows the first and mentions the second.
- **Source copies.** SpaceX has removed its press kit and background article, so both are linked at the Internet Archive.

## 26. Rocket stories become moving scenes (2026-12-26)

The user found the stories too plain and asked for much more movement, colour and gradients, and for no sources in the steps. This replaces the parts of decisions 23 to 25 about still backgrounds, unpinned steps and a source line per step.

- **One moving sky.** Behind the steps is a single canvas: colour, clouds, stars, the edge of Earth, smoke and sparks. Colour still stands for height, but now as gradients that flow into each other. The start is day or night as on the real flight (`light` in the story file), and a step that meets the air at high speed glows (`hot`). The rest of the site keeps the flat zones.
- **Dark skies from the ground up,** so one light text colour works everywhere. A test measures the contrast on every sky colour.
- **Each step stays in view for about one extra screen** and plays as you scroll: engines light, stages drop, a highlighter runs over the text. Scrolling itself is never taken over. On phones and very low windows nothing is pinned and the same effects follow each part as it passes.
- **Figures count up in 1.8 seconds** when they come into view. This runs on time, not on scrolling, so it always ends at the real value. Screen readers get that value at once. A step without a known height shows the minute of the flight instead.
- **The ruler** has a small rocket that fires while you scroll, leaves a glowing track and turns round for the way down. On phones the track shows without labels.
- **Sources stand at the end of each story,** once each, with the steps that use them. The brief requires a source link for every fact, so they moved instead of going away.
- **Less motion.** `prefers-reduced-motion`, or a browser without scripts, gives normal sections in their final state. A "Pause effects" button stops everything that moves by itself (WCAG 2.2.2).
- **No library.** About 500 lines of our own code. The canvas stops while the table is in view and in hidden tabs.

## 27. Detailed rockets, parts to choose, and scenes that change in place (2026-12-26)

The user asked for more detail on the rockets, a cleaner opening, parts that can be clicked and a name instead of "Unknown" on the ruler. We compared our pages again with the four sites in `docs/inspiration.md` and with SpaceX's own Falcon 9 page. This replaces parts of decision 26.

- **Drawings.** All three rockets now have their real colours, lettering, engines, seams, fins and legs. They are our own vector drawings, checked by eye against photos on Wikimedia Commons (ORBCOMM-2, Apollo 11 and STS-31), so they are not copied from anybody. The Falcon 9 is the one that flew: a white middle section and "ORBCOMM" on the nose, and black with soot after re-entry. Later ones look different.
- **Names on the rocket.** SpaceX's name is set in our own typeface and the red falcon is simplified. They are there because the real rocket carried them. The note on each page says that Apogee has no link with the companies.
- **Opening.** Title, two or three sentences and the rocket. The two buttons are gone. "Skip to the numbers" appears only for people who use the keyboard, because long moving scenes need a way past them.
- **Parts are radio buttons,** not something you scroll through. The drawing zooms in on the choice, and a click on the rocket itself does the same. The texts also change without scripts.
- **Ruler.** Each step has a `status` in the story file, such as "Max Q", with the height below it where we know one. Ticks near the reader are longer.
- **Scenes change in place.** The next step lies over the end of the one before, so the old rocket fades into the new one instead of sliding past. This also made the pages about four screens shorter.
- **Details get a name** in the drawing at the moment the text is about them, such as "Grid fins".

## 28. Calmer light, sleeker rockets and a clear ending (2026-12-26)

The user found the gold figures, the orange highlighter and the drawings too much like a cartoon, and the end of the page one lump of text. This replaces parts of decisions 26 and 27.

- **Neutral accents.** Large figures are white. The highlighter is 12% white with a wide soft edge. The skies lost their orange horizon; only a fall back into the air still has a dull red glow. The contrast test now also measures text on the highlighter.
- **Movement glides.** The drawings, the highlighter and the sky follow the page with a short delay instead of jumping along with each turn of the mouse wheel (`Glider` in `flight.tsx`). Scrolling itself stays untouched.
- **Ruler.** One straight column in the order of the flight, lift-off at the top, so it moves the same way as the page. It no longer shows height as position; the height stands below each name. A point of light replaces the small rocket.
- **Light instead of outlines.** Hulls have one light from the left, a shadow side and a thin edge of light from the sky. Rings, fins, boosters and wings throw shadows. Fire is soft, lights up the hull, the smoke and the air around it, and is pale blue for hydrogen. Smoke spreads along the ground. Still our own vector drawings, no 3D code.
- **Falcon 9.** The engine goes out once the stage stands. The nose cone is blank at the user's request, although the real one said ORBCOMM.
- **Planned height without a speed** ("The highest point") is no longer marked in the step, at the user's request. The table and the large figure at the end still say "planned".
- **The end** (`story-end.tsx`): five figures to remember (`facts`, a test checks them against the steps), the table with speed bars, short notes that open, what came next, the three rockets at one scale, and the sources in columns. On phones each row of the table becomes a block.

## 29. Electron, caught by a helicopter (2026-12-26)

- **Which flight.** "There and Back Again", 3 May 2022 in New Zealand. It is well reported and shows something the other stories do not: parachutes and a helicopter instead of a runway or legs.
- **Figures.** Times come from the timeline made before the launch and say "planned". The catch time and height come from reports afterwards. Heights at the split and the highest point are left out: one source says "70 km" without saying whether that is height or distance, and others give 75 or 80 km for a later flight. Rocket Lab's own pages refuse automated reading, so its press kit was not used.
- **Drawing.** The colours were checked by eye against photos of this flight at Spaceflight Now: silver first stage, red band, black engine section and nose, orange and white parachute. The "ELECTRON" lettering follows the one in the California Science Center. The helicopter is a general Sikorsky S-92; its real paint was not checked. Four units in the drawing are one metre, so movement and glow match the larger rockets.
- **Figures without a height** can show a span of minutes ("4 to 7 min"). A step that glows counts as a fall, also when the highest point has no known height.
- **Names in the page.** A test checks that no `id` is used twice. A gradient called "sea" had taken the place of the step "sea" and stopped the script.

## 30. One flight instead of separate scenes (2026-12-26)

The user saw two rockets through each other between the steps and asked for one flowing movement. This replaces "Scenes change in place" in decision 27.

- **One rocket.** Each part of a rocket has a name in the drawings (`data-body`). Between two steps, `choreography.ts` moves, turns and scales both drawings so that the part they share lies in exactly the same place. The next drawing takes over while they cover each other. It follows the scroll position in both directions, also from the opening to the first step.
- **What stays still.** The ground, the sea and the dashed path (`data-scenery`) do not move with the rocket; they fade in and out.
- **Two special cases.** The Space Shuttle rolls from the view from above to the view from the side. The Apollo spacecraft now flies ahead, turns around and docks with the lander, as the text says.
- **A new step** needs a part that is also in the step before it. A test checks this.
- **Phones and low windows** keep steps below each other, each with its own drawing. Less motion still shows every step in its final state.

## 31. A homepage around one Earth, and a header that changes size (2026-12-26)

The user found the homepage too white and too full of text, and the header plain. "The way up" is gone at their request.

- **One Earth behind everything.** A canvas draws Earth as dots of land, with the real daylight of this moment and a light on the next launch site. Scrolling moves the camera: from the launch site, past the rockets, back until the satellites show, and home again. It uses plain canvas, not a 3D library, so the first screen stays light.
- **Countdown in a thin line.** A light runs along the line once a minute, like a second hand. The frame has round corners, an exception to our square ones, so that it belongs with the header.
- **Four flights.** Each rocket has a panel with a "Start flight" button. The one you point at lights its engines. On a phone it is the one in the middle of the screen.
- **Notes behind an "i" button.** Sources, "data last updated" and remarks about launch times open in a small window, because the page had to stay clean and our rules require them. Old or missing data is still announced on the page itself.
- **Header in three sizes.** Wide at the top, a pill after a little scrolling, and a small one while you read on. Scrolling back, pointing or the keyboard opens it again. Progress is a line along its edge. It also shows the countdown on the homepage and the current step during a flight.
- **Moving parts can be paused** with the button at the bottom right. With less motion the camera changes place at once and nothing else moves.

## 32. Roman, a sky of words, and launches on a globe (2026-12-26)

The user asked for the Roman page, and for a glossary and a launch list in the style of the homepage: dark, calm, little text, with movement that shows something. Shared pieces moved out of the homepage: `ui.module.css`, `info.tsx`, `motion.tsx`, `star-sky.tsx` and `scroll-scene.tsx`.

- **Roman (`/roman`).** The telescope is our own drawing with parts to choose. Scrolling then opens it in the order of the real dates, flies it to L2 with distances to scale, and zooms out from one Hubble picture to Roman's 18 squares. A button covers a star to show a planet. The sky in the comparison is made up and says so; the areas are right (a test checks the 100 times). NASA's real first pictures are linked, not copied.
- **Glossary (`/glossary`).** Every word is a star, and a line is a link between two explanations. The places are worked out on the server from those links, so they are always the same. The list, search and kinds work without the sky, which is hidden from screen readers.
- **Launches (`/launches`).** The Earth turns to the launch site of the launch you point at, focus or scroll to. A launch opens in its own row with its countdown. Launches are in four groups; "Waiting for news" holds those whose planned time has passed. One with only a day moves there after that day. On narrow screens the Earth stays in the first screen.
- **Selects, not chips,** for the launch filters: the lists of companies and places are long, and the browser's own menu works well on phones.
- **Menu.** The sixth link is called "Telescope", because "Roman" alone says little to a newcomer.

## 33. Smoother scrolling, and 3D for the telescope and the rockets (26 December 2026)

- **Flights stand still by CSS.** The stutter came from two things: scripts that moved each scene back against the scrolling, and a masked line between steps that cost 130 to 340 ms to paint. Scenes are now `fixed` or `sticky`, places on the page are measured once (`track.ts`), and the line is gone. The end of a flight has the dark sky of the last step, so nothing cuts to white.
- **Glossary.** The map no longer jumps to each word. It shows the whole network, leans a little towards the chosen word, and moves like something heavy. The sky and the text wait 180 ms until the reader rests at a word. The list itself still follows at once.
- **three.js, on two pages only.** Decision "No 3D engine" still holds for the satellite map, where a flat calculation is enough. For the telescope and the rockets we want real light, metal and shadow, which drawings could not give. three.js (MIT licence) loads after the page on `/roman` and `/rockets` only. All models are built in code, so there are no files or pictures from others. Without WebGL, without scripts, or while it loads, our own flat drawings show.
- **Less motion.** `/roman` then shows still pictures of the same model. `/rockets` shows a row that scrolls sideways, with the flat drawings.
- **Telescope.** One model flies through the whole page: it unfolds above Earth, travels along the line to L2 and comes back at the end. The part buttons move the camera, and clicking the model does the same. The button at the top goes to NASA's image gallery, which can be sorted by date; the first-images page is a fixed release.
- **Rocket overview.** The camera walks past all twenty rockets at one scale. The small rockets at the bottom are links to each place. Shapes still come from `rocket-drawings.ts`, so the tested heights also hold in 3D. Colours are in `rocket-looks.ts` and are simplified; the page says so.
- **Logo.** The orbit has a soft warm glow, which swells twice when the page loads and when you point at it. It never keeps moving, so it needs no pause button.

## 34. Three telescopes, a shorter rocket walk and a living sky (27 December 2026)

- **Telescopes.** `/telescopes` shows Hubble, James Webb and Roman side by side at one scale, like the rockets on the homepage. The one you point at gets more room, light and a turn; on a phone it is the one in the middle of the screen. Each has its own page: `/telescopes/hubble`, `/telescopes/webb` and `/telescopes/roman`. `/roman` leads to the last one. The menu says "Telescopes". Every panel and page has a link to that telescope's newest pictures at NASA.
- **One engine, three scripts.** `flight.ts` moves any telescope; a `*-model.ts` builds it and a `*-script.ts` says where it is at each point of the page. Webb unfolds in the real order, Hubble goes once around Earth and through its five repair visits.
- **Our own pictures.** The dust cloud and the galaxy behind the sliders are painted by us and the page says so. NASA's pictures are linked, not copied.
- **Rocket walk.** The user found it too long. It went from 11.8 to 4.2 screens. The camera glides on a spring and comes to rest at the nearest rocket, without moving the page itself.
- **Header.** Its outline always shows. It narrows along with the first 260 pixels of scrolling, gets smallest while you scroll down, and opens again 0.65 seconds after you stop.
- **Sky.** Now and then a star glows or a meteor passes, on every page with the star background. They are small, slow to repeat and can be paused. With less motion there are none.

## 35. A real shuttle, a calm row of rockets and a new satellite page (27 December 2026)

- **Space Shuttle in 3D.** Its drawing turned from the top view to the side view by getting narrower, and that looked flat. One model built in code (`src/components/shuttle/`) now flies through all steps. `moments.ts` holds its pose at each step as numbers; between two steps everything is simply in between. `flight.tsx` still leads and tells the model where it is with a "flight" event. The drawings stay for browsers without 3D, for clicks on a part and for the ground. On phones and with less motion each step has its own picture of the same model. The other three stories keep their drawings: those rockets are round, so they never turn into a side view.
- **Sources of a story** are behind the "i" button at "About these figures". The user wanted the list gone; our rules require the links.
- **Rocket row.** All rockets now stand at nearly the same distance, so scrolling is a walk and not a zoom. The row can be pulled with a mouse, a pen or a finger; the page scrolls along, so the scroll bar, the links and the keyboard agree. The words are in one line below the floor.
- **More on each rocket.** Engine bells, joints, cable covers, letters, folded legs and heat tiles come from `rocket-details.ts`. They are simplified, as the page says.
- **No old drawing while 3D loads.** Nothing shows until the model is there. After six seconds, or without 3D, the drawings do show.
- **Logo.** The satellite in the logo makes one lap when a page opens and one when you point at it. It then stops, so it needs no pause button.
- **Menu.** "Our data" is out. `/data` is linked from the notes of the launches and the satellites.
- **Satellites.** The same Earth of light dots as on the homepage, with the living sky. You can type a town. A list of places in the page would be large and incomplete, so our server asks Open-Meteo; see `docs/data.md`. A pin shows the place, and a ring shows from where the satellite is above the horizon there. Times are still worked out in the browser. A new group holds CelesTrak's brightest objects, so the page can list what you may really see.
- **Open point.** Open-Meteo is free only for sites without advertising or subscriptions. If that changes, this needs a paid plan or another source.

## 36. Planets, painted rockets and a satellite page in tabs (27 December 2026)

- **Planets.** `/planets` is a choice menu like the one for the telescopes; `/planets/[planet]` tells the same seven parts for each of the eight: the whole planet, its size, its day, its inside, places to see, you on that planet, and its visitors. One template with one content file (`content/planet-stories.json`) keeps them equal and easy to check.
- **One planet per page, not one per part.** Every part has an empty slot. `flight.ts` glides the same 3D planet from slot to slot. With less motion or on a very low screen each slot gets a picture that stands still. Without 3D the map shows in a circle.
- **Own shader.** Clouds, city lights, air, ring shadows and the cut are one small program on one ball (`planet-model.ts`), so there are no layers that can flicker through each other.
- **Maps.** Those of Solar System Scope (CC BY 4.0, based on NASA data), downloaded with the user's permission and kept in `public/planets/`. We turned the map of Venus the right way up, softened Mars and Neptune, and stretched the ring map so that every ring has its real distance. The credit and these changes are behind the "i" button.
- **Insides.** Where NASA gives sizes, the layers are to scale. Where it does not, the page calls the borders a rough guess.
- **Rockets in their own colours.** We compared all of them with photos. `liveries.ts` paints bands, words, flags and soot on a thin layer around the hull. Flags and names are simplified, and company logos are left out. A hull in two colours is cut in two (`tints`), never covered twice, because two surfaces in the same place flicker.
- **Space Shuttle.** The flat tank no longer shows next to the 3D one. Hubble leaves only after the doors are open. The wing is one surface, which ends the ragged edge.
- **Satellites.** All blocks stood below each other. Now one panel has three tabs (where it is, over your home, find one), the groups stand above the globe, and long explanations are behind "i" buttons.

## 37. Real cut-aways, sharper planets, a simulator and doors on the homepage (27 December 2026)

- **Inside a planet.** The two flat walls became a deep hole in a real ball: every layer is a step with its own grain, heat and shadow, and it stays 3D while the page scrolls. The grain and the glow are ours, not measurements; the note on the page says so.
- **Pins on the ground.** The ring in "Places to see" belongs to a place on the ground. It turns with the planet and disappears behind its edge.
- **Sharper maps.** Remade from the same Solar System Scope files with light sharpening, up to 8,192 pixels wide for Mercury, Venus, Earth and Mars. The largest one loads later, and only on large screens with enough memory and without data saving.
- **Simulator.** `/simulator` has three screens: build, fly, result. The flight is worked out in `src/lib/simulator/` without 3D, in steps of 0.05 s: gravity of a round Earth that turns, thinner air higher up, thrust that grows as the air gets thinner, fuel mass and wind load. It is tested there. The parts are made up, with rounded figures close to real ones, and the page says so. Left out: weather, heat and broken engines. (Landing came later, see 39.)
- **A game anyone can finish.** An orange mark shows a good course, one line of text says what matters now, and the computer can take over at any time. The builder flies each rocket itself first, so "Can reach orbit" is a result and not a guess. Dropping a part that still has fuel takes two presses.
- **The world stands around the rocket.** The rocket stays near the middle of the scene and the pad, smoke and Earth move, because 3D numbers lose their precision hundreds of kilometres from the middle. The sky, air, clouds and coast are one shader over the whole picture.
- **Homepage.** Buttons in the first screen lead to Mars, Nancy Grace Roman, the simulator and Saturn. Below it a "Discover" part shows six large pictures. They are stills of our own 3D models (`public/home/`), so the homepage still loads no 3D code.
- **Menu.** With seven links the full menu needs 56rem; below that the menu button stays.

## 38. Real flights in 3D, a page for every rocket and launch, and a simulator with challenges (27 December 2026)

- **One 3D stage for the rocket stories.** Electron, Falcon 9 and Saturn V now fly as models in `src/components/stage/`, like the Space Shuttle did. A `*-show.ts` file says as numbers where everything is at each step; shared parts are the flame, water, ground, parachutes, helicopter and Moon. This replaces the drawings of decision 35 for those three; they stay for browsers without 3D.
- **Flames.** One small program looks through the fire step by step, so it has depth. It fans out in thin air and has its own colours for each fuel.
- **Electron.** The stages part: the upper one flies on, the lower one falls back. The small parachute lets go before the large one opens, and the stage floats down on its side into the sea.
- **Saturn V.** The last step shows the lander on the Moon, the ladder, Neil Armstrong and his words. The ladder slides out because the user asked for it; see `docs/content-review.md`.
- **A page for every rocket.** `/rockets/[rocket]` has one design for all, with its model, facts, sources and next flights. Long stories stay with four of them for now.
- **A page for every launch.** `/launches/[id]` shows the rocket, maker, first stage, orbit, pad and news. A rocket we have no model of gets no picture of another one.
- **Copies in the simulator.** Four real rockets can be rebuilt from our own parts. They look like the real ones and have the same stages, but fly with our figures, and the page says so.
- **Challenges.** Eight goals give a reason to build something else. Results stay in the browser (`localStorage`), so no account is needed.
- **No jump at lift-off.** The pad turns with Earth. The rocket was let go one step too late, which put it 20 metres to the side. A test now guards this.
- **One pause for everything.** All pause buttons share one state, so a page with several moving parts needs only one.

## 39. Every step by its real name, a booster that lands, and launches around a real Earth (27 December 2026)

- **You do each step.** In the simulator main engine cut-off (MECO), stage separation, engine start, fairing separation and payload deployment are buttons of their own, by the names that launch teams use, each with a plain line of explanation. The computer can still do them. A flight plan shows what comes next and each step done appears as an achievement.
- **Orbit is not the end, deployment is.** The cargo gets a scene of 12.5 seconds in which it lets go and unfolds. It can be skipped.
- **With three stages the second one hands over at 6.9 km/s.** Otherwise it reached orbit alone and the plan promised a third stage that never burned.
- **Landing the booster.** After a Falcon 9 flight you return to stage separation and fly the main stage down: flip, grid fins, entry burn, landing burn, legs. `landing.ts` works it out without 3D and is tested. The figures are ours: how much fuel stays behind, how hot is too hot, how fast is too fast. The ship lies where the booster comes down without wind.
- **Builder.** The long menu became a dock with six tabs and picture cards under the rocket. The rocket itself stays in view.
- **Launch page.** `/launches/[id]` opens with Earth in 3D and the path of that flight at true scale (`orbit-path.ts`, tested against known lap times). Launch Library names only the kind of orbit, so the height is a typical one from our glossary's sources and the direction is our estimate. The page says both. Flights to the Moon and L2 are not to scale, which the label says. Day and night are those of the planned moment. This replaces the dotted globe there; the flat sketch stays for browsers without 3D.
- **Take it apart.** `rocket-pieces.ts` says at which heights a rocket comes apart. The 3D model is really cut there, so there are no second models to keep up. The pieces fly to a row on the floor, because a long thin stack would leave each part a few pixels wide. The satellite inside is a stand-in and is called that.
- **Rockets without a model** show their real height and width as lines in the air, next to a person. Their photos in Launch Library mostly have an unknown licence, so we do not show those.
- **Both planets turn.** In the size comparison you can turn the second planet by hand as well.

## 40. A real launch site, real rockets to fly, and an archive of films (27 December 2026)

- **Landing by hand is easier.** Time runs at 10× by default and only slows to 1× just before a step you do yourself. Once the booster is above the middle of the ship it locks on, so you do not have to balance it there until the end.
- **Copies are the real models.** When you choose Electron, Falcon 9, Ariane 5 or Saturn V, the simulator shows the same 3D model as its own page, at its real height. This replaces the look-alikes of decision 38. The weights and forces stay ours. A small change to the parts makes it your own rocket again, built from our loose parts.
- **Stages stay apart.** Empty stages and the camera moved in different ways, so they crossed. Loose parts now move along with the camera, and the rocket keeps its direction until the empty stage is clear.
- **The site follows NASA's Kennedy Space Center.** Vehicle Assembly Building, crawlerway, tower, flame trench, water tower, lightning masts, car parks and offices, all drawn by us. The building stands closer than the real one and everything is simplified. Its flag and badge are our own simple drawings.
- **A smaller console.** All buttons share one height, and the next step has the size of the others with a glow instead of a larger shape.
- **More stars that twinkle.** `twinkle.ts` draws up to 190 on one canvas. They stand still with the pause button and with reduced motion.
- **Archive.** `/archive` shows 54 moments from 1957 to today. Great moments get a wider frame; the marks above the list stand at the real dates. The open film is in the address (`/archive#apollo-11`), so you can share it.
- **YouTube only after a press on play.** The stills come through our own server. The player is YouTube's privacy mode (`youtube-nocookie.com`) and loads when someone presses play. The line that said so was removed on request (27 December 2026); each film page still names YouTube as its source. We copy no films. Without JavaScript every film is a link to YouTube.
- **Which films.** Only channels of the makers, space agencies, museums and known media, never a copy by a stranger. Challenger is told with the president's speech and not with pictures of the accident.

## 41. On to the Moon, and films without YouTube's buttons (27 December 2026)

- **The Moon trip belongs to the cargo.** Any rocket that brings the Moon ship to orbit may go on. Saturn V is the ready-made one, marked with a moon and "Moon Landing" (`toMoon` in `parts.ts`).
- **We skip the three days.** After the last burn at Earth the screen goes black and comes back in orbit around the Moon. The scene of the Moon loads during the black screen, so the rest of the simulator does not get heavier. If it takes longer than 25 seconds the landing starts without the picture.
- **You step out of the lunar module.** The request said command module. That one cannot land and stayed in orbit during Apollo, so the page shows it that way and says why.
- **The landing.** `moon.ts` works it out without 3D and is tested: undocking, down to 15 km, braking, pitch over, and the last 130 metres by hand. The computer heads for boulders and you fly on to clear ground, as in 1969. The figures are ours. The half orbit before the braking burn is a short cut to black.
- **The ground is drawn by code.** One crater pattern lies over itself at six sizes from 9 m to 330 km, so it does not visibly repeat. It is not a map of a real place, and the page says so.
- **Two pictures in one.** The Moon as a globe and the lander need very different distances, so the far part is drawn first and the near part over it.
- **Cars and buildings.** `vehicles.ts` and `buildings.ts` make four kinds of car, a fuel truck, offices and sheds with real depth. Copies share their shapes, which keeps it at 60 pictures a second here.
- **Sunset is the start of the simulator.**
- **Our own controls for the films.** They lie under the film. YouTube still shows the title for about three seconds after a start or a jump. Its rules do not allow us to cover that, so we do not.
- **Places on planets have a ring that names what it marks.** The ring for the mountains under the sea was on Hawaii without saying so. Mauna Kea now zooms in on Hawaii, and the mountains under the sea show Iceland, where that ridge rises above the water.

## 42. Ready for Render (27 December 2026)

- **Why Render.** The site needs a server that keeps running and a disk that survives restarts (decision 9). Render offers both without changes to our code. Its free plan has no disk and sleeps after 15 minutes, so the live data would be downloaded too often. `render.yaml` holds the settings.
- **The smallest paid plan is enough.** With 12 visitors at a time asking for pages, films and maps as fast as they could, the server stayed under 270 MB of the 512 MB.
- **One server only.** A disk belongs to one server, so the site cannot be spread over several, and it is away for a moment during an update.
- **No downloads during a build.** `/api/sky` waits for a real visitor. Before, a first build cut its downloads short and blocked them for 15 minutes.

## 43. The same site on every computer (28 December 2026)

- **GitHub carries the project.** A Claude account does not copy files between computers. `CLAUDE.md` tells Claude how to set up a new one.
- **One file to double-click.** `start.cmd` checks for Node.js and asks before installing it. The rest is in `scripts/start.mjs`, which also works on a Mac and Linux.
- **It runs the development server.** That starts without a build and always shows the current files. A page takes a moment longer the first time.
