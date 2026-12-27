import { z } from "zod";

export const kinds = [
  "rocket",
  "planet",
  "provider",
  "satellite",
  "mission",
  "instrument",
  "term",
] as const;

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const sourceSchema = z.strictObject({
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
});

export const entrySchema = z
  .strictObject({
    id,
    kind: z.enum(kinds),
    name: z.string().min(1),
    /** Launch Library ids of the rockets or providers this entry covers. */
    launchLibraryIds: z.array(z.number().int()).optional(),
    /** Id of the satellite map category this entry explains. */
    satelliteCategory: z.string().optional(),
    /** Launch Library labels this entry explains, such as "orbit:Polar Orbit". */
    matches: z.array(z.string().regex(/^(orbit|mission|status):./)).optional(),
    summary: z.string().min(1),
    /** Paragraphs. Links to other entries look like [[orbit]] or [[orbit|orbits]]. */
    explanation: z.array(z.string().min(1)).min(1),
    /** `source` is the position in `sources`, counted from 1. */
    facts: z.array(
      z.strictObject({
        label: z.string().min(1),
        value: z.string().min(1),
        source: z.number().int().min(1),
      }),
    ),
    sources: z.array(sourceSchema).min(1),
    /** True only after every statement was checked against the sources. */
    reviewed: z.boolean(),
    reviewedOn: z.iso.date().optional(),
  })
  .refine((entry) => entry.facts.every((fact) => fact.source <= entry.sources.length), {
    error: "A fact points to a source that is not in the list",
  })
  .refine((entry) => entry.reviewed === (entry.reviewedOn !== undefined), {
    error: "A reviewed entry needs a reviewedOn date, and only a reviewed entry has one",
  });

export const zoneSchema = z.strictObject({
  id: z.enum(["pad", "sky", "stratosphere", "edge", "orbit", "deep"]),
  name: z.string().min(1),
  fromKm: z.number().min(0),
  description: z.string().min(1),
  source: sourceSchema.nullable(),
});

export const milestoneSchema = z.strictObject({
  /** The entry that explains this rocket. */
  id,
  /** Only when the entry covers a family and this is one version of it. */
  name: z.string().min(1).optional(),
  /** What the reader must know about the height or the date. */
  note: z.string().min(1).optional(),
  /** In metres, as given by `heightSource`. */
  height: z.number().positive(),
  /** A year, or a full date where the source gives one. */
  firstFlight: z.union([z.iso.date(), z.string().regex(/^\d{4}$/)]),
  country: z.string().min(1),
  known: z.string().min(1),
  heightSource: sourceSchema,
  flightSource: sourceSchema,
});

export type Milestone = z.infer<typeof milestoneSchema>;
/** Positions in the story's own list of sources, counted from 1. */
const sourceNumbers = z.array(z.number().int().min(1)).min(1);

const titledText = z.strictObject({ title: z.string().min(1), text: z.string().min(1) });

/** A rocket's flight, told step by step. Texts may link to entries, like explanations. */
export const storySchema = z.strictObject({
  id,
  title: z.string().min(1),
  intro: z.string().min(1),
  introSources: sourceNumbers,
  /** Whether the rocket left in daylight or in the dark. It decides the colours of the sky. */
  light: z.enum(["day", "night"]),
  stagesTitle: z.string().min(1),
  stagesIntro: z.string().min(1),
  stagesSources: sourceNumbers,
  stages: z.array(
    z.strictObject({
      part: z.string().min(1),
      name: z.string().min(1),
      text: z.string().min(1),
      sources: sourceNumbers,
    }),
  ),
  beats: z.array(
    z.strictObject({
      id,
      title: z.string().min(1),
      /** What happens here in a word or two, for the ruler. */
      status: z.string().min(1).max(14),
      zone: zoneSchema.shape.id,
      /** Which drawing belongs to this step. */
      state: z.string().min(1),
      /** Time since lift-off, in words. */
      time: z.string().min(1),
      /** True when `time` comes from the plan made before the flight. */
      timePlanned: z.boolean().optional(),
      /** True when `time` counts back from the landing instead. */
      beforeLanding: z.boolean().optional(),
      /** Kilometres above the ground. Left out when no trustworthy figure exists. */
      height: z.number().min(0).optional(),
      /**
       * Where the height and speed come from when they were not measured on this flight:
       * the plan made before it, a typical flight, or an average distance.
       */
      basis: z.enum(["planned", "typical", "average"]).optional(),
      /** True when the vehicle meets the air at high speed: the sky then glows. */
      hot: z.boolean().optional(),
      /** Kilometres an hour. */
      speed: z.number().min(0).optional(),
      text: z.array(z.string().min(1)).min(1),
      sources: sourceNumbers,
    }),
  ),
  /** The figures to remember, the most important one first. */
  facts: z
    .array(
      z.strictObject({
        value: z.string().min(1),
        unit: z.string().min(1),
        label: z.string().min(1),
        sources: sourceNumbers,
      }),
    )
    .length(5),
  /** How the figures were made, next to the table. */
  notes: z.array(titledText).min(1),
  noteSources: sourceNumbers,
  /** What happened after the flight. */
  next: z.array(titledText).min(1),
  nextSources: sourceNumbers,
  sources: z.array(sourceSchema).min(1),
});

/** What the pages about the three telescopes share. */
const telescopeShape = {
  /** A date at midnight when our sources do not give the time. */
  launched: z.iso.datetime(),
  title: z.string().min(1),
  intro: z.string().min(1),
  introSources: sourceNumbers,
  /** How big the whole telescope is. */
  whole: z.string().min(1),
  wholeSources: sourceNumbers,
  /** On the button to NASA's newest pictures. */
  newest: z.strictObject({
    label: z.string().min(1),
    url: z.url({ protocol: /^https$/ }),
  }),
  parts: z.array(
    z.strictObject({
      /** Matches `data-part` in the drawing. */
      part: z.string().min(1),
      name: z.string().min(1),
      text: z.string().min(1),
      sources: sourceNumbers,
    }),
  ),
  goalsTitle: z.string().min(1),
  goals: z.array(
    z.strictObject({
      value: z.string().min(1),
      label: z.string().min(1),
      sources: sourceNumbers,
    }),
  ),
  goalsNote: z.string().min(1),
  end: titledText.extend({
    name: z.string().min(1),
    link: z.strictObject({ label: z.string().min(1), url: z.url() }),
    sources: sourceNumbers,
  }),
  sources: z.array(sourceSchema).min(1),
};

/** Things that happened one after the other. */
const telescopeSteps = z
  .array(titledText.extend({ id, date: z.string().min(1), sources: sourceNumbers }))
  .max(5);

const tripSchema = titledText.extend({
  km: z.number().positive(),
  moonKm: z.number().positive(),
  arrived: z.string().min(1),
  sources: sourceNumbers,
});

/** Two pictures of the same thing, with a slider between them. */
const pairSchema = titledText.extend({
  before: z.string().min(1),
  after: z.string().min(1),
  /** The name of the slider. */
  control: z.string().min(1),
  note: z.string().min(1),
  sources: sourceNumbers,
});

/** The page about the Roman telescope. Texts may link to entries, like explanations. */
export const romanSchema = z.strictObject({
  ...telescopeShape,
  unfoldingTitle: z.string().min(1),
  unfolding: telescopeSteps,
  trip: tripSchema,
  view: titledText.extend({
    small: z.string().min(1),
    large: z.string().min(1),
    note: z.string().min(1),
    sources: sourceNumbers,
  }),
  star: titledText.extend({
    times: z.number().positive(),
    result: z.string().min(1),
    done: z.string().min(1),
    note: z.string().min(1),
    sources: sourceNumbers,
  }),
});

export const webbSchema = z.strictObject({
  ...telescopeShape,
  unfoldingTitle: z.string().min(1),
  unfolding: telescopeSteps,
  trip: tripSchema,
  cold: titledText.extend({
    /** Degrees Celsius. */
    hot: z.number(),
    cold: z.number(),
    hotLabel: z.string().min(1),
    coldLabel: z.string().min(1),
    note: z.string().min(1),
    sources: sourceNumbers,
  }),
  dust: pairSchema,
});

export const hubbleSchema = z.strictObject({
  ...telescopeShape,
  orbit: titledText.extend({
    /** How long one round takes, and how much of it is in Earth's shadow. */
    minutes: z.number().positive(),
    dark: z.number().positive(),
    note: z.string().min(1),
    sources: sourceNumbers,
  }),
  glasses: pairSchema,
  visitsTitle: z.string().min(1),
  visits: telescopeSteps,
});

/** The three telescopes next to each other. */
export const telescopesSchema = z.strictObject({
  telescopes: z.array(
    z.strictObject({
      id: z.enum(["hubble", "webb", "roman"]),
      name: z.string().min(1),
      hook: z.string().min(1),
      since: z.string().regex(/^\d{4}$/),
      /** The width of the main mirror in metres. */
      mirror: z.number().positive(),
      place: z.string().min(1),
      light: z.string().min(1),
      good: z.string().min(1),
      /** NASA's page with the newest pictures. */
      pictures: z.url({ protocol: /^https$/ }),
      sources: z.array(sourceSchema).min(1),
    }),
  ),
});

/** The pages about the eight planets, in order from the Sun. */
export const planetsSchema = z.strictObject({
  planets: z
    .array(
      z
        .strictObject({
          id,
          name: z.string().min(1),
          hook: z.string().min(1),
          title: z.string().min(1),
          intro: z.string().min(1),
          introSources: sourceNumbers,
          /** How long sunlight needs to get there, in words. */
          light: z.string().min(1),
          /** All from the planetary fact sheet of NASA, source 1. */
          figures: z.strictObject({
            /** Across the equator, in km. */
            diameter: z.number().positive(),
            /** Hours for one turn. Below zero: the other way round. */
            spin: z.number(),
            /** Hours from one sunrise to the next. */
            day: z.number().positive(),
            /** Average distance from the Sun, in millions of km. */
            distance: z.number().positive(),
            /** In Earth days. */
            year: z.number().positive(),
            tilt: z.number().min(0).max(180),
            /** Average, in degrees Celsius. */
            temperature: z.number(),
            /** Metres per second, every second. */
            gravity: z.number().positive(),
            /** Those we know of. */
            moons: z.number().int().min(0),
          }),
          /** The side you see first. */
          view: z.strictObject({ lon: z.number(), lat: z.number() }),
          size: titledText.extend({ sources: sourceNumbers }),
          day: titledText.extend({ sources: sourceNumbers }),
          inside: titledText.extend({
            /** True when our sources do not say how thick the layers are. */
            isGuess: z.boolean(),
            /** From the middle outwards. `to` is a share of the way to the surface. */
            layers: z
              .array(
                z.strictObject({
                  name: z.string().min(1),
                  to: z.number().positive().max(1),
                  colour: z.string().regex(/^#[0-9a-f]{6}$/),
                  text: z.string().min(1),
                  sources: sourceNumbers,
                }),
              )
              .min(2)
              .max(4),
          }),
          places: z
            .array(
              z.strictObject({
                name: z.string().min(1),
                latitude: z.number().min(-90).max(90),
                longitude: z.number().min(-180).max(180),
                /** What the ring on the planet points at, when that is not the name. */
                mark: z.string().min(1).optional(),
                zoom: z.number().positive(),
                text: z.string().min(1),
                show: z.enum(["night", "rings", "wide"]).optional(),
                sources: sourceNumbers,
              }),
            )
            .min(2)
            .max(3),
          visits: z
            .array(
              z.strictObject({
                date: z.string().min(1),
                name: z.string().min(1),
                text: z.string().min(1),
                sources: sourceNumbers,
              }),
            )
            .min(2),
          link: z.url({ protocol: /^https$/ }),
          sources: z.array(sourceSchema).min(1),
        })
        .refine(({ inside }) => inside.layers.at(-1)!.to === 1, {
          error: "The last layer must reach the surface",
        }),
    )
    .length(8),
});

export type Planet = z.infer<typeof planetsSchema>["planets"][number];
export type RomanStory = z.infer<typeof romanSchema>;
export type WebbStory = z.infer<typeof webbSchema>;
export type HubbleStory = z.infer<typeof hubbleSchema>;
export type TelescopeStory = RomanStory | WebbStory | HubbleStory;
export type Source = z.infer<typeof sourceSchema>;
export type Story = z.infer<typeof storySchema>;
export type Beat = Story["beats"][number];
export type Entry = z.infer<typeof entrySchema>;
export type EntryKind = Entry["kind"];

export const momentKinds = ["rockets", "people", "moon", "stations", "probes"] as const;

export const momentSchema = z.strictObject({
  id,
  date: z.iso.date(),
  kind: z.enum(momentKinds),
  /** Gets a larger picture. */
  major: z.literal(true).optional(),
  title: z.string().min(1),
  summary: z.string().min(1),
  /** Paragraphs, with links to entries as in an explanation. */
  text: z.array(z.string().min(1)).min(1),
  video: z.strictObject({
    id: z.string().regex(/^[\w-]{11}$/),
    title: z.string().min(1),
    channel: z.string().min(1),
    seconds: z.number().int().positive(),
    /** Where to start in a long broadcast, in seconds. */
    start: z.number().int().positive().optional(),
    /** Old films only have a small still on YouTube. */
    still: z.enum(["large", "small"]),
  }),
  sources: z.array(sourceSchema).min(1),
});

export type Moment = z.infer<typeof momentSchema>;

export const archiveSchema = z.strictObject({
  /** The day we checked the facts and that every film still plays. */
  checkedOn: z.iso.date(),
  moments: z.array(momentSchema).min(1),
});
