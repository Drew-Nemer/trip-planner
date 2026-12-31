"use client";

import { Undo2, X } from "lucide-react";
import Image from "next/image";
import { type ReactNode, useRef, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import {
  type Before,
  needsTime,
  standsAt,
} from "@/features/add-plan/ask-first";
import type { Around } from "@/features/add-plan/day-in-line";
import type { Picks } from "@/features/add-plan/draft";
import { PartAnswers, StayAnswers } from "@/features/add-plan/first-question";
import { BagChip, type Named, WhoChip } from "@/features/add-plan/other-chips";
import todoPicture from "@/features/add-plan/pictures/add-to-do.webp";
import { PlanChips } from "@/features/add-plan/plan-chips";
import type { Saved } from "@/features/add-plan/way";
import { guessCategory } from "@/features/packing/categories";
import { Drawn } from "@/features/packing/room/drawn";
import { planObject } from "@/features/plan-panel/track";
import type { Hearing } from "./actions";
import {
  answered,
  asksDay,
  asksIfNew,
  headingAbove,
  isOpen,
  leftToSay,
  picked,
  type Row,
  rowsOf,
  stepOf,
  withStep,
} from "./rows";
import { saveTold } from "./save-told";
import type { Step } from "./steps";
import { PickToldPlace, type Places, ToldPlace } from "./told-place";
import { answerFor, isUnclear, savedWords, wordsFor } from "./words";

const PROBLEM = "text-[#a3260f]";
const isAsking = (row: Row) => !row.isLeftOut && isOpen(row);

/** A few plans of one day that are not each at an hour of their own. */
function canBeOne(rows: Row[]): boolean {
  if (rows.length < 2 || rows.length > 3) return false;
  const drafts = rows.map((row) => {
    const step = stepOf(row);
    return step?.do === "plan" ? step.draft : null;
  });
  const timed = drafts.filter((one) => one?.when && "at" in one.when);
  return (
    timed.length < 2 &&
    drafts.every((one) => one !== null && one.day === drafts[0]?.day)
  );
}

/** What a row is about, drawn: the plan's object, the thing, or the to-do. */
function pictureOf(step: Step): ReactNode {
  const picture = (() => {
    switch (step.do) {
      case "plan":
        return planObject({
          ...step.draft,
          travel_mode: step.draft.travelMode,
        });
      case "change":
        return planObject(step.now);
      case "drop":
      case "reach":
        return planObject(step.plan);
      case "todo":
        return todoPicture;
      default:
        return null;
    }
  })();
  if (picture) {
    return (
      <Image
        src={picture}
        alt=""
        unoptimized
        className="size-12 object-contain"
      />
    );
  }
  const drawnAs = (name: string, category = guessCategory(name)) => (
    <Drawn item={{ name, category, look: null, slot: null }} />
  );
  if (step.do === "pack") return drawnAs(step.name, step.group);
  if (step.do === "amount") return <Drawn item={step.item} />;
  if (step.do === "restyle") {
    const { item, name, look } = step;
    return <Drawn item={{ ...item, name, look }} />;
  }
  if (step.do === "wear") {
    const piece = step.on[0] ?? (step.made.length === 0 && step.off[0]);
    return piece ? <Drawn item={piece} /> : drawnAs(step.made[0]);
  }
  return "items" in step ? <Drawn item={step.items[0]} /> : null;
}

const saveWords = (kept: number, all: number, open: number) => {
  if (open > 0)
    return open === 1 ? "1 question left" : `${open} questions left`;
  if (kept === 0 || all === 1) return "Save";
  if (kept < all) return `Save ${kept}`;
  return all === 2 ? "Save both" : `Save all ${all}`;
};

/**
 * Everything she told, one row for each thing, to look over before any of it
 * is saved. What could be two things asks which. A tap on a new plan opens
 * its day and time, and one that is left out stays where it is, so a second
 * quick tap can't leave out the next.
 */
export function CheckList({
  hearing,
  around,
  people,
  bags,
  onSending,
  onSaved,
  onAsOne,
  onLeave,
  ...places
}: Places & {
  hearing: Hearing;
  around: Around;
  people: Named[];
  bags: Named[];
  /** For a slow line: the panel may be closed before this is saved. */
  onSending: () => (worked: boolean) => void;
  /** With what was not understood, which stays in the line. */
  onSaved: (did: Saved, left: string, last: Before | null) => void;
  /** It was one plan after all, which is saved as it was said. */
  onAsOne?: () => void;
  /** Back to the line, as it was. */
  onLeave: () => void;
}) {
  const { spaceKey, tripId } = places;
  const { rest, leg } = hearing;
  const [rows, setRows] = useState(() => rowsOf(hearing.heard));
  /** The row that shows its choices, and the one that asks for a place. */
  const [opened, setOpened] = useState<number | null>(null);
  const [placing, setPlacing] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** A try to save it got no answer, so it may be there after all. */
  const [isUnsure, setUnsure] = useState(false);
  const [isSaving, startSaving] = useTransition();

  const kept = rows.filter(({ isLeftOut }) => !isLeftOut);
  const steps = kept.flatMap((row) => stepOf(row) ?? []);
  const questions = rows.filter(isAsking).length;
  const list = useRef<HTMLUListElement>(null);

  const change = (at: number, to: (row: Row) => Row) => {
    setProblem(null);
    setRows((now) => now.map((row, i) => (i === at ? to(row) : row)));
  };
  const pick = (at: number, next: Picks) =>
    change(at, (row) => {
      const step = stepOf(row);
      return step?.do === "plan"
        ? withStep(row, picked(step, next, around))
        : row;
    });

  const save = () =>
    startSaving(async () => {
      const made: { did: Awaited<ReturnType<typeof saveTold>> | null } = {
        did: null,
      };
      const end = onSending();
      const worked = await saved(async () => {
        made.did = await saveTold({ spaceKey, tripId }, steps, leg);
      });
      end(worked);
      if (!worked || !made.did) return setUnsure(!worked);
      if ("error" in made.did) return setProblem(made.did.error);
      const words = savedWords(steps, people);
      const last = steps.flatMap((one) =>
        one.do === "plan" && one.draft.day
          ? { day: one.draft.day, at: standsAt(one.draft.when) }
          : [],
      );
      const { undo, stay } = made.did;
      const did = { words, undo, stay };
      onSaved(did, leftToSay(rest), last.at(-1) ?? null);
    });

  const asking = placing === null ? null : stepOf(rows[placing]);
  if (placing !== null && asking?.do === "plan") {
    return (
      <PickToldPlace
        {...places}
        draft={asking.draft}
        near={asking.draft.day ?? around.near}
        onPick={(place) => {
          pick(placing, { place });
          setPlacing(null);
        }}
        onBack={() => setPlacing(null)}
      />
    );
  }

  return (
    <>
      <div className="flex shrink-0 items-start justify-between gap-3 pt-1 pl-1.5">
        <div className="min-w-0">
          <h2 className="as-typed font-display text-2xl leading-8 italic">
            Is this right?
          </h2>
          <p className="as-typed text-sm font-semibold text-muted-foreground">
            {isUnsure ? "This may not be saved yet" : "Nothing is saved yet"}
          </p>
        </div>
        <button
          type="button"
          aria-label="Back to what you typed, without saving"
          onClick={onLeave}
          className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-secondary"
        >
          <X className="size-5" strokeWidth={2.2} aria-hidden />
        </button>
      </div>
      <ul ref={list} className="flex flex-col gap-2">
        {rows.map((row, at) => (
          <ToldRow
            // biome-ignore lint/suspicious/noArrayIndexKey: two can read the same, and none ever moves
            key={at}
            row={row}
            heading={headingAbove(rows, at)}
            days={around.days}
            people={people}
            bags={bags}
            isOpened={opened === at}
            onOpen={() => setOpened(opened === at ? null : at)}
            onLeaveOut={() =>
              change(at, (one) => ({ ...one, isLeftOut: !one.isLeftOut }))
            }
            onAnswer={(one) => {
              setProblem(null);
              setRows((now) => answered(now, at, one));
              setOpened(null);
            }}
            onPick={(next) => pick(at, next)}
            onStep={(step) => change(at, (now) => withStep(now, step))}
          >
            {(step) => (
              <ToldPlace
                {...places}
                draft={step.draft}
                near={step.draft.day ?? around.near}
                isShown={opened === at}
                onTake={(place) => pick(at, { place })}
                onOpen={() => setPlacing(at)}
              />
            )}
          </ToldRow>
        ))}
      </ul>
      {rest.length > 0 && (
        <ul className="flex flex-col gap-1 px-1.5 text-sm">
          {rest.map(({ said, why, isQuestion, isSo }, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: none ever moves
            <li key={at} className="as-typed wrap-anywhere">
              <span
                className={isQuestion && isSo ? undefined : "font-semibold"}
              >
                “{said}”
              </span>{" "}
              <span
                className={
                  isQuestion && isSo
                    ? "block text-base font-semibold whitespace-pre-line"
                    : "text-muted-foreground"
                }
              >
                {why ?? "Not clear, so it stays in the line."}
              </span>
            </li>
          ))}
        </ul>
      )}
      {onAsOne && canBeOne(rows) && (
        <button
          type="button"
          onClick={onAsOne}
          className="press min-h-11 shrink-0 cursor-pointer rounded-2xl border border-foreground/20 bg-glass-strong px-3.5 text-[0.95rem] font-bold hover:border-foreground/40"
        >
          Keep as one plan
        </button>
      )}
      {problem && (
        <p role="alert" className="as-typed px-1.5 text-sm text-clay">
          {problem} Nothing was saved.
        </p>
      )}
      <button
        type="button"
        disabled={isSaving || kept.length === 0}
        onClick={() => {
          if (questions === 0) return save();
          const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
          list.current?.children[rows.findIndex(isAsking)]?.scrollIntoView({
            block: "center",
            behavior: calm ? "auto" : "smooth",
          });
        }}
        className="press sticky bottom-0 min-h-13 shrink-0 cursor-pointer rounded-[1.1875rem] bg-primary font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default data-waiting:border data-waiting:border-input data-waiting:bg-paper data-waiting:text-foreground"
        data-waiting={questions > 0 || kept.length === 0 ? "" : undefined}
      >
        {isSaving ? "Saving…" : saveWords(kept.length, rows.length, questions)}
      </button>
    </>
  );
}

function ToldRow({
  row,
  heading,
  days,
  people,
  bags,
  isOpened,
  onOpen,
  onLeaveOut,
  onAnswer,
  onPick,
  onStep,
  children,
}: {
  row: Row;
  /** What it and those after it are: "Hair", "Skin". */
  heading: string | null;
  days: string[];
  people: Named[];
  bags: Named[];
  isOpened: boolean;
  onOpen: () => void;
  onLeaveOut: () => void;
  onAnswer: (at: number) => void;
  onPick: (picks: Picks) => void;
  onStep: (step: Step) => void;
  /** Where a new plan is. */
  children: (step: Extract<Step, { do: "plan" }>) => ReactNode;
}) {
  const { said, may, isLeftOut } = row;
  const step = stepOf(row);
  const isQuestion = may.length > 1;
  const words = step
    ? wordsFor(step, people)
    : asksDay(row)
      ? { ...wordsFor(may[0], people), detail: "", problem: "Which day?" }
      : asksIfNew(row)
        ? {
            ...wordsFor(may[0], people),
            problem: "Change this one, or add another?",
          }
        : {
            title: `“${said}”`,
            detail: "",
            problem: isUnclear(may) ? "What is it?" : "Which one do you mean?",
          };
  const canOpen =
    !isLeftOut && (isQuestion || step?.do === "plan" || step?.do === "pack");
  const showsAnswers = !isLeftOut && isQuestion && (isOpened || !step);
  const about = (
    <>
      <span
        className={`grid size-12 shrink-0 place-items-center ${isLeftOut ? "opacity-40 grayscale" : ""}`}
      >
        {pictureOf(step ?? may[0])}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`as-typed block text-[1.0625rem] leading-5.5 font-bold wrap-anywhere ${isLeftOut || step?.do === "drop" ? "line-through" : ""} ${isLeftOut ? "text-muted-foreground" : ""}`}
        >
          {words.title}
        </span>
        {isLeftOut ? (
          <span className="as-typed block text-sm font-semibold text-muted-foreground">
            Left out
          </span>
        ) : (
          <>
            {words.was && (
              <s className="as-typed block text-sm leading-5 text-muted-foreground">
                {words.was}
              </s>
            )}
            {words.detail && (
              <span
                className={`as-typed block text-sm leading-5 font-semibold ${step?.do === "drop" ? PROBLEM : "text-muted-foreground"}`}
              >
                {words.detail}
              </span>
            )}
            {words.note && (
              <span className="as-typed block text-sm leading-5 text-muted-foreground">
                {words.note}
              </span>
            )}
            {words.problem && (
              <span
                className={`as-typed block text-sm leading-5 font-semibold ${PROBLEM}`}
              >
                {words.problem}
              </span>
            )}
          </>
        )}
      </span>
    </>
  );
  const line = "flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-2.5 text-left";
  return (
    <li>
      {heading && (
        <h3 className="as-typed px-1.5 pt-2 pb-1.5 text-sm font-bold text-muted-foreground">
          {heading}
        </h3>
      )}
      <div className="rounded-[1.1875rem] bg-card">
        <div className="flex">
          {canOpen ? (
            <button
              type="button"
              aria-expanded={isOpened}
              onClick={onOpen}
              className={`${line} cursor-pointer rounded-l-[1.1875rem]`}
            >
              {about}
            </button>
          ) : (
            <div className={line}>{about}</div>
          )}
          <button
            type="button"
            aria-label={`${isLeftOut ? "Put back" : "Leave out"} ${words.title}`}
            onClick={onLeaveOut}
            className="grid w-12 shrink-0 cursor-pointer place-items-center rounded-r-[1.1875rem] text-muted-foreground"
          >
            {isLeftOut ? (
              <Undo2 className="size-5" strokeWidth={2.2} aria-hidden />
            ) : (
              <X className="size-5" strokeWidth={2.2} aria-hidden />
            )}
          </button>
        </div>
        {showsAnswers && (
          <div className="flex flex-wrap gap-1.5 px-2.5 pb-2.5">
            {may.map((one, at) => (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: none ever moves
                key={at}
                type="button"
                aria-pressed={row.at === at}
                onClick={() => onAnswer(at)}
                className="press as-typed min-h-11 cursor-pointer rounded-2xl border border-foreground/20 bg-glass-strong px-3.5 py-2 text-left text-[0.95rem] leading-tight font-bold hover:border-foreground/40 aria-pressed:border-foreground"
              >
                {answerFor(one, may)}
              </button>
            ))}
          </div>
        )}
        {!isLeftOut && isOpened && step?.do === "pack" && (
          <div className="flex flex-wrap gap-1.5 px-2.5 pb-2.5">
            <WhoChip
              people={people}
              who={step.who}
              nobody="Shared"
              each
              onPick={(who) => onStep({ ...step, who })}
            />
            <BagChip
              bags={bags}
              bag={step.bag?.id ?? null}
              onPick={(id) =>
                onStep({
                  ...step,
                  bag: bags.find((bag) => bag.id === id) ?? null,
                })
              }
            />
          </div>
        )}
        {!isLeftOut && step?.do === "plan" && (
          <div className="flex flex-wrap gap-1.5 px-2.5 pb-2.5 empty:hidden">
            {(isOpened || step.outside) && (
              <PlanChips
                draft={step.draft}
                days={days}
                isBooked={false}
                onPick={onPick}
              />
            )}
            {!isOpened && !step.outside && needsTime(step.draft) && (
              <PartAnswers onPick={onPick} />
            )}
            {!step.outside && (
              <StayAnswers draft={step.draft} days={days} onPick={onPick} />
            )}
            {children(step)}
          </div>
        )}
      </div>
    </li>
  );
}
