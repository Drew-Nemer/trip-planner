"use client";

import { useEffect, useRef, useState } from "react";
import type { Group } from "../group";
import type { HeadingKey } from "../headings";
import styles from "./room.module.css";

/**
 * The groups of what is left, in one row to swipe, each with how much of it is
 * left. A tap shows that group alone, and "All" everything again. The row
 * stays in sight while the things below it scroll, and "All" also while the
 * names are swiped: it is the way back.
 */
export function GroupNames({
  groups,
  shown,
  onShow,
}: {
  groups: Group[];
  /** The one group that is shown, or null for all of them. */
  shown: HeadingKey | null;
  onShow: (key: HeadingKey | null) => void;
}) {
  const start = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const [isOver, setOver] = useState(false);
  useEffect(() => {
    if (!start.current) return;
    const watch = new IntersectionObserver(([{ boundingClientRect }]) =>
      setOver(boundingClientRect.top < 0),
    );
    watch.observe(start.current);
    return () => watch.disconnect();
  }, []);

  const show = (key: HeadingKey | null, left: number) => {
    onShow(key);
    // From far down in the long list, the short one begins under the row.
    if (isOver) start.current?.scrollIntoView();
    row.current?.scrollTo({ left, behavior: "smooth" });
  };

  return (
    <>
      <div className={styles.namesStart} aria-hidden>
        <span ref={start} />
      </div>
      <div className={styles.names} data-over={isOver ? "" : undefined}>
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
