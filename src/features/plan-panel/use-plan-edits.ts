"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import { tookBack } from "@/components/undone";
import { changePlan, putBackPlans } from "@/features/itinerary/change-actions";
import {
  changedWords,
  clashWith,
  type PlanBefore,
  type PlanChange,
  type PlanFields,
  settle,
  takingBack,
} from "@/features/itinerary/change-plan";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { otherStay } from "@/features/itinerary/trip-problems";
import type { KnownPlace } from "@/features/places/known";
import type { Point } from "@/features/travel/distance";
import { apartFor } from "@/features/who-goes/who-goes";
import type { Activity } from "@/lib/database.types";
import type { PanelView, TripFacts } from "./types";

/** The name words typed in one part of a plan are kept under on this phone. */
export const typedIn = (planId: string, view: PanelView) =>
  `plan-${planId} ${view} `;
/** Reads such a name back. */
export function whereTyped(part: string) {
  const [, planId, view] = /^plan-(\S+) (\S+) /.exec(part) ?? [];
  return { planId, view: view as PanelView };
}

/** False when it could not be taken back. */
export type TakeBack = () => Promise<boolean>;

type SaveNote = (
  note: string | null,
  was: string,
) => Promise<boolean | { now: string }>;

/** Saves what is typed so far. False when that did not work. */
type Commit = () => Promise<boolean>;

export type PlanEdits = {
  /** Why the last change was not made, in words to show. */
  problem: string | null;
  /**
   * Makes one change at once and saves it. False when it could not be. `at`
   * is where the map has a new address, if that is known.
   */
  change: (change: PlanChange, at?: Point) => Promise<boolean>;
  /**
   * The same for a change that is worth its own Undo: gives back what takes
   * just that one back, or null when it could not be made.
   */
  changeWithUndo: (change: PlanChange) => Promise<TakeBack | null>;
  /**
   * Saves the note. `was` is what it said when the typing began: what someone
   * else wrote there since then stays, and `now` is the note with both.
   */
  keepNote: SaveNote;
  /** Registers a field being typed in. Returns how to take it off again. */
  addDraft: (commit: Commit) => () => void;
};

/** Words that could not be saved, with the reason if it is not the signal. */
type Lost = (why: string | null) => void;

/** The changes made since the plan was opened, or since the last notice. */
type Round = {
  /** The plan as it was when they began. */
  was: Activity;
  before: PlanBefore[];
  /** Names of the stays that now end sooner. */
  ended: string[];
  /** Someone else wrote in the note as well, and both are kept. */
  bothNotes: boolean;
};

/** How a change went: what the plans were before, and the note with both. */
type Made = { before: PlanBefore; note?: string };

/** With where in the plan they are made: see `typedIn`. */
type EditsHere = PlanEdits & { here: string };

const EditsContext = createContext<EditsHere | null>(null);
export const EditsProvider = EditsContext.Provider;

export function useEdits(): EditsHere {
  const edits = useContext(EditsContext);
  if (!edits) throw new Error("Used outside an opened plan");
  return edits;
}

/**
 * Changing the opened plan. Every change shows at once and is saved as it is
 * made, so there is no Save to forget. `finish` says what changed since the
 * last time, with one Undo for all of it.
 */
export function usePlanEdits(
  activity: Activity,
  /** Every plan of the trip, to see what a moved one runs into. */
  plans: Activity[],
  trip: TripFacts,
  /** The places it can point to, from `knownPlaces`. */
  places: KnownPlace[],
) {
  const run = usePlanRun();
  const [shown, show] = useOptimistic(
    activity,
    (now, set: Partial<PlanFields>) => {
      // The server fills in the address of the stay, or of home.
      const to = places.find(({ kind }) => kind === set.goes_to);
      return { ...now, ...set, ...(to && { location: to.detail ?? to.name }) };
    },
  );
  const [, startTransition] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  const now = useRef(shown);
  const round = useRef<Round | null>(null);
  const underWay = useRef(new Set<Promise<unknown>>());
  const drafts = useRef(new Set<Commit>());
  useEffect(() => {
    now.current = shown;
  }, [shown]);

  /** Why the server did not take the last change, in words to show. */
  const refusal = useRef<string | null>(null);

  const { spaceKey, start_date, end_date, people } = trip;
  /** Null when it could not be saved. */
  const make = useCallback(
    (
      wanted: PlanChange,
      { at, noteWas }: { at?: Point; noteWas?: string } = {},
    ): Promise<Made | null> => {
      const settled = settle(now.current, wanted, { start_date, end_date });
      if (!settled.ok) {
        setProblem(settled.error);
        return Promise.resolve(null);
      }
      setProblem(null);
      refusal.current = null;
      if (Object.keys(settled.set).length === 0) {
        return Promise.resolve({ before: [] });
      }
      // A save that ends after the round does still belongs to it.
      round.current ??= {
        was: now.current,
        before: [],
        ended: [],
        bothNotes: false,
      };
      const mine = round.current;
      const was = now.current;
      // The next change may come before this one has been drawn.
      now.current = { ...was, ...settled.set };
      /**
       * React shows a failed change until every save under way is done. Tried
       * again before that it would seem to be made, and what they typed lost.
       */
      const takeBack = () => {
        const back = takingBack(now.current, settled.set, was);
        now.current = { ...now.current, ...back };
        startTransition(() => show(back));
      };
      const saving = new Promise<Made | null>((resolve) => {
        startTransition(async () => {
          show(settled.set);
          let kept: Made | null = null;
          await saved(async () => {
            const result = await changePlan(
              spaceKey,
              activity.id,
              wanted,
              at,
              noteWas,
            );
            if (result.ok) {
              mine.before.push(result.before);
              mine.ended.push(...result.ended);
              kept = result;
              const notes = result.note;
              if (notes !== undefined) {
                mine.bothNotes = true;
                now.current = { ...now.current, notes };
                startTransition(() => show({ notes }));
              }
            } else {
              refusal.current = result.error;
              setProblem(result.error);
            }
          });
          if (!kept) takeBack();
          resolve(kept);
        });
      });
      underWay.current.add(saving);
      saving.finally(() => underWay.current.delete(saving));
      return saving;
    },
    [activity.id, spaceKey, start_date, end_date, show],
  );

  const change = useCallback(
    async (wanted: PlanChange, at?: Point) =>
      (await make(wanted, { at })) !== null,
    [make],
  );

  const keepNote = useCallback<SaveNote>(
    async (notes, noteWas) => {
      const made = await make({ notes }, { noteWas });
      if (!made) return false;
      return made.note === undefined || { now: made.note };
    },
    [make],
  );

  const changeWithUndo = useCallback(
    async (wanted: PlanChange): Promise<TakeBack | null> => {
      const made = await make(wanted);
      if (!made) return null;
      const { before } = made;
      const mine = round.current;
      return () =>
        new Promise((resolve) => {
          const was = before.find(({ id }) => id === activity.id)?.was ?? {};
          now.current = { ...now.current, ...was };
          startTransition(async () => {
            show(was);
            const worked = await tookBack(() => putBackPlans(spaceKey, before));
            // Nothing is left to say about it at the end.
            if (worked && mine) {
              mine.before = mine.before.filter((one) => one !== before);
              if (mine.before.length === 0 && round.current === mine) {
                round.current = null;
              }
            }
            resolve(Boolean(worked));
          });
        });
    },
    [activity.id, make, show, spaceKey],
  );

  const addDraft = useCallback((commit: Commit) => {
    drafts.current.add(commit);
    return () => {
      drafts.current.delete(commit);
    };
  }, []);

  /** Saves whatever is still being typed. False when that did not work. */
  const flush = useCallback(async () => {
    const kept = await Promise.all([...drafts.current].map((save) => save()));
    return kept.every(Boolean);
  }, []);

  // Another app comes to the front, or the phone is put away mid-word.
  useEffect(() => {
    const leaving = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", leaving);
    return () => document.removeEventListener("visibilitychange", leaving);
  }, [flush]);

  const undo = useCallback(
    (changes: PlanBefore[]) => async () => {
      const all = changes.flat();
      if (all.length > 0) return putBackPlans(spaceKey, all);
    },
    [spaceKey],
  );

  /** Ends a round of changes: one notice for all of them, with Undo. */
  const finish = useCallback(() => {
    const over = round.current;
    if (!over) return;
    round.current = null;
    setProblem(null);
    const is = now.current;
    const waiting = [...underWay.current];
    // The stay before this one may have been cut short to make room for it.
    const others = plans.filter(({ title }) => !over.ended.includes(title));
    const apart = apartFor(people);
    const hasNewDays =
      is.day !== over.was.day || is.end_day !== over.was.end_day;
    const clash =
      clashWith(is, plans, apart) ??
      (hasNewDays ? otherStay(is, others, apart) : null);
    run(
      () =>
        changedWords(over.was, is, {
          clash: clash?.title ?? null,
          ended: over.ended,
          bothNotes: over.bothNotes,
        }),
      async () => {
        await Promise.all(waiting);
        // Each failed save has already said so.
        return over.before.length > 0;
      },
      undo(over.before),
    );
  }, [plans, people, run, undo]);

  /** One change made with one tap, with its own words and its own Undo. */
  const act = useCallback(
    (words: string, wanted: PlanChange) => {
      const kept: PlanBefore[] = [];
      run(
        words,
        async () => {
          const settled = settle(now.current, wanted, { start_date, end_date });
          if (settled.ok) show(settled.set);
          const result = await changePlan(spaceKey, activity.id, wanted);
          if (!result.ok) throw new Error(result.error);
          kept.push(result.before);
          return result.before.length > 0;
        },
        undo(kept),
      );
    },
    [activity.id, spaceKey, start_date, end_date, run, show, undo],
  );

  const edits = useMemo<PlanEdits>(
    () => ({ problem, change, changeWithUndo, keepNote, addDraft }),
    [problem, change, changeWithUndo, keepNote, addDraft],
  );
  const forget = useCallback(() => setProblem(null), []);

  /**
   * They go on, and what is still being typed is saved behind them: nobody
   * waits for a slow line, and no signal holds them here. Then it is said what
   * changed, unless they are not `done` yet, or that the words wait.
   */
  const goOn = useCallback(
    async ({ done, lost }: { done: boolean; lost: Lost }) => {
      if (await flush()) {
        if (done) finish();
        return;
      }
      forget();
      lost(refusal.current);
    },
    [flush, finish, forget],
  );
  return { shown, edits, goOn, act, forget };
}
