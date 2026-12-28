import { ROOM } from "./pictures";
import styles from "./room.module.css";

/** The window and the quilt, behind everything on the screen. */
export function RoomPicture({ bags = false }: { bags?: boolean }) {
  return (
    <picture className={styles.room} aria-hidden>
      <source media="(min-width: 64rem)" srcSet={ROOM.wide.src} />
      <img src={bags ? ROOM.bed.src : ROOM.tall.src} alt="" draggable={false} />
    </picture>
  );
}
