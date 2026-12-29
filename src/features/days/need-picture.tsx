import { ListTodo } from "lucide-react";
import Image from "next/image";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { PiecePicture } from "@/features/outfits/croquis/piece-picture";
import { PhotoInstead } from "@/features/photos/own-photos";
import { OBJECTS } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import { conditionFor } from "@/features/weather/conditions";
import type { Activity } from "@/lib/database.types";
import type { NeedPicture as Picture } from "./needs";
import styles from "./needs.module.css";

const THINGS = {
  clock: OBJECTS.wake,
  suitcase: OBJECTS.suitcase,
  signpost: OBJECTS.tour,
};

const drawingOf = (plan: Pick<Activity, "title" | "category">) => {
  // A pin only says that nobody knows what it is about.
  const subjects = planPictures(plan).filter((one) => one !== "place");
  return pickPicture(subjects, OBJECTS);
};

function Drawing({ of }: { of: typeof OBJECTS.place }) {
  return (
    <Image
      src={of}
      alt=""
      unoptimized
      draggable={false}
      className={styles.drawing}
    />
  );
}

/** What a card is about, as a picture. The words beside it say the same. */
export function NeedPicture({ picture }: { picture: Picture }) {
  switch (picture.of) {
    case "piece": {
      const { name, slot, look } = picture.piece;
      const Icon = iconFor(name, SLOT_ICONS[slot]);
      return (
        <PiecePicture
          name={name}
          slot={slot}
          changes={look}
          size={76}
          className={styles.drawing}
          fallback={<Icon className={styles.icon} strokeWidth={1.5} />}
        />
      );
    }
    case "plan":
      return (
        <PhotoInstead planId={picture.plan.id} className={styles.photo}>
          <Drawing of={drawingOf(picture.plan) ?? OBJECTS.place} />
        </PhotoInstead>
      );
    case "thing":
      return <Drawing of={THINGS[picture.thing]} />;
    case "todo": {
      const drawing = drawingOf({ title: picture.title, category: "other" });
      return drawing ? (
        <Drawing of={drawing} />
      ) : (
        <ListTodo className={styles.icon} strokeWidth={1.5} />
      );
    }
    case "weather": {
      const { icon: Icon } = conditionFor(picture.code);
      return <Icon className={styles.icon} strokeWidth={1.5} />;
    }
  }
}
