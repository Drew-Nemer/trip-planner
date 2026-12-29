"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { HoldToEdit } from "@/features/packing/room/hold-to-edit";
import type { CheckedPlace, CheckedThing } from "./check";
import styles from "./leaving.module.css";
import { ROOMS } from "./pictures";
import { isClear, PLACES, type Place } from "./places";
import { layThings } from "./things";

/** The two pictures of a room, the lit one over the dark one. */
export function RoomPictures({ place }: { place: Place }) {
  const { on, off } = ROOMS[place];
  return (
    <>
      <Image src={off} alt="" draggable={false} unoptimized loading="eager" />
      <Image
        src={on}
        alt=""
        draggable={false}
        unoptimized
        loading="eager"
        className={styles.on}
      />
    </>
  );
}

/** Where a thing lies, handed to the style sheet. */
export const lies = (box: { x: number; y: number; w: number; h: number }) =>
  ({
    "--x": box.x,
    "--y": box.y,
    "--w": box.w,
    "--h": box.h,
  }) as CSSProperties;

const isOut = ({ answer }: CheckedThing) => answer === "out";

/** "5 things there", for someone who cannot see the number or the picture. */
const howMany = (count: number) =>
  count === 0
    ? ""
    : count === 1
      ? ", 1 thing there"
      : `, ${count} things there`;

function Room({
  at,
  onTap,
  onOpen,
}: {
  at: CheckedPlace;
  onTap: () => void;
  onOpen: () => void;
}) {
  const { place, things, clear } = at;
  const { label } = PLACES[place];
  const out = things.filter(isOut);
  // With the light off its things are drawn too, unseen, so they come and go
  // with the light instead of a moment before it.
  const laid = layThings(place, clear ? things : out);
  return (
    <div
      className={styles.room}
      style={{ gridArea: place }}
      data-lit={clear ? undefined : ""}
    >
      <HoldToEdit className={styles.face} onEdit={onOpen}>
        <button
          type="button"
          aria-pressed={clear}
          aria-label={`${isClear(place)}${howMany(out.length)}`}
          onClick={onTap}
        >
          <span className={styles.stage}>
            <RoomPictures place={place} />
            <span className={styles.on} aria-hidden>
              {laid.map(({ thing, box, art }) => (
                <span
                  key={thing.item.id}
                  className={styles.thing}
                  style={lies(box)}
                >
                  {art.picture}
                </span>
              ))}
            </span>
          </span>
        </button>
      </HoldToEdit>
      <button
        type="button"
        className={styles.plate}
        aria-haspopup="dialog"
        aria-label={`Open ${label}`}
        onClick={onOpen}
      >
        {label}
        {out.length > 0 && <span className={styles.count}>{out.length}</span>}
      </button>
    </div>
  );
}

/** Two ends that keep their shape and a middle as long as it takes. */
function Roof({ snow }: { snow: boolean }) {
  const end = (
    <svg viewBox="0 0 56 30" preserveAspectRatio="none" aria-hidden="true">
      <path d="M57 0H30Q22 0 17 5L3 20Q-2 28 5 29L57 30Z" fill="var(--edge)" />
      <path d="M57 3H31Q24 3 20 7L7 21Q4 25 9 25L57 25Z" fill="var(--top)" />
    </svg>
  );
  return (
    <div className={styles.roof} data-snow={snow ? "" : undefined} aria-hidden>
      {end}
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0H100V30H0Z" fill="var(--edge)" />
        <path d="M0 3H100V25H0Z" fill="var(--top)" />
      </svg>
      {end}
    </div>
  );
}

/**
 * The place they are leaving, cut open: a light on in every room that still
 * needs a look. A tap puts the light out, and what lies there is in the bag.
 */
export function House({
  places,
  snow,
  busy,
  onTap,
  onOpen,
  children,
}: {
  places: CheckedPlace[];
  snow: boolean;
  /** One of its rooms is open in front of it. */
  busy: boolean;
  onTap: (place: Place) => void;
  onOpen: (place: Place) => void;
  /** The opened room. */
  children?: ReactNode;
}) {
  return (
    <div className={styles.place}>
      <Roof snow={snow} />
      <div className={styles.frame} inert={busy}>
        {places.map((at) => (
          <Room
            key={at.place}
            at={at}
            onTap={() => onTap(at.place)}
            onOpen={() => onOpen(at.place)}
          />
        ))}
      </div>
      {children}
    </div>
  );
}

/** The house with every light off, for while it is on its way. */
export function DarkHouse() {
  return (
    <div className={styles.place} aria-hidden>
      <Roof snow={false} />
      <div className={styles.frame}>
        {(Object.keys(PLACES) as Place[]).map((place) => (
          <div key={place} className={styles.room} style={{ gridArea: place }}>
            <div className={`${styles.face} ${styles.dark}`}>
              <span className={styles.stage}>
                <Image
                  src={ROOMS[place].off}
                  alt=""
                  unoptimized
                  loading="eager"
                />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
