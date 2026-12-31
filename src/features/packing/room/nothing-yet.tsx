"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCopyShown } from "@/features/offline/shown-copy";
import suitcase from "@/features/support/pictures/suitcase.webp";
import { keptAs, savedTime } from "@/features/support/saved-copy";
import { SCENE_BUTTON, SCENE_QUIET } from "@/features/support/scene-page";
import type { Person } from "@/lib/database.types";
import { AddBag } from "../add-bag";
import { usePacking } from "../selection";
import { StartBasics, useIdeas } from "./adding";
import styles from "./room.module.css";

/** Opens everything this trip asks for, to cross off and add at once. */
export function SeeWhatToBring() {
  const showIdeas = useIdeas();
  return (
    <button
      type="button"
      data-tour="what-to-bring"
      className={SCENE_BUTTON}
      onClick={showIdeas}
    >
      See what to bring
    </button>
  );
}

/**
 * A trip without things to pack: two short lines on the quilt and one main button,
 * as every page that is still empty. Drawn in design/supporting.
 *
 * The copy kept on this phone may be from before the list was filled. There it
 * says so, and offers nothing that would fill the list a second time.
 */
export function NothingYet({
  people,
  who,
}: {
  people: Person[];
  /** Whose basics: a person's id, `EACH_PERSON`, or null for a shared list. */
  who: string | null;
}) {
  const { bags } = usePacking();
  const copy = useCopyShown(keptAs(usePathname(), useSearchParams()));
  return (
    <div className={styles.nothing}>
      <div className="text-center">
        <h2 className="title-page text-[2.125rem]/[2.375rem] text-balance md:text-[3.25rem]/[3.5rem]">
          {copy ? "Nothing on this copy" : "Nothing to pack yet"}
        </h2>
        <p className="mx-auto mt-2 max-w-80 text-base/[1.375rem] font-semibold text-balance md:mt-3 md:max-w-md">
          {copy
            ? `Saved ${savedTime(copy)}. What was added since then shows once the line is better.`
            : "Start below, with a list from your plans and the weather."}
        </p>
      </div>
      {bags.length === 0 && (
        // biome-ignore lint/performance/noImgElement: a drawing at its own size
        <img
          src={suitcase.src}
          width={suitcase.width}
          height={suitcase.height}
          alt=""
          draggable={false}
          className={styles.waiting}
        />
      )}
      {!copy && (
        <div className={styles.ways}>
          <SeeWhatToBring />
          <div className="flex flex-wrap justify-center">
            <StartBasics who={who} className={SCENE_QUIET}>
              Just the basics
            </StartBasics>
            {bags.length === 0 && <AddBag people={people} look="quiet" />}
          </div>
        </div>
      )}
    </div>
  );
}
