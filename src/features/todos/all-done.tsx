"use client";

import { type ReactNode, useState } from "react";
import type { Scene } from "@/features/pictures/scenery";
import armchair from "@/features/pictures/standing/armchair.webp";
import coffee from "@/features/pictures/standing/coffee.webp";
import { SCENE_QUIET, ScenePage } from "@/features/support/scene-page";

const IN_WORDS =
  "one two three four five six seven eight nine ten eleven twelve".split(" ");
const inWords = (count: number) => IN_WORDS[count - 1] ?? String(count);

/**
 * The list, until every to-do on it is ticked: then a chair to sit down in,
 * and the list again on asking. It is around the list all along, so that
 * typing a new one there never loses the cursor.
 */
export function AllDone({
  over,
  count,
  scene,
  children,
}: {
  over: boolean;
  /** How many are done. */
  count: number;
  scene: Scene;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  // With something to do again, the chair is there again after it.
  if (shown && !over) setShown(false);
  if (shown || !over) return children;
  const words = inWords(count);
  return (
    <ScenePage
      inside
      scene={scene}
      objects={[
        { picture: armchair, width: 230 },
        { picture: coffee, width: 62 },
      ]}
      title="Nothing left to do"
      actions={
        <button
          type="button"
          onClick={() => setShown(true)}
          // Above the notice that offers to take the last tick back.
          className={`${SCENE_QUIET} max-md:mb-19 md:-ml-4`}
        >
          Show {count === 1 ? "it" : `the ${words}`}
        </button>
      }
    >
      {words[0].toUpperCase() + words.slice(1)} done, in case you want to look.
    </ScenePage>
  );
}
