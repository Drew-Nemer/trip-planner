import Image from "next/image";
import styles from "./add-panel.module.css";
import { ADDS, type Adds } from "./adding";
import lookPicture from "./pictures/add-look.webp";
import planPicture from "./pictures/add-plan.webp";
import todoPicture from "./pictures/add-to-do.webp";
import packPicture from "./pictures/add-to-pack.webp";

const PICTURES: Record<Adds, { name: string; picture: typeof planPicture }> = {
  plan: { name: "Plan", picture: planPicture },
  look: { name: "Outfit", picture: lookPicture },
  pack: { name: "To pack", picture: packPicture },
  todo: { name: "To-do", picture: todoPicture },
};

/** The four things any plus can add, as pictures to pick from. */
export function AddsRow({
  legend,
  adds,
  onPick,
}: {
  legend: string;
  /** The one that is being added, where it is one of the four. */
  adds?: Adds;
  onPick: (adds: Adds) => void;
}) {
  return (
    <fieldset className={styles.adds}>
      <legend className="sr-only">{legend}</legend>
      {ADDS.map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={adds && one === adds}
          className="press"
          onClick={() => onPick(one)}
        >
          <Image src={PICTURES[one].picture} alt="" unoptimized />
          {PICTURES[one].name}
        </button>
      ))}
    </fieldset>
  );
}
