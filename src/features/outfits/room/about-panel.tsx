"use client";

import {
  CalendarMinus,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Layers2,
  Plus,
  Trash2,
} from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  type Kept,
  PanelName,
  type SaveWords,
  useKept,
  useSavedWords,
} from "@/components/kit/panel-words";
import {
  PANEL_TITLE,
  type PanelAct,
  SmallPanel,
} from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { sendOnce } from "@/components/send-once";
import { undone } from "@/components/undone";
import { routes } from "@/lib/routes";
import {
  bringBackLook,
  copyLook,
  dropCopy,
  joinLook,
  nameLook,
  noteLook,
  takeApart,
  takeLook,
} from "../about-actions";
import { placeOutfit, setOutfitWorn } from "../actions";
import { CHOICE_LETTERS } from "../choices";
import { linksIn } from "../links-in";
import { openOverLook } from "./plan-over-look";

/** The button that opens the panel, for the View menu to press. */
export const ABOUT_ID = "about-look";

/** A plan a look is worn to, or could be. */
export type WornTo = {
  id: string;
  title: string;
  /** "Sat 7:30 PM, Harrison’s". */
  line: string;
  day: string;
  /** Where it comes in its day: see `place.ts`. */
  place: number;
  picture: StaticImageData;
};

type DayToWear = {
  day: string;
  label: string;
  plans: WornTo[];
  /** Where a look without a plan goes in each part of the day. */
  parts: { label: string; place: number }[];
};

const ROW = "flex min-h-14 w-full items-center gap-3 py-1 pl-1.5 text-left";
const DASHED =
  "grid size-11 shrink-0 place-items-center rounded-[14px] border-2 border-dashed border-foreground";

/** What the look is called, what she wears it to, and a note. */
export function AboutPanel({
  spaceKey,
  tripId,
  look,
  worn,
  noPlan,
  place,
  whose,
  days,
  canCopy,
  beside,
}: {
  spaceKey: string;
  tripId: string;
  look: {
    id: string;
    name: string;
    /** The name someone gave it, if they did. */
    ownName: string | null;
    note: string;
    choices: number;
  };
  worn: WornTo[];
  /** Its place in a day, for a look that is for no plan. */
  noPlan: Pick<WornTo, "line" | "picture" | "day" | "place"> | null;
  place?: ReactNode;
  /** The faces to tap while the look is nobody's. */
  whose?: ReactNode;
  days: DayToWear[];
  /** Whether there is anything on it to copy. */
  canCopy: boolean;
  /** The look for the same plan that this one can become a choice of. */
  beside?: { id: string; name: string; choices: number };
}) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(false);
  const [isPicking, setPicking] = useState(false);
  const [, startTransition] = useTransition();
  const [plans, show] = useOptimistic(
    worn,
    (now, { plan, on }: { plan: WornTo; on: boolean }) =>
      on
        ? [...now, plan].sort(
            (a, b) => a.day.localeCompare(b.day) || a.place - b.place,
          )
        : now.filter(({ id }) => id !== plan.id),
  );
  const typed = useKept(isOpen);
  // One plan at a time: with one of them open, this makes room for it.
  const opened = useSearchParams().get("plan");
  const [before, setBefore] = useState(opened);
  if (opened !== before) {
    setBefore(opened);
    if (opened) setOpen(false);
  }
  useOwnPage(
    spaceKey,
    tripId,
    worn.find(({ id }) => id === opened),
  );

  /** Off its last plan it stays on that day, or it would be hard to find. */
  const wear = (plan: WornTo, on: boolean) => {
    const stays = !on && plans.length === 1 && plans[0].id === plan.id;
    startTransition(async () => {
      show({ plan, on });
      const isSaved = await saved(async () => {
        if (stays) await placeOutfit(spaceKey, look.id, plan.day, plan.place);
        await setOutfitWorn(spaceKey, look.id, plan.id, on);
      });
      if (!isSaved) return;
      toast(on ? `Also for ${plan.title}` : `Not for ${plan.title} any more`, {
        action: {
          label: "Undo",
          onClick: () =>
            startTransition(async () => {
              show({ plan, on: !on });
              await undone(() =>
                setOutfitWorn(spaceKey, look.id, plan.id, !on),
              );
            }),
        },
      });
    });
  };

  const put = (day: string, place: number, words: string) =>
    startTransition(async () => {
      if (!(await saved(() => placeOutfit(spaceKey, look.id, day, place))))
        return;
      toast(`${look.name} is for ${words}`, {
        action: noPlan
          ? {
              label: "Undo",
              onClick: () =>
                undone(() =>
                  placeOutfit(spaceKey, look.id, noPlan.day, noPlan.place),
                ),
            }
          : undefined,
      });
    });

  const stage = (id: string) => routes.outfit(spaceKey, tripId, id);
  /** Goes to a page and draws it afresh: the looks on it have changed. */
  const goTo = (href: string, replace = false) => {
    if (replace) router.replace(href);
    else router.push(href);
    router.refresh();
  };

  const copy = () =>
    startTransition(async () => {
      let id = "";
      const isSaved = await saved(async () => {
        const spot = plans[0]
          ? { day: plans[0].day, place: plans[0].place }
          : null;
        id = await sendOnce(tripId, [{ copyOf: look.id }], ([as]) =>
          copyLook(spaceKey, look.id, spot, as),
        );
      });
      if (!isSaved) return;
      setOpen(false);
      goTo(stage(id));
      toast(
        plans[0] ? "This is the copy, for no plan yet" : "This is the copy",
        {
          action: {
            label: "Undo",
            onClick: () =>
              undone(
                () => dropCopy(spaceKey, id),
                () => goTo(stage(look.id), true),
              ),
          },
        },
      );
    });

  const remove = () =>
    startTransition(async () => {
      let gone: Awaited<ReturnType<typeof takeLook>> | undefined;
      const isSaved = await saved(async () => {
        gone = await takeLook(spaceKey, look.id);
      });
      if (!isSaved || !gone) return;
      const whole = gone;
      setOpen(false);
      goTo(routes.outfits(spaceKey, tripId), true);
      toast(`${look.name} deleted. Its clothes are still on the list`, {
        action: {
          label: "Undo",
          onClick: () =>
            undone(
              () => bringBackLook(spaceKey, whole),
              () => goTo(stage(look.id)),
            ),
        },
      });
    });

  const join = (into: NonNullable<typeof beside>) =>
    startTransition(async () => {
      let joined: Awaited<ReturnType<typeof joinLook>> | undefined;
      const isSaved = await saved(async () => {
        joined = await joinLook(spaceKey, look.id, into.id);
      });
      if (!isSaved || !joined) return;
      const before = joined;
      setOpen(false);
      goTo(stage(into.id), true);
      toast(`Now ${lettersAfter(into.choices, look.choices)} of ${into.name}`, {
        action: {
          label: "Undo",
          onClick: () =>
            undone(
              () => takeApart(spaceKey, before),
              () => goTo(stage(look.id)),
            ),
        },
      });
    });

  /** With what the other person wrote in it meanwhile. */
  const keepNote = async (note: string, was: string) => {
    let now = note.trim();
    if (
      !(await saved(async () => {
        now = await noteLook(spaceKey, look.id, note, was);
      }))
    )
      return false;
    if (now !== note.trim()) toast("Both of your notes are kept");
    return { now };
  };

  const acts: PanelAct[] = [
    ...plans.map((plan) => {
      const isOnly = plans.every(
        ({ id, title }) => id === plan.id || title !== plan.title,
      );
      return {
        // "Dinner" on two days needs its day.
        label: `Not for ${plan.title}${isOnly ? "" : `, ${plan.line}`}`,
        icon: CalendarMinus,
        onChoose: () => wear(plan, false),
      };
    }),
    ...(canCopy ? [{ label: "Copy", icon: Copy, onChoose: copy }] : []),
    ...(beside
      ? [
          {
            label: `Make it ${lettersAfter(beside.choices, look.choices)}`,
            icon: Layers2,
            onChoose: () => join(beside),
          },
        ]
      : []),
    { label: "Delete", icon: Trash2, onChoose: remove },
  ];

  return (
    <>
      <button
        type="button"
        id={ABOUT_ID}
        hidden
        onClick={() => {
          setPicking(false);
          setOpen(true);
        }}
      >
        About {look.name}
      </button>
      <SmallPanel
        label={isPicking ? "Another plan" : `About ${look.name}`}
        isOpen={isOpen}
        onBack={isPicking ? () => setPicking(false) : undefined}
        mayClose={typed.keep}
        onClose={() => setOpen(false)}
        acts={isPicking ? [] : acts}
        title={
          isPicking ? (
            <h2 className={PANEL_TITLE}>
              {plans.length > 0 ? "Another plan" : "Worn to"}
            </h2>
          ) : (
            <PanelName
              key={look.name}
              label="Name of the outfit"
              name={look.name}
              ownName={look.ownName}
              kept={typed}
              onSave={(name) => saved(() => nameLook(spaceKey, look.id, name))}
            />
          )
        }
      >
        {isPicking ? (
          <PickPlan
            days={days}
            startsOn={plans[0]?.day ?? noPlan?.day ?? null}
            worn={plans.map(({ id }) => id)}
            onPlan={(plan, on) => {
              setPicking(false);
              wear(plan, on);
            }}
            onPart={
              plans.length === 0
                ? (day, part) => {
                    setPicking(false);
                    put(
                      day.day,
                      part.place,
                      `${day.label}, ${part.label.toLowerCase()}`,
                    );
                  }
                : undefined
            }
          />
        ) : (
          <>
            {whose}
            <h3 className="mt-3 pl-1.5 text-sm font-extrabold">Worn to</h3>
            <ul className="mt-1">
              {plans.map((plan) => (
                <li key={plan.id}>
                  {/* In place of this panel, so that Back lands on the look. */}
                  <Link
                    href={routes.outfitsPlan(spaceKey, tripId, {
                      outfitId: look.id,
                      planId: plan.id,
                    })}
                    replace
                    scroll={false}
                    aria-haspopup="dialog"
                    className={`${ROW} press rounded-2xl pr-2`}
                    onNavigate={() => {
                      void typed.keep();
                      if (openOverLook(plan.id)) setOpen(false);
                    }}
                  >
                    <PlanWords {...plan} />
                    <ChevronRight
                      className="size-5 shrink-0 text-muted-foreground"
                      strokeWidth={2.2}
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
              {plans.length === 0 && noPlan && (
                <li className={ROW}>
                  <PlanWords
                    title="No plan"
                    line={noPlan.line}
                    picture={noPlan.picture}
                  />
                </li>
              )}
              <li>
                <button
                  type="button"
                  className={`${ROW} press cursor-pointer rounded-2xl text-[16.5px] font-bold`}
                  onClick={() => setPicking(true)}
                >
                  <span className={DASHED}>
                    <Plus className="size-5" strokeWidth={2.4} aria-hidden />
                  </span>
                  {plans.length > 0 ? "Another plan" : "A plan"}
                </button>
              </li>
            </ul>
            {plans.length === 0 && place && (
              <div className="mt-2 [&_legend]:pl-1.5">{place}</div>
            )}
            <Note note={look.note} kept={typed} onSave={keepNote} />
          </>
        )}
      </SmallPanel>
    </>
  );
}

/**
 * With no signal the copy of this page is of the look alone. A plan asked for
 * over it opens on the day list then, which is kept with every plan.
 */
function useOwnPage(spaceKey: string, tripId: string, plan?: WornTo) {
  const href =
    plan && `${routes.trip(spaceKey, tripId)}?day=${plan.day}#plan-${plan.id}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only as it loads
  useEffect(() => {
    if (href && document.documentElement.dataset.kept) {
      window.location.replace(href);
    }
  }, []);
}

/** "choice B", or "choices B and C" for a look that has two of its own. */
function lettersAfter(there: number, more: number): string {
  const letters = CHOICE_LETTERS.slice(there, there + more);
  return `${letters.length > 1 ? "choices" : "choice"} ${letters.join(" and ")}`;
}

function PlanWords({
  title,
  line,
  picture,
}: Pick<WornTo, "title" | "line" | "picture">) {
  return (
    <>
      <span className="grid size-11 shrink-0 place-items-center">
        <Image
          src={picture}
          alt=""
          className="max-h-10 w-auto max-w-11 object-contain"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="as-typed line-clamp-2 text-[16.5px] leading-[21px] font-bold break-words">
          {title}
        </span>
        <span className="as-typed line-clamp-1 text-[13.5px] leading-[18px] font-semibold text-muted-foreground">
          {line}
        </span>
      </span>
    </>
  );
}

/** One day's plans, to wear the look to. The arrows go to the next day. */
function PickPlan({
  days,
  startsOn,
  worn,
  onPlan,
  onPart,
}: {
  days: DayToWear[];
  startsOn: string | null;
  worn: string[];
  onPlan: (plan: WornTo, on: boolean) => void;
  /** For a look with no plan at all: only a part of the day. */
  onPart?: (day: DayToWear, part: { label: string; place: number }) => void;
}) {
  const [at, setAt] = useState(() =>
    Math.max(
      days.findIndex(({ day }) => day === startsOn),
      0,
    ),
  );
  const day = days[at];
  if (!day) return null;
  const step = (by: number, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      disabled={!days[at + by]}
      className="press grid size-11 cursor-pointer place-items-center rounded-[14px] hover:bg-foreground/6 disabled:opacity-25"
      onClick={() => setAt(at + by)}
    >
      {icon}
    </button>
  );
  return (
    <>
      <div className="mt-2 flex items-center justify-between rounded-2xl bg-foreground/5">
        {step(-1, "The day before", <ChevronLeft className="size-5" />)}
        <span aria-live="polite" className="text-[15px] font-extrabold">
          {day.label}
        </span>
        {step(1, "The day after", <ChevronRight className="size-5" />)}
      </div>
      <ul className="mt-1.5">
        {day.plans.map((plan) => {
          const on = worn.includes(plan.id);
          return (
            <li key={plan.id}>
              <button
                type="button"
                aria-pressed={on}
                className={`${ROW} press cursor-pointer rounded-2xl pr-3 aria-pressed:bg-foreground/6`}
                onClick={() => onPlan(plan, !on)}
              >
                <PlanWords {...plan} />
              </button>
            </li>
          );
        })}
        {day.plans.length === 0 && (
          <li className="px-1.5 py-3 text-[15px] font-semibold text-muted-foreground">
            No plans this day
          </li>
        )}
      </ul>
      {onPart && (
        <div className="mt-1 flex gap-2 pb-1">
          {day.parts.map((part) => (
            <button
              key={part.label}
              type="button"
              aria-label={`No plan, ${part.label.toLowerCase()}`}
              className="press min-h-11 flex-1 cursor-pointer rounded-[14px] bg-foreground/6 text-sm font-bold hover:bg-foreground/10"
              onClick={() => onPart(day, part)}
            >
              {part.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** One box for whatever else there is to say, with the links in it to tap. */
function Note({
  note,
  kept,
  onSave,
}: {
  note: string;
  kept: Kept;
  onSave: SaveWords;
}) {
  const field = useSavedWords(note, onSave, kept);
  const links = linksIn(field.words);
  return (
    <>
      <textarea
        aria-label="Note"
        placeholder="Hair, makeup, a link you like"
        rows={1}
        maxLength={2000}
        value={field.words}
        className="as-typed mt-2.5 block field-sizing-content max-h-40 min-h-11 w-full resize-none rounded-2xl bg-white px-3.5 py-2.5 text-base leading-6 font-medium outline-offset-0 placeholder:text-muted-foreground"
        onChange={(event) => field.type(event.target.value)}
        onBlur={() => void field.save()}
      />
      {links.length > 0 && (
        <ul aria-label="Links" className="mt-2 flex flex-wrap gap-2">
          {links.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="press inline-flex min-h-11 items-center gap-1.5 rounded-[14px] bg-foreground/6 px-3.5 text-sm font-bold hover:bg-foreground/10"
              >
                <ExternalLink className="size-4" aria-hidden /> {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
