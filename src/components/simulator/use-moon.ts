"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { Moment } from "@/lib/simulator/events";
import type { Mission } from "@/lib/simulator/missions";
import {
  actMoon,
  helpMoon,
  type MoonAction,
  moonDue,
  moonMoment,
  type MoonState,
  nextMoon,
  startMoon,
  stepMoon,
} from "@/lib/simulator/moon";
import type { Design } from "@/lib/simulator/parts";
import type { MoonScene } from "./moon-stage";
import type { View } from "./stage";
import type { Pace, Phase } from "./use-game";
import { addWalk } from "./use-log";

/** How long the first steps take, in seconds. */
export const WALK = 27;
/** The least time the words between Earth and the Moon stay, in seconds. */
const BETWEEN = 3.6;
/** On a very slow line the landing starts without the picture, which follows later. */
const PATIENCE = 25;

/** The part of the trip that plays at the Moon. */
export const isAtMoon = (phase: Phase) =>
  phase === "arriving" || phase === "moon" || phase === "walk" || phase === "home";

interface Play {
  state: MoonState;
  moments: Moment[];
  left: number;
  /** Seconds since the landing, and since the hatch opened. */
  after: number;
  walked: number;
  waited: number;
  isSlowed: boolean;
}
const begin = (): Play => ({
  state: startMoon(),
  moments: [],
  left: 0,
  after: 0,
  walked: 0,
  waited: 0,
  isSlowed: false,
});
const look = ({ state, moments, isSlowed }: Play) => ({
  state: { ...state },
  moments: [...moments],
  isSlowed,
});

/** Runs the trip down to the Moon. As with the flight, the numbers go on without 3D. */
export function useMoon({
  phase,
  toPhase,
  design,
  canvas,
  room,
  isStill,
}: {
  phase: Phase;
  toPhase: (phase: Phase) => void;
  design: Design;
  canvas: RefObject<HTMLCanvasElement | null>;
  room: (phase: Phase) => { x: number; y: number; room: number };
  isStill: boolean;
}) {
  const isActive = isAtMoon(phase);
  const [shown, setShown] = useState(() => look(begin()));
  const [pace, setPace] = useState<Pace>(1);
  const [view, setView] = useState<View>("follow");
  const [isAuto, setAuto] = useState(false);
  const [has3d, setHas3d] = useState<boolean>();
  const [won, setWon] = useState<Mission[]>([]);
  const play = useRef<Play>(begin());
  const stage = useRef<MoonScene>(undefined);
  const isReady = useRef(false);
  const wishes = useRef({ phase, pace, view, isAuto, isStill, room, toPhase });
  useEffect(() => {
    Object.assign(wishes.current, { phase, pace, view, isAuto, isStill, room, toPhase });
  }, [phase, pace, view, isAuto, isStill, room, toPhase]);

  const note = (action: MoonAction) => {
    const { moments, state } = play.current;
    if (!moments.some(({ id }) => id === action)) {
      moments.push(moonMoment(action, state.time));
    }
  };

  // The scene of the Moon is only made once somebody flies there.
  const own = useRef(design);
  useEffect(() => {
    own.current = design;
  }, [design]);
  useEffect(() => {
    if (!isActive) return;
    const element = canvas.current;
    let isOver = false;
    let size: ResizeObserver | undefined;
    isReady.current = false;
    const fail = () => {
      if (isOver) return;
      isReady.current = true;
      setHas3d(false);
    };
    // First the black screen, then the heavy work.
    const timer = setTimeout(() => {
      void import("./moon-stage").then(({ makeMoonStage }) => {
        if (isOver || !element) return;
        const made = makeMoonStage(element, own.current);
        if (!made) return fail();
        stage.current = made;
        made.resize();
        size = new ResizeObserver(() => made.resize());
        size.observe(element);
        isReady.current = true;
        setHas3d(true);
      }, fail);
    }, 300);
    return () => {
      isOver = true;
      clearTimeout(timer);
      size?.disconnect();
      stage.current?.stop();
      stage.current = undefined;
    };
  }, [isActive, canvas]);

  useEffect(() => {
    if (!isActive) return;
    let frame = 0;
    let before = performance.now();
    let told = 0;
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      const real = Math.min(0.1, Math.max(0, (time - before) / 1000));
      before = time;
      const wish = wishes.current;
      const now = play.current;
      const { state } = now;
      let passed = 0;
      if (wish.phase === "arriving") {
        now.waited += real;
        if (now.waited > (isReady.current ? BETWEEN : PATIENCE)) {
          wish.phase = "moon";
          wish.toPhase("moon");
        }
      } else if (wish.phase === "moon" && !state.ending) {
        const { wait } = moonDue(state);
        const soon = nextMoon(state) !== undefined && wait < 3;
        let speed: number = wish.pace;
        // Close to the ground every second counts.
        if (state.part === "hover") speed = Math.min(speed, wish.isAuto ? 4 : 1);
        else if (soon && !wish.isAuto) speed = Math.min(speed, 1);
        now.isSlowed = speed < wish.pace;
        now.left += real * speed;
        while (now.left >= 0.05 && !state.ending) {
          now.left -= 0.05;
          if (wish.isAuto) {
            const action = helpMoon(state);
            if (action) note(action);
          }
          const { step } = state;
          stepMoon(state, 0.05);
          if (state.step > step) note("gate");
        }
        passed = real * speed;
        if (state.ending === "landed") {
          note("stop");
          now.moments.push({
            id: "touchdown",
            name: "Touchdown",
            time: state.time,
            note: "You stand on the Moon. Engine off, dust settles.",
          });
        }
      } else if (wish.phase === "moon") {
        now.after += real;
        passed = real;
        const isLost = state.ending !== "landed";
        if (isLost && now.after > 3.6) {
          wish.phase = "home";
          wish.toPhase("home");
        }
      } else if (wish.phase === "walk") {
        now.walked += real;
        passed = real;
        if (now.walked > WALK) {
          wish.phase = "home";
          wish.toPhase("home");
        }
      } else passed = real;
      const scene = stage.current;
      if (scene && !document.hidden) {
        const { x, y, room: size } = wish.room(wish.phase);
        scene.setRoom(x, y, size);
        // With less motion the walk is one picture of the last step.
        const isStanding = wish.phase === "home" && now.walked > 0;
        const walked =
          isStanding || (wish.isStill && now.walked > 0)
            ? Math.max(WALK, now.walked)
            : now.walked;
        scene.draw(state, passed, real, wish.view, walked);
      }
      if (time - told > 110) {
        told = time;
        setShown(look(now));
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [isActive]);

  const start = () => {
    play.current = begin();
    stage.current?.settle();
    setShown(look(play.current));
    setWon([]);
    setPace(1);
    setView("follow");
  };
  return {
    shown,
    pace,
    setPace,
    view,
    setView,
    isAuto,
    setAuto,
    has3d,
    won,
    zoom: (by: number) => stage.current?.zoom(by),
    turn: (across: number, up: number) => stage.current?.turn(across, up),
    letGo: () => stage.current?.letGo(),
    /** From Earth, or once more from orbit around the Moon. */
    start,
    again() {
      start();
      toPhase("moon");
    },
    do(action: MoonAction) {
      const { state } = play.current;
      if (nextMoon(state) !== action) return;
      actMoon(state, action);
      note(action);
      setShown(look(play.current));
    },
    /** Back or forward, and slower or faster down. From -1 to 1. */
    hold(steer: number | undefined, sink: number | undefined) {
      const { state } = play.current;
      if (steer !== undefined) state.steer = steer;
      if (sink !== undefined) state.sink = sink;
      if (steer || sink) setAuto(false);
    },
    stepOut() {
      setWon(addWalk());
      play.current.walked = isStill ? WALK : 0.001;
      stage.current?.settle();
      toPhase(isStill ? "home" : "walk");
    },
    skip() {
      play.current.walked = WALK;
      toPhase("home");
    },
  };
}

export type Moon = ReturnType<typeof useMoon>;
