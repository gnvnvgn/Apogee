"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import {
  act,
  type Action,
  advise,
  adviseAction,
  advisePush,
  airAt,
  dueIn,
  type FlightState,
  isDue,
  isSpent,
  pathOf,
  read,
  type Reading,
  start,
  step,
} from "@/lib/simulator/flight";
import {
  landingMoment,
  type Moment,
  startWatch,
  watchFlight,
} from "@/lib/simulator/events";
import {
  actLanding,
  adviseSteer,
  guideSteer,
  helpLanding,
  type LandingAction,
  landingDue,
  type LandingState,
  nextLanding,
  predict,
  speedOf,
  startLanding,
  stepLanding,
  windOn,
} from "@/lib/simulator/landing";
import type { Mission } from "@/lib/simulator/missions";
import { type CargoId, cargos, type Design, type Rocket } from "@/lib/simulator/parts";
import type { PartId } from "./ship";
import type { Hour } from "./sky";
import type { Return, Stage, View } from "./stage";
import { addLanding, addTrip } from "./use-log";

export type Pace = 0 | 1 | 4 | 10;
/** `show` is the cargo that unfolds, and `landing` the way back of the main stage. */
export type Phase =
  | "build"
  | "flight"
  | "show"
  | "over"
  | "landing"
  | "landed"
  /** Out of the orbit around Earth, then black, and at the Moon. See `use-moon.ts`. */
  | "leaving"
  | "arriving"
  | "moon"
  | "walk"
  | "home";

const atMoon: readonly Phase[] = ["arriving", "moon", "walk", "home"];
/** How long the last push at Earth takes before the screen is black, in seconds. */
const LEAVING = 5;

/** How long the cargo has the screen to itself, in seconds. */
export const SHOW = 12.5;

export interface Back {
  state: LandingState;
  /** Where it comes down when nobody steers, in metres past the ship. */
  off: number;
  moments: Moment[];
  /** Where the player steers to, from -1 to 1. */
  wish: number;
}

export interface Shown {
  rocket: Rocket;
  state: FlightState;
  now: Reading;
  advice: number;
  /** The way so far: distance and height in km. */
  trail: [number, number][];
  /** What happened so far. */
  moments: Moment[];
  /** The way back of the main stage, once that has begun. */
  back?: Back;
  /** Time goes slower than you chose, because you have to do something now. */
  isSlowed: boolean;
}

interface Play {
  design: Design;
  rocket: Rocket;
  state: FlightState;
  trail: [number, number][];
  watch: ReturnType<typeof startWatch>;
  hadHelp: boolean;
  isSlowed: boolean;
  back?: Back;
}

const begin = (design: Design): Play => ({
  ...start(design),
  design,
  trail: [],
  watch: startWatch(),
  hadHelp: false,
  isSlowed: false,
});

const look = ({ rocket, state, trail, watch, back, isSlowed }: Play): Shown => ({
  rocket,
  state: { ...state, fuel: [...state.fuel] },
  now: read(rocket, state),
  advice: advise(rocket, state),
  trail: [...trail],
  moments: [...watch.moments],
  isSlowed,
  back: back && { ...back, state: { ...back.state }, moments: [...back.moments] },
});

/** The way back in the words of the flight, so that one picture can show both. */
function asFlight({ rocket, state }: Play, { state: back }: Back) {
  const { density, pressure } = airAt(Math.max(0, back.height));
  const speed = speedOf(back);
  const ending =
    back.ending === "landed"
      ? undefined
      : back.ending === "burnt"
        ? ("broken" as const)
        : back.ending && ("crash" as const);
  const flight: FlightState = {
    ...state,
    time: back.time,
    tilt: back.tilt,
    throttle: back.throttle,
    stage: 0,
    isBurning: back.engines > 0,
    hasNose: true,
    hasBoosters: Boolean(rocket.boosters),
    wait: 0,
    ending,
  };
  const now: Reading = {
    ...read(rocket, state),
    height: back.height,
    distance: back.distance,
    climb: back.climb,
    speed,
    air: Math.min(1, density / 1.225),
    wind: windOn(back),
    thrust: back.engines ? 1 : 0,
    mass: 30_000,
  };
  const picture: Return = {
    height: back.height,
    ship: back.ship - back.distance,
    engines: back.engines,
    fins: back.fins,
    legs: back.legs,
    steer: back.steer,
    burnt: back.step < 3 ? 0 : Math.min(1, back.step > 3 ? 1 : back.since / 14),
    ending: back.ending,
  };
  return { flight, now, picture, pressure };
}

/** Runs the flight. The numbers go on without 3D; the picture is only one way to see them. */
export function useGame(
  first: Design,
  canvas: RefObject<HTMLCanvasElement | null>,
  room: (phase: Phase) => { x: number; y: number; room: number },
  isStill: boolean,
) {
  const [design, setDesign] = useState(first);
  const [phase, setPhase] = useState<Phase>("build");
  const [shown, setShown] = useState<Shown>(() => look(begin(first)));
  const [pace, setPace] = useState<Pace>(1);
  const [view, setView] = useState<View>("follow");
  const [isAuto, setAuto] = useState(false);
  const [has3d, setHas3d] = useState<boolean>();
  const [hour, setHour] = useState<Hour>("evening");
  const [isApart, setApart] = useState(false);
  const [part, setPart] = useState<PartId>();
  /** The challenges that the last flight completed. */
  const [won, setWon] = useState<Mission[]>([]);
  const game = useRef(begin(first));
  /** Labels in the page that follow a part of the rocket. */
  const labels = useRef(new Map<PartId, HTMLElement>());
  const stage = useRef<Stage>(undefined);
  /** Small pictures of the cargo, made by the same 3D code. */
  const [photos, setPhotos] = useState<Partial<Record<CargoId, string>>>({});
  const skips = useRef(false);
  /** What the loop reads: the wishes of the player, without starting over. */
  const wishes = useRef({
    phase,
    pace,
    view,
    isAuto,
    isStill,
    room,
    hour,
    isDirty: true,
  });

  useEffect(() => {
    Object.assign(wishes.current, { phase, pace, view, isAuto, isStill, room, hour });
    stage.current?.setHour(hour);
    wishes.current.isDirty = true;
  }, [phase, pace, view, isAuto, isStill, room, hour]);

  const prepare = useCallback((next: Design) => {
    game.current = begin(next);
    setShown(look(game.current));
    stage.current?.setDesign(next);
    wishes.current.isDirty = true;
  }, []);

  useEffect(() => {
    let frame = 0;
    let before = performance.now();
    let told = 0;
    let left = 0;
    let after = 0;
    let looked = 0;

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      const real = Math.min(0.1, Math.max(0, (time - before) / 1000));
      before = time;
      const wish = wishes.current;
      if (atMoon.includes(wish.phase)) return;
      const play = game.current;
      const { rocket, state, trail, watch } = play;
      const isFlying = wish.phase === "flight";
      let passed = 0;
      if (isFlying && state.isLit && !state.ending) {
        // The countdown and the lift-off always run at their own pace.
        let speed = state.time < 8 ? Math.min(wish.pace, 1) : wish.pace;
        // Time slows down when something has to be done by hand.
        const soon = dueIn(rocket, state);
        const isNear = isDue(rocket, state) || (soon !== undefined && soon < 3);
        if (!wish.isAuto && isNear) speed = Math.min(speed, 1);
        play.isSlowed = speed < wish.pace;
        left += real * speed;
        while (left >= 0.05 && !state.ending) {
          left -= 0.05;
          if (wish.isAuto) {
            play.hadHelp = true;
            state.course = advise(rocket, state);
            state.throttle = advisePush(rocket, state);
            const action = adviseAction(rocket, state);
            if (action) act(rocket, state, action);
          }
          step(rocket, state, 0.05);
          watchFlight(watch, rocket, state, read(rocket, state), play.design.cargo);
          if (isSpent(rocket, state) && !state.ending) {
            const { high } = pathOf(state.x, state.y, state.vx, state.vy);
            state.top = Math.max(state.top, high);
            state.ending = "short";
          }
        }
        passed = real * speed;
        const now = read(rocket, state);
        const [distance, height] = [now.distance / 1000, now.height / 1000];
        const last = trail.at(-1);
        if (!last || Math.hypot(distance - last[0], (height - last[1]) * 4) > 4) {
          trail.push([distance, height]);
        }
      }
      const { back } = play;
      if (wish.phase === "landing" && back && !back.state.ending) {
        const { state: way } = back;
        const { wait } = landingDue(rocket, way);
        // Time goes as fast as you chose. Only for a button you press yourself it slows down.
        const isNear = !wish.isAuto && nextLanding(way) !== undefined && wait < 2.5;
        const speed = isNear ? Math.min(wish.pace, 1) : wish.pace;
        play.isSlowed = speed < wish.pace;
        left += real * speed;
        while (left >= 0.05 && !way.ending) {
          left -= 0.05;
          if (wish.isAuto) {
            const { step: done } = way;
            helpLanding(rocket, way);
            if (way.step > done) {
              const name = nextLanding({ ...way, step: done, ending: undefined });
              if (name) back.moments.push(landingMoment(name, way.time));
            }
            way.steer = adviseSteer(way, back.off + way.ship);
          } else way.steer = guideSteer(way, back.off, back.wish);
          stepLanding(rocket, way, 0.05);
        }
        if (time - looked > 160 / Math.max(1, wish.pace / 2)) {
          looked = time;
          back.off = predict(rocket, way) - way.ship;
        }
        if (way.ending === "landed") {
          back.moments.push({
            id: "touchdown",
            name: "Touchdown",
            time: way.time,
            note: "The booster stands on the deck, ready to fly again.",
          });
        }
        passed = real * speed;
      }
      if (wish.phase === "landing" && back?.state.ending) {
        after += real;
        passed = real;
        if (after > 3.4) {
          wish.phase = "landed";
          setWon(back.state.ending === "landed" ? addLanding() : []);
          setShown(look(play));
          setPhase("landed");
        }
      } else if (back) {
        if (wish.phase === "landing") after = 0;
        else passed = real;
      } else if (state.ending) {
        after += real;
        passed = after < 60 ? real : 0;
        // First let the player see what happens.
        const isUp = state.ending === "orbit";
        if (wish.phase === "flight" && after > (isUp ? 0.3 : 2.6)) {
          const isMoonTrip = isUp && play.design.cargo === "moonship";
          wish.phase = isMoonTrip ? "leaving" : isUp && !wish.isStill ? "show" : "over";
          setShown(look(play));
          setWon(addTrip(play));
          setPhase(wish.phase);
        }
        if (wish.phase === "leaving" && after > (wish.isStill ? 1.2 : LEAVING)) {
          wish.phase = "arriving";
          setPhase("arriving");
        }
        if (wish.phase === "show" && (after > SHOW || skips.current)) {
          wish.phase = "over";
          setPhase("over");
        }
      } else after = 0;

      const isResting = wish.phase === "build" && wish.isStill;
      if (stage.current && !document.hidden && (!isResting || wish.isDirty)) {
        const { x, y, room: size } = wish.room(wish.phase);
        stage.current.setRoom(x, y, size);
        stage.current.setBuilding(wish.phase === "build");
        const isBack = Boolean(back);
        const trip = back && asFlight(play, back);
        // In between two steps the picture glides on.
        const now = trip?.now ?? read(rocket, state);
        if (back && !back.state.ending) {
          now.height += now.climb * left;
          trip!.picture.height += now.climb * left;
          now.distance += back.state.along * left;
          trip!.picture.ship -= back.state.along * left;
        } else if (isFlying && state.hasLeft && !state.ending) {
          now.height += now.climb * left;
          now.distance += Math.sin((now.path * Math.PI) / 180) * now.speed * left;
        }
        stage.current.draw(
          trip?.flight ?? state,
          now,
          passed,
          real,
          wish.view,
          !wish.isStill && (wish.phase === "build" || wish.phase === "landed"),
          wish.isStill,
          isBack ? 0 : wish.isStill ? Math.max(20, after) : after,
          trip?.picture,
        );
        wish.isDirty = false;
        for (const [id, label] of labels.current) {
          const at = stage.current.spot(id);
          label.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
        }
      }
      if ((isFlying || wish.phase === "landing") && time - told > 110) {
        told = time;
        setShown(look(play));
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let isOver = false;
    let size: ResizeObserver | undefined;
    const fail = () => {
      if (!isOver) setHas3d(false);
    };
    void import("./stage").then(({ makeStage }) => {
      if (isOver) return;
      const made = makeStage(element, () => {
        wishes.current.isDirty = true;
      });
      if (!made) return fail();
      stage.current = made;
      made.resize();
      made.setDesign(game.current.design);
      size = new ResizeObserver(() => {
        made.resize();
        wishes.current.isDirty = true;
      });
      size.observe(element);
      made.setHour(wishes.current.hour);
      setHas3d(true);
      // One at a time, so that the page stays smooth.
      const ids = Object.keys(cargos) as CargoId[];
      const next = () => {
        const id = ids.shift();
        if (!id || isOver) return;
        const photo = wishes.current.phase === "build" ? made.portrait(id) : undefined;
        if (photo) setPhotos((all) => ({ ...all, [id]: photo }));
        else ids.push(id);
        setTimeout(next, photo ? 220 : 1_500);
      };
      setTimeout(next, 900);
    }, fail);
    return () => {
      isOver = true;
      size?.disconnect();
      stage.current?.stop();
      stage.current = undefined;
    };
  }, [canvas]);

  const tell = () => {
    wishes.current.isDirty = true;
    setShown(look(game.current));
  };

  return {
    design,
    choose(next: Design) {
      setDesign(next);
      prepare(next);
    },
    phase,
    toPhase: setPhase,
    shown,
    pace,
    setPace,
    view,
    setView,
    isAuto,
    setAuto,
    has3d,
    do(action: Action) {
      const { rocket, state, watch, design: own } = game.current;
      act(rocket, state, action);
      watchFlight(watch, rocket, state, read(rocket, state), own.cargo);
      tell();
    },
    photos,
    skip() {
      skips.current = true;
    },
    /** Goes back to the moment the main stage was let go. */
    comeBack() {
      const play = game.current;
      const { dropped } = play.state;
      if (!dropped || !play.rocket.reserve) return;
      const back = startLanding(play.rocket, dropped);
      play.back = {
        state: back,
        off: predict(play.rocket, back) - back.ship,
        moments: [],
        wish: 0,
      };
      stage.current?.setReturn(play.design);
      setWon([]);
      setPace(10);
      setView("follow");
      setShown(look(play));
      setPhase("landing");
    },
    doLanding(action: LandingAction) {
      const { back } = game.current;
      if (!back || nextLanding(back.state) !== action) return;
      actLanding(back.state, action);
      back.moments.push(landingMoment(action, back.state.time));
      tell();
    },
    /** From -1, back to the west, to 1, further to the east. */
    aim(steer: number) {
      const { back } = game.current;
      if (!back) return;
      back.wish = steer;
      if (steer) setAuto(false);
      tell();
    },
    steer(course: number) {
      game.current.state.course = Math.round(Math.min(120, Math.max(0, course)));
      setAuto(false);
      tell();
    },
    /** A little more or less than it is now, however fast the presses follow each other. */
    nudge(by: number) {
      this.steer(game.current.state.course + by);
    },
    push(throttle: number) {
      game.current.state.throttle = throttle;
      tell();
    },
    hour,
    setHour,
    isApart,
    toggleApart() {
      stage.current?.setApart(!isApart);
      setApart(!isApart);
    },
    part,
    choosePart(next: PartId | undefined) {
      stage.current?.choose(next);
      setPart(next);
    },
    won,
    zoom: (by: number) => stage.current?.zoom(by),
    pick: (x: number, y: number) => stage.current?.pick(x, y),
    /** Lets an element of the page follow a part of the rocket. */
    follow: (id: PartId) => (element: HTMLElement | null) => {
      if (element) labels.current.set(id, element);
      else labels.current.delete(id);
      wishes.current.isDirty = true;
    },
    launch() {
      // It already stands on the pad, unless this is a second try.
      if (game.current.state.isLit) prepare(design);
      stage.current?.setApart(false);
      setApart(false);
      setWon([]);
      skips.current = false;
      setPace(1);
      setView("follow");
      setPhase("flight");
    },
    /** Straight back to the pad, with the same rocket or to build another. */
    back() {
      prepare(design);
      setView("follow");
      setPhase("build");
    },
    turn: (across: number, up: number) => {
      stage.current?.turn(across, up);
      wishes.current.isDirty = true;
    },
    letGo: () => stage.current?.letGo(),
  };
}

export type Game = ReturnType<typeof useGame>;
