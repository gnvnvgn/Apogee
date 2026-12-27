# Inspiration study

Measured on 2026-12-25 in the Claude desktop app's built-in browser, by reading computed styles, stylesheets, animation settings and screenshots. Viewports were 1024 × 768, 1280 × 800 and about 868 × 1266. Values change with viewport and may change when the sites are updated.

We take principles only. No code, images, fonts, logos or text from these sites may be used in Apogee.

## vesperam.com

**Observed**

1. **One pinned scene carries the story.** A Three.js particle sphere is pinned from scroll position 483 to 8163 px, which is 10 screens at 768 px high. Camera moves are tied directly to scroll, using GSAP ScrollTrigger with `scrub: true`. Text beats appear on top of the same scene instead of in new sections.
2. **Text reveals word by word as you scroll.** Words go from dim to full opacity with a 0.15 s stagger. Two or three key words are lime (`rgb(205, 231, 56)`); the rest are white on black.
3. **Later sections use one repeated reveal.** 52 triggers fire when an element's centre reaches 90% of the viewport height. Each fades in over 0.8 s with `power2.out`; paragraphs also rise by 100% of a line.
4. **The dark-to-light change is an event.** A bridge section changes the page background over a scroll distance of only 77 px, dividing "story" from "facts".
5. **Three type roles.** At 1024 px wide: a serif headline at 44.5 px / 49 px, big serif statistics at 85 px, Instrument Sans for text, and Geist Mono for numbered navigation labels such as `[01]`.

**Taking:** one continuous scene with text beats for rocket deep dives; a background change that means something; big figures as layout.

**Leaving:** 10 pinned screens is too long for people who want an answer. The mono labels measured 5 to 8 px at 1024 px wide, far too small to read. Smooth-scroll scripting (Lenis) overrides the visitor's own scrolling.

## web-labs.rs

**Observed: the header**

1. **On load** it starts invisible and 14 px higher, then settles over 0.9 s after a 0.2 s delay. It is 76 px high, transparent, and its inner bar is as wide as the content.
2. **On scroll** a single class is switched once the page passes 48 px. The scroll listener is passive and limited to one check per animation frame. CSS does the rest.
3. **The collapse, measured at 1280 px wide:**

   | Time after scroll | Bar width | Background opacity |
   | ----------------- | --------- | ------------------ |
   | 0 ms              | 1147 px   | 0                  |
   | 161 ms            | 891 px    | 0.47               |
   | 300 ms            | 776 px    | 0.76               |
   | 501 ms            | 740 px    | 0.82               |
   | 809 ms            | 736 px    | 0.82               |

   Width and padding take 0.7 s with `cubic-bezier(0.16, 1, 0.3, 1)`; colour, border and shadow take 0.4 s. Most of the movement is over in 300 ms, so it feels quick but lands softly. The blur (`14px`, saturation 1.3) switches on at once, hidden by the still-transparent background.

4. **On hover** links go from 0.86 to full opacity in 0.3 s. A 1 px underline grows from the left in 0.45 s, then retracts to the right.
5. **Mobile menu** (860 px and below): full screen, numbered links with rules that draw in 0.07 s apart, page scroll locked, `aria-expanded` and the button label updated. There is also a skip link. The navigation works without the animation library.

**Observed: the rest**

6. **The picture is the message.** Tangled lines on the left become straight parallel lines on the right, under "From complex problems to working software". One amber line (`#ffb224`) can be followed through the tangle.
7. **Weight shows progress.** The headline moves from a light to a heavy weight of one typeface across the sentence.
8. **Client history is a ruler** with year ticks rather than a row of cards.
9. **Reduced motion is planned in.** Smooth scrolling and scroll effects are only set up when the visitor has not asked for less motion.

**Taking:** a header driven by one class, with a fast start and soft landing; a drawing that explains the sentence beside it; a ruler as navigation, which suits the rocket timeline.

**Leaving:** the blue-and-amber palette, the line-tangle drawing, and the script that smooths scrolling.

**For Apogee:** the bar width is animated directly, which makes the browser redo layout on every frame. We should test a cheaper method. The site has no scroll progress indicator in its header, so ours must be designed from scratch.

## stripe.com

The address redirected to the Dutch page, `stripe.com/nl`.

**Observed**

1. **The hero gradient is a drawn object, not a background.** A canvas wave starts 250 px from the left of a 1280 px viewport and runs off the right edge. The page behind it stays plain white. By eye it runs pale blue, lilac, pink, orange, with violet at the far edge.
2. **Text reacts to the wave.** Two copies of the headline are stacked. The lower is `rgb(129, 184, 26)`; the upper is `rgba(0, 14, 255, 0.5)` with `mix-blend-mode: hard-light`. Together they read as dark ink on white and shift colour where the wave passes behind.
3. **Strict neutrals hold it together.**

   | Role             | Value                            |
   | ---------------- | -------------------------------- |
   | Page             | `#ffffff`                        |
   | Soft section     | `#f8fafd` (`rgb(248, 250, 253)`) |
   | Heading ink      | `#061b31` (`rgb(6, 27, 49)`)     |
   | Hairline         | `#e5edf5` (`rgb(229, 237, 245)`) |
   | Action           | `#533afd` (`rgb(83, 58, 253)`)   |
   | One dark section | `#0d1738` (`rgb(13, 23, 56)`)    |

4. **One section has six skies.** The statistics area stacks six radial gradients called pre-dawn, sunrise, daytime, dusk, sunset and night. Only one is visible, and they cross-fade in 1.2 s with `cubic-bezier(0.65, 0, 0.35, 1)`. Each rises from the bottom centre and fades to the neutral `#f8fafd`. For example, daytime runs `rgb(0, 113, 193)`, `rgb(96, 168, 226)`, `rgb(180, 216, 255)`, `rgb(217, 235, 255)`, `rgb(248, 250, 253)`.
5. **Large type stays light.** Headings are weight 300: 44 px / 50.6 px with -0.02 em tracking at 1024 px wide. Hierarchy comes from size and from a second, greyer sentence in the same heading.
6. **Two speeds.** Small state changes take 0.3 s with `cubic-bezier(0.25, 1, 0.5, 1)`; larger moves take 0.8 s with `cubic-bezier(0.165, 0.84, 0.44, 1)`.

**Taking:** plain neutrals so colour is an event; colour that stands for something real, as the skies do; two motion speeds.

**Leaving:** the wave, the violet action colour and the pink-orange-violet mix. That is the look the brief rules out.

## premotio.com

**Observed**

1. **The page is one sticky stage.** A single 100vh stage sticks inside a parent 43,234 px tall at 768 px high, about 56 screens. Nine scenes share it. Scroll position decides which is active, through an `is-on` class.
2. **Scenes have gaps and overlaps.** Sampling 25 scroll positions showed places with no scene active and places where two are visible, such as "shortcut" with "customization". Neighbouring scenes hand over instead of cutting.
3. **Scroll drives a demonstration.** In "customization" the preview stays on the left while a numbered list of steps advances on the right. At step 03 the real swatches are active buttons and the preview changes to match. Reading, watching and trying happen in one place.
4. **A tick ruler shows progress** between preview and steps. Ticks near the current position are longer and darker.
5. **The hero introduces the subject by showing it.** Finished designs tumble in a WebGL scene around an 80 px headline split into two columns.
6. **Neutral shell.** `#f5f5f7` page, `#1d1d1f` ink, one family (Inter Tight) at weight 500, with headings at 80 px / 72 px. All colour comes from the content.
7. **Small, quick interface motion.** Transitions are 0.2 s and 0.45 s with `cubic-bezier(0.16, 1, 0.3, 1)`.

**Taking:** preview plus steps, for "what happens during a launch"; a ruler as a progress indicator; a quiet interface so the subject supplies the colour.

**Leaving:** the 56-screen length, the moments with nothing active, the single Inter-family typeface, and moving images passing behind small text.

## What this means for Apogee

| Lesson                                                                                                      | Rule                                                               |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| The strong pages use one continuous scene, but run very long                                                | At most 4 pinned screens per scene, always with a way to skip      |
| `cubic-bezier(0.16, 1, 0.3, 1)` or a close relative appears on three of the four sites                      | Fast start and soft landing works; we use our own curve            |
| Colour works best when it stands for something                                                              | Every colour in Apogee must be explainable                         |
| Rulers and ticks turn up twice                                                                              | Measurement is native to our subject: height, altitude, time       |
| Three of the four sites load a script that smooths or takes over scrolling                                  | We keep native scrolling                                           |
| Only web-labs.rs was checked for reduced-motion handling in its source, and it builds the static page first | We do the same: the final state is the default and motion is added |

## Limits of this study

Timings come from the sites' own settings, except the web-labs.rs header table, which was measured live. Behaviour on real phones, screen readers and reduced-motion mode was not tested. The colours of Stripe's wave were judged by eye because reading the canvas pixels did not complete.

## Second look, for the rocket stories (2026-12-26)

Seen in the built-in browser at about 1021 × 1075. We also looked at spacex.com/vehicles/falcon-9.

| Seen                                                                        | What our pages lacked                      | Done                                              |
| --------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------- |
| SpaceX: a detailed rocket first, then its parts one at a time by choice     | Flat blue rockets; parts tied to scrolling | Detailed drawings; parts to choose, with zoom     |
| vesperam.com: one scene stays while the text changes                        | Every step slid past with its own rocket   | Steps change in place                             |
| premotio.com: ticks grow near your position; few words per screen           | All ticks alike; a crowded opening         | Longer ticks nearby; opening cut back             |
| web-labs.rs: every row of the timeline says what it is                      | "Unknown" on the ruler                     | A name on every step                              |
| stripe.com, seen in the first study: colour carries the picture, not the UI | Blue rockets faded into blue skies         | White, orange and gold rockets against dark skies |

## Third look, for the homepage and header (2026-12-26)

| Seen                                                                     | What our homepage lacked          | Done                                         |
| ------------------------------------------------------------------------ | --------------------------------- | -------------------------------------------- |
| vesperam.com: a dotted globe on black, very few words                    | White, with much text             | A real Earth behind the page, notes put away |
| landonorris.com (Awwwards Site of the Year): one large picture at a time | Many small parts                  | One subject on each screen                   |
| premotio.com: a pill header and very large headlines                     | A header that only became smaller | Three sizes, with live information           |
