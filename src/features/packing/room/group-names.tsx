"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { Group } from "../group";
import type { HeadingKey } from "../headings";
import styles from "./room.module.css";

/** From far down in the list, to where it begins under the names. */
export function toFirst(start: HTMLElement | null) {
  if (start && start.getBoundingClientRect().top < 0) start.scrollIntoView();
}

/**
 * The groups of what is left, in one row to swipe, each with how much of it is
 * left. A tap shows that group alone, and "All" everything again. The row
 * stays in sight while the things below it scroll, and "All" also while the
 * names are swiped: it is the way back.
 */
export function GroupNames({
  start,
  groups,
  leftIn,
  shown,
  onShow,
}: {
  /** Leaves the screen when the row begins to stay at its head. */
  start: RefObject<HTMLSpanElement | null>;
  groups: Group[];
  /** How many things are left in each. */
  leftIn: ReadonlyMap<HeadingKey, number>;
  /** The one group that is shown, or null for all of them. */
  shown: HeadingKey | null;
  onShow: (key: HeadingKey | null) => void;
}) {
  const row = useRef<HTMLUListElement>(null);
  const [isOver, setOver] = useState(false);
  useEffect(() => {
    if (!start.current) return;
    // The state follows only from what is reported each time it changes. By the
    // place alone, a stop right at the edge would go unnoticed on the way back.
    // A busy page hands over several reports at once, and the last is the news.
    const watch = new IntersectionObserver((reports) => {
      const { isIntersecting, boundingClientRect } =
        reports[reports.length - 1];
      setOver(!isIntersecting && boundingClientRect.top < 0);
    });
    watch.observe(start.current);
    return () => watch.disconnect();
  }, [start]);

  // The one that is shown can be picked elsewhere, too: see `Tray`.
  useEffect(() => {
    const names = row.current;
    const name = names?.querySelector<HTMLElement>("[aria-pressed=true]");
    const beside = names && name ? names.clientWidth - name.offsetWidth : 0;
    names?.scrollTo({
      left: name && shown ? name.offsetLeft - beside / 2 : 0,
      behavior: "smooth",
    });
  }, [shown]);
  const show = (key: HeadingKey | null) => {
    onShow(key);
    toFirst(start.current);
  };

  return (
    <>
      <div className={styles.namesStart} aria-hidden>
        <span ref={start} />
      </div>
      <div
        className={styles.names}
        data-head
        data-over={isOver ? "" : undefined}
      >
        <button
          type="button"
          aria-pressed={shown === null}
          className={styles.name}
          onClick={() => show(null)}
        >
          All
        </button>
        <ul ref={row} aria-label="Groups">
          {groups.map(({ key, label }) => (
            <li key={key}>
              <button
                type="button"
                aria-pressed={shown === key}
                className={styles.name}
                onClick={() => show(key)}
              >
                {label} <span>{leftIn.get(key) ?? 0}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/**
 * What the names lie on once things go by below them. It comes first in what
 * scrolls there and shows only within that, so it appears by its place alone:
 * a quick flick is drawn before the page hears of it.
 */
export function NamesCover() {
  return (
    <div className={styles.cover} data-cover aria-hidden>
      <div />
    </div>
  );
}
