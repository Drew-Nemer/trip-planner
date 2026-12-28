import type { ReactNode } from "react";
import { ROOM, VIEWS } from "./pictures";
import styles from "./room.module.css";

/** What can be seen through her window. */
export type View = keyof typeof VIEWS;

const picture = (src: string) => ({ backgroundImage: `url("${src}")` });

/** The wallpaper, the floor, the window and what is outside, the curtains. */
export function Scenery({ view }: { view: View }) {
  const layer = (name: string) => `${styles.layer} ${name}`;
  return (
    <div aria-hidden>
      <div className={layer(styles.wall)} style={picture(ROOM.wall)} />
      <div className={layer(styles.floor)} style={picture(ROOM.floor)} />
      <div className={layer(styles.view)} style={picture(VIEWS[view])} />
      <div className={layer(styles.frame)} style={picture(ROOM.frame)} />
      <div
        className={layer(styles.curtain)}
        data-side="left"
        style={picture(ROOM.curtainLeft)}
      />
      <div
        className={layer(styles.curtain)}
        data-side="right"
        style={picture(ROOM.curtainRight)}
      />
      <div className={layer(styles.podium)} style={picture(ROOM.podium)} />
      <div className={layer(styles.shadow)} />
    </div>
  );
}

/**
 * The room itself: how large everything in it is, and the trip's looks beside
 * her where there is space. They stand outside the look being dressed, so
 * they stay where they are when another look steps onto the stage.
 */
export function Room({
  wardrobe,
  children,
}: {
  wardrobe?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.room}>
      {children}
      {wardrobe && <div className={styles.beside}>{wardrobe}</div>}
    </div>
  );
}

/** The room before anyone is in it, while the look is on its way. */
export function EmptyRoom({ view = "mountains" }: { view?: View }) {
  return (
    <div className={styles.room} aria-busy>
      <div className={styles.stage}>
        <Scenery view={view} />
      </div>
      {/* Keeps the window where it will be with the looks beside her. */}
      <div className={styles.beside} />
    </div>
  );
}
