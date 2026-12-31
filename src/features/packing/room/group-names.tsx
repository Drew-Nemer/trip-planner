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
  shown,
  onShow,
}: {
  /** Leaves the screen when the row begins to stay at its head. */
  start: RefObject<HTMLSpanElement | null>;
  groups: Group[];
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
    const watch = new IntersectionObserver(
      ([{ isIntersecting, boundingClientRect }]) =>
        setOver(!isIntersecting && boundingClientRect.top < 0),
    );
    watch.observe(start.current);
    return () => watch.disconnect();
  }, [start]);

  const show = (key: HeadingKey | null, left: number) => {
    onShow(key);
    toFirst(start.current);
    row.current?.scrollTo({ left, behavior: "smooth" });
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
          onClick={() => show(null, 0)}
        >
          All
        </button>
        <ul ref={row} aria-label="Groups">
          {groups.map(({ key, label, items }) => (
            <li key={key}>
              <button
                type="button"
                aria-pressed={shown === key}
                className={styles.name}
                onClick={({ currentTarget: name }) => {
                  const beside =
                    (row.current?.clientWidth ?? 0) - name.offsetWidth;
                  show(key, name.offsetLeft - beside / 2);
                }}
              >
                {label}{" "}
                <span>{items.filter((item) => !item.packed).length}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
