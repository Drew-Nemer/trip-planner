"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { paceOf } from "./journey";

/** Without movement it goes from place to place, with time to read. */
const CALM_STEP = 1500;

const eased = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Where playing is: at a halt for part of the stay, or on the way. */
export type Beat = { moment: number; stayed: number };

/**
 * Plays the way from halt to halt, like a film. It pauses by itself when the
 * page goes out of sight, and starts anew once it has been to the end.
 */
export function usePlay({
  count,
  isQuick,
  calm,
  farOf,
  onBeat,
  onLeave,
  onDone,
}: {
  /** How many halts there are. */
  count: number;
  /** A whole trip has many places, so it passes them faster. */
  isQuick: boolean;
  /** This device asks for less movement. */
  calm: boolean;
  /** How far the way after a halt is, in widths of the screen. */
  farOf: (index: number) => number;
  /** With each frame. */
  onBeat: (beat: Beat) => void;
  /** They set off from a halt for the next. */
  onLeave: (index: number, ms: number) => void;
  onDone: () => void;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const frame = useRef(0);
  const told = useRef({ count, isQuick, calm, farOf, onBeat, onLeave, onDone });
  useEffect(() => {
    told.current = { count, isQuick, calm, farOf, onBeat, onLeave, onDone };
  });

  const pause = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setIsPlaying(false);
  }, []);

  const play = useCallback((from: number) => {
    cancelAnimationFrame(frame.current);
    const last = told.current.count - 1;
    if (last < 1) return;
    const starts = from > last - 0.02 ? 0 : from;
    let index = Math.floor(starts);
    // From between two places it goes on with the way it was on.
    let isGoing = starts > index;
    let begun: number | undefined;
    let from0 = starts - index;
    let pace = paceOf(0);
    const speed = told.current.isQuick ? 0.5 : 1;
    const setOff = () => {
      const { stay, go } = paceOf(told.current.farOf(index));
      pace = { stay: stay * speed, go: Math.max(350, go * speed) };
    };
    setOff();
    if (isGoing) told.current.onLeave(index, pace.go * (1 - from0));
    setIsPlaying(true);

    const step = (time: number) => {
      const { calm, onBeat, onLeave, onDone } = told.current;
      begun ??= time;
      const took = time - begun;
      if (calm) {
        const at = Math.min(
          last,
          Math.floor(starts) + Math.floor(took / CALM_STEP),
        );
        if (at !== index || took === 0) {
          index = at;
          onLeave(Math.max(0, at - 1), 0);
          onBeat({ moment: at, stayed: 0 });
        }
        if (at < last || took < (last - Math.floor(starts) + 1) * CALM_STEP) {
          frame.current = requestAnimationFrame(step);
          return;
        }
        setIsPlaying(false);
        onDone();
        return;
      }
      if (isGoing) {
        const t = Math.min(1, took / (pace.go * (1 - from0)));
        // From the middle of a way it does not start slowly again.
        const part = from0 === 0 ? eased(t) : from0 + (1 - from0) * t;
        if (t < 1) {
          onBeat({ moment: index + part, stayed: 0 });
        } else {
          index += 1;
          isGoing = false;
          from0 = 0;
          begun = time;
          setOff();
          onBeat({ moment: index, stayed: 0 });
        }
      } else {
        const stayed = Math.min(1, took / pace.stay);
        onBeat({ moment: index, stayed });
        if (stayed === 1) {
          if (index === last) {
            setIsPlaying(false);
            onDone();
            return;
          }
          isGoing = true;
          begun = time;
          onLeave(index, pace.go);
        }
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    const hide = () => document.hidden && pause();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      pause();
    };
  }, [pause]);

  return { isPlaying, play, pause };
}
