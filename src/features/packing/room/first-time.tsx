"use client";

import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useEffect,
  useState,
} from "react";
import { useReducedMotion } from "@/components/kit/motion";
import { hasSeen, markSeen } from "@/features/guide/seen";
import type { PackingItem } from "@/lib/database.types";
import { Drawn } from "./drawn";
import styles from "./room.module.css";

/**
 * True the first time this is ready to be shown on this device, until ended.
 * What only a finger does is not shown to a mouse.
 */
export function useFirstTime(
  id: string,
  ready: boolean,
  { touch = false } = {},
): [first: boolean, end: () => void] {
  const [first, setFirst] = useState(false);
  useEffect(() => {
    if (!ready || hasSeen(id)) return;
    if (touch && !window.matchMedia("(pointer: coarse)").matches) return;
    markSeen(id);
    setFirst(true);
  }, [id, ready, touch]);
  return [first, useCallback(() => setFirst(false), [])];
}

/** After this the ghost has made its way twice, in milliseconds. */
const OVER = 3600;

/**
 * Shows once how a thing is slid into the bag: a ghost of the first one on the
 * shelf goes toward the bag and fades, twice. It stands in for a sentence, and
 * is gone as soon as someone touches the screen.
 */
export function SlideGhost({
  item,
  room,
  onEnd,
}: {
  item: PackingItem;
  room: RefObject<HTMLElement | null>;
  onEnd: () => void;
}) {
  const [way, setWay] = useState<CSSProperties | null>(null);
  const still = useReducedMotion();

  useEffect(() => {
    const scene = room.current;
    if (still || !scene) return;
    const from = scene
      .querySelector("[data-first] [role=img] > :first-child")
      ?.getBoundingClientRect();
    const bag = scene.querySelector("[data-bag]")?.getBoundingClientRect();
    if (!from || !bag) return;
    const across = (bag.left + bag.right - from.left - from.right) / 2;
    const down = (bag.top + bag.bottom - from.top - from.bottom) / 2;
    // On a phone the bag is above, so it goes straight up.
    const sideways = Math.abs(across) > Math.abs(down) * 1.5;
    setWay({
      left: from.left,
      top: from.top,
      width: from.width,
      height: from.height,
      "--to-x": `${sideways ? across * 0.55 : 0}px`,
      "--to-y": `${down * (sideways ? 0.55 : 0.8)}px`,
    } as CSSProperties);
    const over = window.setTimeout(onEnd, OVER);
    window.addEventListener("pointerdown", onEnd, { once: true });
    return () => {
      window.clearTimeout(over);
      window.removeEventListener("pointerdown", onEnd);
    };
  }, [room, still, onEnd]);

  if (!way) return null;
  return (
    <span aria-hidden className={styles.ghost} style={way}>
      <Drawn item={item} />
    </span>
  );
}
