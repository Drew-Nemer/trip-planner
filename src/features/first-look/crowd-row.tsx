"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import styles from "./scene.module.css";
import { Ground } from "./scene-page";
import { Plate } from "./stander";

/** The look of a name being typed under somebody's feet. */
export const PLATE_FIELD = styles.plateField;

/**
 * People side by side on one ground line, each a `Someone`. More of them
 * than fit is a row to swipe through.
 */
export function CrowdRow({
  count,
  apart = 150,
  stepForward = false,
  children,
}: {
  count: number;
  /** The most room each of them takes, in pixels. */
  apart?: number;
  /** Whether the one who is meant steps out of the row. */
  stepForward?: boolean;
  children: ReactNode;
}) {
  return (
    <Ground className={styles.crowd}>
      <ul
        className={styles.row}
        data-step={stepForward ? "" : undefined}
        style={{ "--count": count, "--apart": `${apart}px` } as CSSProperties}
      >
        {children}
      </ul>
    </Ground>
  );
}

/**
 * One of them, with their name under their feet. With `choice`, tapping them
 * picks them, as one of a set of radio buttons.
 */
export function Someone({
  figure,
  plate,
  choice,
  front = false,
  arrives = false,
}: {
  /** A `Stander`, or `SomeoneNew`. */
  figure: ReactNode;
  /** The name, or a field to type it in. */
  plate: ReactNode;
  choice?: ReactNode;
  front?: boolean;
  /** Has just been added, so they walk in. */
  arrives?: boolean;
}) {
  const who = useRef<HTMLElement>(null);
  // In a row too long for the screen, whoever is meant comes into sight.
  useEffect(() => {
    if (front) {
      who.current?.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }, [front]);
  const inside = (
    <>
      {choice}
      <span className={styles.feet}>{figure}</span>
      {plate}
    </>
  );
  const look = {
    className: cn(styles.one, arrives && styles.arrives),
    "data-front": front ? "" : undefined,
  };
  return choice ? (
    <li className="contents">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: `choice` is the control */}
      <label
        ref={(node) => {
          who.current = node;
        }}
        {...look}
        data-tap=""
      >
        {inside}
      </label>
    </li>
  ) : (
    <li {...look}>{inside}</li>
  );
}

/** Somebody's name on their plate, black when they are the one meant. */
export function NamePlate({
  chosen,
  children,
}: {
  chosen?: boolean;
  children: ReactNode;
}) {
  return (
    <Plate chosen={chosen}>
      <span className="as-typed truncate">{children}</span>
    </Plate>
  );
}
