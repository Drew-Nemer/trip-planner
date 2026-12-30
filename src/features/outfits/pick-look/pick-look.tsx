"use client";

import { Plus } from "lucide-react";
import { useParams } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { Rail, RailItem } from "@/components/kit/rail";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";
import type { OpenableLook } from "@/features/plan-panel/types";
import { figureOf } from "@/features/spaces/avatar";
import { TwoFaces } from "@/features/spaces/face";
import { goesTo, saidGoers } from "@/features/who-goes/who-goes";
import type { Activity, Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { GhostFigure } from "../ghost-figure";
import { OutfitFigure } from "../outfit-figure";
import { useStartLook } from "../use-start-look";
import { planLine } from "../when";
import { wearFor } from "./actions";
import { looksFor, nextToDress } from "./whose";

export type PlanToDress = Pick<
  Activity,
  "id" | "title" | "goers" | "day" | "start_time" | "location"
>;

export type Asked = {
  planId: string;
  /** Ids of the looks worn for it now. */
  worn: string[];
  /** Whose look is picked first. Null when nobody has been added. */
  who: string | null;
  /** From inside the opened plan: see `ToLook`. */
  replace?: boolean;
};

/**
 * What somebody wears for one plan: their looks stand in a row, and a tap puts
 * one on for it, with Undo. The outlined one is worn now, and a tap on it
 * takes it off. The dashed one in front starts a new look on the stage.
 *
 * Every person has a sheet of their own, and the face before the title turns
 * to the next. Once one is dressed, the sheet goes on to whoever still has
 * nothing on, and closes after the last.
 */
export function PickLook({
  plan,
  worn: wornBefore,
  who: first,
  replace,
  looks,
  people,
  onClose,
}: Omit<Asked, "planId"> & {
  plan: PlanToDress;
  looks: OpenableLook[];
  people: Person[];
  onClose: () => void;
}) {
  const { spaceKey } = useParams<{ spaceKey: string }>();
  const [who, setWho] = useState(first);
  const [worn, setWorn] = useState(wornBefore);
  const [isSaving, startTransition] = useTransition();
  const { pending: isStarting, start } = useStartLook({
    replace,
    onStarted: onClose,
  });

  const goes = saidGoers(people)(plan);
  const going = people.filter(({ id }) => goesTo(goes, id));
  const wearer = people.find(({ id }) => id === who);
  // The worn one stands in front, and nothing moves while the sheet is open.
  const theirs = useMemo(
    () =>
      looksFor(who, looks, people).sort(
        (a, b) =>
          Number(wornBefore.includes(b.outfit.id)) -
          Number(wornBefore.includes(a.outfit.id)),
      ),
    [who, looks, people, wornBefore],
  );

  const change = (next: string[], words: string) => {
    const on = next.filter((id) => !worn.includes(id));
    const off = worn.filter((id) => !next.includes(id));
    setWorn(next);
    startTransition(async () => {
      const isSaved = await saved(() =>
        wearFor(spaceKey, plan.id, { on, off, who }),
      );
      if (!isSaved) {
        setWorn(worn);
        return;
      }
      toast(words, {
        action: {
          label: "Undo",
          onClick: () =>
            undone(
              () => wearFor(spaceKey, plan.id, { on: off, off: on }),
              () => setWorn(worn),
            ),
        },
      });
      // Taking one off is mostly to pick another, so the row stays.
      if (on.length === 0) return;
      const other = nextToDress(going, next, looks, people);
      if (other) setWho(other.id);
      else onClose();
    });
  };

  const tap = ({ outfit }: OpenableLook) => {
    if (worn.includes(outfit.id)) {
      change(
        worn.filter((id) => id !== outfit.id),
        `Took ${outfit.name} off ${plan.title}`,
      );
      return;
    }
    const rest = worn.filter(
      (id) => !theirs.some((look) => look.outfit.id === id),
    );
    change(
      [...rest, outfit.id],
      outfit.name === plan.title
        ? `${wearer?.name ?? "Somebody"} is dressed for ${plan.title}`
        : `${outfit.name} is for ${plan.title} now`,
    );
  };

  const isBusy = isSaving || isStarting;
  // The look that was tapped goes with its row, and the keyboard with it. The
  // title takes that over, so that it says whose turn it is.
  const heading = useRef<HTMLHeadingElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new row is why
  useEffect(() => {
    if (!isBusy && document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [who, isBusy]);
  const whose = people.length > 1 ? wearer?.name : undefined;
  const title = whose ? `${whose}, for ${plan.title}` : `For ${plan.title}`;
  return (
    <SmallPanel
      label={`Pick an outfit: ${title}`}
      title={
        <div className="flex items-start gap-2.5">
          {going.length > 1 && wearer && (
            <NextPerson
              wearer={wearer}
              going={going}
              onTurn={(id) => setWho(id)}
            />
          )}
          <h2
            ref={heading}
            tabIndex={-1}
            className={cn(
              PANEL_TITLE,
              "as-typed line-clamp-2 min-w-0 pb-0.5 break-words outline-none",
            )}
          >
            {title}
          </h2>
        </div>
      }
      fact={
        <p className="as-typed truncate text-[15px] leading-5 font-semibold text-muted-foreground">
          {planLine(plan)}
        </p>
      }
      isOpen
      onClose={onClose}
    >
      <Rail
        key={who}
        label={whose ? `${whose}’s outfits` : "Outfits"}
        className="mx-1.5 mt-2"
      >
        <Tile
          name="New outfit"
          disabled={isBusy}
          isPending={isStarting}
          onTap={() => start(plan.id, who)}
        >
          <GhostFigure className="h-full" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-9.5 place-items-center rounded-[13px] bg-foreground text-background">
              <Plus className="size-5" strokeWidth={2.4} aria-hidden />
            </span>
          </span>
        </Tile>
        {theirs.map((look) => {
          const owner =
            people.find(({ id }) => id === look.outfit.person_id) ?? wearer;
          return (
            <Tile
              key={look.outfit.id}
              name={look.outfit.name}
              isWorn={worn.includes(look.outfit.id)}
              disabled={isBusy}
              onTap={() => tap(look)}
            >
              <span className="absolute inset-x-1 -bottom-1.5 h-3.5 bg-[radial-gradient(closest-side,rgb(30_30_70/0.32),transparent)]" />
              <OutfitFigure
                pieces={look.pieces}
                label=""
                styling={look.outfit.styling}
                figure={owner && figureOf(owner.avatar)}
              />
            </Tile>
          );
        })}
      </Rail>
    </SmallPanel>
  );
}

/** Whose looks these are. A tap turns to the next one going. */
function NextPerson({
  wearer,
  going,
  onTurn,
}: {
  wearer: Person;
  going: Person[];
  onTurn: (id: string) => void;
}) {
  const next = going[(going.indexOf(wearer) + 1) % going.length];
  return (
    <button
      type="button"
      aria-label={`Show ${next.name}’s outfits`}
      className="press relative -my-0.5 -ml-1 h-11 w-13 shrink-0 cursor-pointer"
      onClick={() => onTurn(next.id)}
    >
      <TwoFaces front={wearer} behind={next} />
    </button>
  );
}

/** One figure in the row, with its name under it. */
function Tile({
  name,
  isWorn,
  isPending,
  disabled,
  onTap,
  children,
}: {
  name: string;
  /** Left out for something that is not a look yet. */
  isWorn?: boolean;
  isPending?: boolean;
  disabled: boolean;
  onTap: () => void;
  children: ReactNode;
}) {
  return (
    <RailItem className="w-23">
      <button
        type="button"
        aria-pressed={isWorn}
        aria-busy={isPending}
        disabled={disabled}
        className={cn(
          "press group w-full cursor-pointer text-center",
          isPending && "animate-pulse",
        )}
        onClick={onTap}
      >
        <span className="grid h-50 place-items-center rounded-[20px] group-aria-pressed:bg-white group-aria-pressed:outline-[2.5px] group-aria-pressed:-outline-offset-1 group-aria-pressed:outline-foreground">
          <span className="relative block h-43">{children}</span>
        </span>
        <span className="as-typed mt-1.5 line-clamp-2 pb-0.5 text-sm leading-[1.15] font-semibold text-balance break-words">
          {name}
        </span>
      </button>
    </RailItem>
  );
}
