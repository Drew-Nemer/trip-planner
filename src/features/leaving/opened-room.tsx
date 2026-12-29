"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { artFor } from "@/features/packing/room/thing-art";
import type { Answer, CheckedPlace } from "./check";
import { lies, RoomPictures } from "./house";
import { MOST } from "./lay";
import styles from "./leaving.module.css";
import { PLACES } from "./places";
import { platesUnder } from "./plates";
import { layThings } from "./things";

/** What is finished rather than left behind, when it is not coming. */
const USED_UP = new Set(["toiletries", "beauty", "health"]);

/**
 * One room, large enough to see each thing in it by name. A tap on a thing
 * asks the one question: is it in the bag, or is it not coming.
 */
export function OpenedRoom({
  at,
  names,
  leavesHome,
  onAnswer,
  onClose,
}: {
  at: CheckedPlace;
  names: Map<string, string>;
  /** Leaving home, where nothing is used up yet. */
  leavesHome: boolean;
  onAnswer: (itemId: string, as: Answer) => void;
  onClose: () => void;
}) {
  const { place, things, clear } = at;
  const { label, look } = PLACES[place];
  const [pickedId, setPicked] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  // The keyboard goes into the room, and back to where it was afterwards.
  useEffect(() => {
    const from = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    return () => {
      if (from instanceof HTMLElement) from.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A panel in front of this one takes Escape for itself.
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) {
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const out = things.filter(({ answer }) => answer === "out");
  // Gone once it is answered, here or on the other phone.
  const picked = out.find(({ item }) => item.id === pickedId)?.item;
  const laid = out.length <= MOST ? layThings(place, out) : [];
  const plates = platesUnder(
    laid.map(({ thing: { item }, box }) => ({
      id: item.id,
      name: names.get(item.id) ?? item.name,
      box,
    })),
  );
  const pick = (id: string) => setPicked((now) => (now === id ? null : id));

  return (
    <section
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-label={label}
      className={styles.opened}
      data-lit={clear ? undefined : ""}
      data-picking={picked ? "" : undefined}
    >
      <div className={styles.stage}>
        <RoomPictures place={place} />
        {laid.map(({ thing: { item }, box, art }) => (
          // The name under it is the button that is read out.
          <button
            key={item.id}
            type="button"
            tabIndex={-1}
            aria-hidden
            data-picked={item.id === pickedId ? "" : undefined}
            className={`${styles.thing} ${styles.pick}`}
            style={lies(box)}
            onClick={() => pick(item.id)}
          >
            {art.picture}
          </button>
        ))}
        {plates.map(({ id, name, x, y }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === pickedId}
            data-picked={id === pickedId ? "" : undefined}
            className={styles.name}
            style={lies({ x, y, w: 0, h: 0 })}
            onClick={() => pick(id)}
          >
            {name}
          </button>
        ))}
      </div>
      {out.length > MOST && (
        <ul className={styles.many}>
          {out.map(({ item }) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.id === pickedId}
                data-picked={item.id === pickedId ? "" : undefined}
                className={`${styles.cell} ${styles.pick}`}
                onClick={() => pick(item.id)}
              >
                <span className={styles.cellPicture} aria-hidden>
                  <span>{artFor(item).picture}</span>
                </span>
                <span className={styles.cellName}>
                  {names.get(item.id) ?? item.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.openedPlate}>
        {label}
        {out.length > 0 && <span className={styles.count}>{out.length}</span>}
      </p>
      <button
        type="button"
        aria-label="Close"
        className={styles.shut}
        onClick={onClose}
      >
        <span>
          <X className="size-4.5" aria-hidden />
        </span>
      </button>
      {picked ? (
        <fieldset
          className={styles.pill}
          aria-label={names.get(picked.id) ?? picked.name}
        >
          <button type="button" onClick={() => onAnswer(picked.id, "in")}>
            In the bag
          </button>
          <button
            type="button"
            onClick={() =>
              onAnswer(
                picked.id,
                !leavesHome && USED_UP.has(picked.category)
                  ? "used_up"
                  : "left",
              )
            }
          >
            Not coming
          </button>
        </fieldset>
      ) : (
        // Where to look is worth saying while nothing else is in the way.
        out.length === 0 && !clear && <p className={styles.look}>{look}</p>
      )}
    </section>
  );
}
