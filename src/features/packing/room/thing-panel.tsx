"use client";

import {
  BatteryCharging,
  ChevronRight,
  Clock,
  Gift,
  Hand,
  Hash,
  Hourglass,
  Layers2,
  Minus,
  Palette,
  Plus,
  Shapes,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { Hanger } from "@/components/icons";
import {
  type Kept,
  PanelName,
  staysPut,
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
import { undone } from "@/components/undone";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { PieceEditor, usePiece } from "@/features/outfits/croquis/piece-editor";
import type { Restyled } from "@/features/outfits/croquis/restyle";
import { slotFor } from "@/features/outfits/garments";
import { setPieceLook } from "@/features/outfits/look-actions";
import { figureOf } from "@/features/spaces/avatar";
import { Whose } from "@/features/spaces/whose";
import type { PackingItem, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import {
  bringBack,
  changeThing,
  deletePackingItem,
  moveItems,
  type ThingChange,
} from "../actions";
import { BAG_TILE, BagChoices, Standing } from "../add-bag";
import { takenInNumbers } from "../amounts";
import { bagOwner } from "../bags";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "../categories";
import {
  asksFor,
  detailsOf,
  detailTags,
  WHEN,
  whatItIs,
  withFacts,
} from "../details";
import { keepBags } from "../kept-bags";
import { inShort, usePacking } from "../selection";
import { artFor } from "./thing-art";

const TITLES = {
  bag: "Which bag?",
  newBag: "Another bag",
  whose: "Whose is it?",
  look: "Its look",
  pocket: "Which pocket?",
  kind: "What kind of thing?",
  when: "When is it taken?",
  for: "Who is it for?",
  looks: "Its outfits",
};
type Page = keyof typeof TITLES;

const ROW =
  "flex min-h-15 w-full items-center gap-3 border-t border-border px-1.5 text-left text-[15px] font-semibold";
const STEP =
  "press grid size-11 cursor-pointer place-items-center rounded-2xl bg-accent text-brand disabled:cursor-default disabled:opacity-35";
const NAME =
  "line-clamp-2 text-sm leading-[1.15] font-semibold text-balance break-words";

/**
 * One thing, whichever way of looking opened it: her name for it, its picture,
 * a face for whose it is and the bag it goes in. What a tap changes is saved
 * at once and can be undone, and no choice lies open before it is asked for.
 * What is seldom wanted waits behind the three dots.
 */
export function ThingPanel({
  item,
  people,
  looks,
  onClose,
}: {
  item: PackingItem;
  people: Person[];
  /** The looks it is part of. */
  looks: { id: string; name: string }[];
  onClose: () => void;
}) {
  const { spaceKey, tripId, bags, more, show } = usePacking();
  const router = useRouter();
  const [page, setPage] = useState<Page | null>(null);
  // It stays once it is there: at one, the plus is the way back.
  const [countShows, showCount] = useState(
    item.quantity > 1 || takenInNumbers({ name: whatItIs(item) }),
  );
  const [, startTransition] = useTransition();
  const typed = useKept(true);
  const art = artFor(item);
  const details = detailsOf(item);
  const called = inShort(item.name);
  const bag = [...bags, ...more].find(({ id }) => id === item.bag_id);

  /** Shows a change at once, saves it, and says so if it can be missed. */
  const change = (to: ThingChange, words?: string, before?: ThingChange) =>
    startTransition(async () => {
      show(new Map([[item.id, shownAs(item, to)]]));
      const isSaved = await saved(() => changeThing(spaceKey, item.id, to));
      if (!isSaved || !words || !before) return;
      toast(words, {
        action: {
          label: "Undo",
          onClick: () => undone(() => changeThing(spaceKey, item.id, before)),
        },
      });
    });

  /** Its tick stays: another bag is not another day of packing. */
  const putIn = (
    into: { id: string; name: string } | null,
    pocket: string | null = null,
  ) => {
    setPage(null);
    const bagId = into?.id ?? null;
    if (bagId === item.bag_id && pocket === item.pocket) return;
    const move = { id: item.id, from: item.bag_id, bagId, pocket };
    keepBags(spaceKey, tripId, [move]);
    toast(whereNow(called, into?.name, pocket), {
      action: {
        label: "Undo",
        onClick: () =>
          keepBags(spaceKey, tripId, [
            {
              id: item.id,
              from: bagId,
              bagId: item.bag_id,
              pocket: item.pocket,
            },
          ]),
      },
    });
  };

  const remove = () =>
    startTransition(async () => {
      let gone: Awaited<ReturnType<typeof deletePackingItem>> | undefined;
      await saved(async () => {
        gone = await deletePackingItem(spaceKey, item.id);
      });
      if (!gone) return;
      const whole = gone;
      toast(`${called} deleted`, {
        action: {
          label: "Undo",
          onClick: () => undone(() => bringBack(spaceKey, whole)),
        },
      });
    });

  const toLook = (id: string) =>
    router.push(routes.outfit(spaceKey, item.trip_id, id));

  /** What is seldom wanted, and only of what fits this thing. */
  const acts: (PanelAct | false)[] = [
    {
      label: details.last ? "Don’t pack it last" : "Pack it last",
      icon: Hourglass,
      onChoose: () =>
        change(
          { last: !details.last },
          details.last
            ? `${called} to go in any time`
            : `${called} to go in last`,
          { last: details.last === true },
        ),
    },
    !countShows && {
      label: "How many",
      icon: Hash,
      onChoose: () => showCount(true),
    },
    art.hasLook === true && {
      label: "Change its look",
      icon: Palette,
      onChoose: () => setPage("look"),
    },
    looks.length > 0 && {
      label: looks.length === 1 ? "See its outfit" : "See its outfits",
      icon: Hanger as PanelAct["icon"],
      onChoose: () =>
        looks.length === 1 ? toLook(looks[0].id) : setPage("looks"),
    },
    bag !== undefined &&
      bag.pockets.length > 0 && {
        label: "Pocket",
        icon: Layers2,
        onChoose: () => setPage("pocket"),
      },
    art.hasLook !== true && {
      label: "What kind of thing",
      icon: Shapes,
      onChoose: () => setPage("kind"),
    },
    asksFor(item.category, "when") && {
      label: "When it’s taken",
      icon: Clock,
      onChoose: () => setPage("when"),
    },
    asksFor(item.category, "keep_close") && {
      label: details.keep_close
        ? "No need to keep it with me"
        : "Keep it with me",
      icon: Hand,
      onChoose: () => change({ keep_close: !details.keep_close }),
    },
    asksFor(item.category, "charge") && {
      label: details.charge
        ? "No need to charge it"
        : "Charge the night before",
      icon: BatteryCharging,
      onChoose: () => change({ charge: !details.charge }),
    },
    item.home_only === true && {
      label: "Who it’s for",
      icon: Gift,
      onChoose: () => setPage("for"),
    },
    { label: "Delete", icon: Trash2, onChoose: remove },
  ];

  return (
    <SmallPanel
      label="Edit item"
      isOpen
      staysOnKeys
      mayClose={typed.keep}
      onClose={onClose}
      onBack={
        page
          ? async () => {
              if (await typed.keep()) setPage(page === "newBag" ? "bag" : null);
            }
          : undefined
      }
      acts={page ? [] : acts.filter((act) => act !== false)}
      title={
        page ? (
          <h2 className={PANEL_TITLE}>{TITLES[page]}</h2>
        ) : (
          <div className="flex items-center gap-2.5">
            {people.length > 1 && (
              <Face
                people={people}
                owner={people.find(({ id }) => id === item.person_id)}
                onTap={() => setPage("whose")}
              />
            )}
            <div className="min-w-0 flex-1">
              <PanelName
                key={item.name}
                label="What you call it"
                name={item.name}
                ownName={item.name}
                max={120}
                kept={typed}
                onSave={async (name) =>
                  // It always has a name: none typed leaves it as it was.
                  !name.trim() ||
                  saved(() => changeThing(spaceKey, item.id, { name }))
                }
              />
              {detailTags(item).length > 0 && (
                <p className="as-typed text-[13px] leading-4 font-semibold text-muted-foreground">
                  {detailTags(item).join(" · ")}
                </p>
              )}
            </div>
          </div>
        )
      }
    >
      {!page && (
        <>
          <Picture
            onTap={art.hasLook ? () => setPage("look") : undefined}
            name={item.name}
          >
            <span
              className={cn(
                "grid place-items-center *:max-h-full *:max-w-full",
                art.isIcon ? "size-20" : "h-36 w-44",
              )}
            >
              {art.picture}
            </span>
          </Picture>
          <button
            type="button"
            className={cn(ROW, "press cursor-pointer")}
            onClick={() => setPage("bag")}
          >
            <span className="grid h-12 w-13 shrink-0 place-items-center">
              {bag ? <Standing bag={bag} carryOn={42} /> : <NoBag small />}
            </span>
            <span className="as-typed min-w-0 flex-1 truncate">
              {bag
                ? `In ${bag.name}${item.pocket ? `, ${item.pocket}` : ""}`
                : "No bag yet"}
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </button>
          {countShows && (
            <HowMany
              count={item.quantity}
              onChange={(quantity) => change({ quantity })}
            />
          )}
        </>
      )}
      {page === "bag" && (
        <ul className="mt-2 grid grid-cols-3 gap-1.5">
          {bags.map((one) => (
            <Tile
              key={one.id}
              isChosen={one.id === item.bag_id}
              name={one.name}
              of={
                bags.some(({ person_id }) => person_id !== bags[0].person_id)
                  ? (bagOwner(one, people) ?? "Shared")
                  : undefined
              }
              onPick={() =>
                putIn(one, one.id === item.bag_id ? item.pocket : null)
              }
            >
              <Standing bag={one} carryOn={64} />
            </Tile>
          ))}
          <Tile isChosen={!bag} name="No bag" onPick={() => putIn(null)}>
            <NoBag />
          </Tile>
          <Tile name="Another bag" onPick={() => setPage("newBag")}>
            <span className="grid size-13 place-items-center rounded-full bg-accent text-brand">
              <Plus className="size-6" strokeWidth={2.4} aria-hidden />
            </span>
          </Tile>
        </ul>
      )}
      {page === "newBag" && (
        <BagChoices
          spaceKey={spaceKey}
          trip={{ id: tripId, more }}
          people={people}
          onAdded={async (added) => {
            const put = (bagId: string | null, pocket: string | null) =>
              moveItems(spaceKey, tripId, [item.id], { bagId, pocket });
            await put(added.id, null);
            setPage(null);
            toast(whereNow(called, added.name), {
              action: {
                label: "Undo",
                onClick: () =>
                  undone(async () => {
                    await put(item.bag_id, item.pocket);
                    await added.undo();
                  }),
              },
            });
          }}
        />
      )}
      {page === "whose" && (
        <Whose
          people={people}
          value={item.person_id}
          label="Whose"
          nobody="Shared"
          onPick={(person_id) => {
            setPage(null);
            if (person_id === item.person_id) return;
            const whose = people.find(({ id }) => id === person_id)?.name;
            change(
              { person_id },
              whose ? `${called} now ${whose}’s` : `${called} now shared`,
              { person_id: item.person_id },
            );
          }}
        />
      )}
      {page === "look" && (
        <ItsLook
          item={item}
          onChange={(piece) =>
            startTransition(async () => {
              show(new Map([[item.id, piece]]));
              await saved(() => setPieceLook(spaceKey, item.id, piece));
            })
          }
        />
      )}
      {page === "pocket" && bag && (
        <Choices
          of={[
            ...new Set([...bag.pockets, ...(item.pocket ? [item.pocket] : [])]),
          ].map((name) => ({ key: name, name }))}
          none="No pocket"
          chosen={item.pocket}
          onPick={(pocket) => putIn(bag, pocket)}
        />
      )}
      {page === "kind" && (
        <Choices
          of={PACKING_CATEGORY_VALUES.map((key) => ({
            key,
            name: PACKING_CATEGORIES[key].label,
          }))}
          chosen={item.category}
          onPick={(category) => {
            setPage(null);
            if (!category || category === item.category) return;
            change(
              { category },
              `${called} now with ${PACKING_CATEGORIES[category].label}`,
              { category: item.category },
            );
          }}
        />
      )}
      {page === "when" && (
        <Choices
          of={Object.entries(WHEN).map(([key, name]) => ({
            key: key as keyof typeof WHEN,
            name,
          }))}
          none="Not said"
          chosen={details.when ?? null}
          onPick={(when) => {
            setPage(null);
            change({ when });
          }}
        />
      )}
      {page === "looks" && (
        <Choices
          of={looks.map(({ id, name }) => ({ key: id, name }))}
          onPick={(id) => id && toLook(id)}
        />
      )}
      {page === "for" && (
        <GiftFor
          value={details.for ?? ""}
          kept={typed}
          onSave={(name) =>
            saved(() =>
              changeThing(spaceKey, item.id, { for: name.trim() || null }),
            )
          }
        />
      )}
    </SmallPanel>
  );
}

/** Color, shape and all else about how it is drawn. */
function ItsLook({
  item,
  onChange,
}: {
  item: PackingItem;
  onChange: (piece: Restyled) => void;
}) {
  const { look, ...now } = usePiece({
    name: item.name,
    slot: slotFor(item),
    changes: item.look,
    onChange,
  });
  return (
    <div className="mt-2 overflow-x-clip px-1.5">
      {look && <PieceEditor look={look} {...now} />}
    </div>
  );
}

/** What the thing shows while a change is being saved. */
function shownAs(
  item: PackingItem,
  { name, quantity, category, person_id, ...facts }: ThingChange,
): Partial<PackingItem> {
  return {
    ...(quantity !== undefined && { quantity: Number(quantity) }),
    ...(category && { category }),
    ...(person_id !== undefined && { person_id }),
    details: withFacts(item, category ?? item.category, facts),
  };
}

/** Words that fit one coat and a pair of heels. */
const whereNow = (name: string, bag?: string, pocket?: string | null) =>
  bag
    ? `${name} now in ${bag}${pocket ? `, ${pocket}` : ""}`
    : `${name}, no bag`;

/** Whose it is, as a face: a tap on it shows all of them. */
function Face({
  people,
  owner,
  onTap,
}: {
  people: Person[];
  owner?: Person;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={
        owner
          ? `${owner.name}’s, change whose it is`
          : "Shared, change whose it is"
      }
      className="press flex min-h-11 shrink-0 cursor-pointer items-center -space-x-5"
      onClick={onTap}
    >
      {(owner ? [owner] : people.slice(0, 2)).map((person) => (
        <CroquisFigure
          key={person.id}
          looks={[]}
          label=""
          crop="face"
          className={cn("stage rounded-full", owner ? "size-12" : "size-10")}
          {...figureOf(person.avatar)}
        />
      ))}
    </button>
  );
}

/** What it looks like. A tap opens its look, where there is one to change. */
function Picture({
  name,
  onTap,
  children,
}: {
  name: string;
  onTap?: () => void;
  children: ReactNode;
}) {
  const place = "grid h-42 w-full place-items-center";
  if (!onTap) return <div className={place}>{children}</div>;
  return (
    <button
      type="button"
      aria-label={`Change the look of ${name}`}
      className={cn(place, "press cursor-pointer")}
      onClick={onTap}
    >
      {children}
    </button>
  );
}

function HowMany({
  count,
  onChange,
}: {
  count: number;
  onChange: (count: number) => void;
}) {
  return (
    <fieldset className={ROW}>
      <legend className="sr-only">How many</legend>
      <span className="min-w-0 flex-1 pl-16" aria-hidden>
        How many
      </span>
      <button
        type="button"
        aria-label="One less"
        className={STEP}
        disabled={count <= 1}
        onClick={() => onChange(count - 1)}
      >
        <Minus className="size-4.5" strokeWidth={3} aria-hidden />
      </button>
      <output className="min-w-6 text-center text-lg font-bold tabular-nums">
        {count}
      </output>
      <button
        type="button"
        aria-label="One more"
        className={STEP}
        disabled={count >= 99}
        onClick={() => onChange(count + 1)}
      >
        <Plus className="size-4.5" strokeWidth={3} aria-hidden />
      </button>
    </fieldset>
  );
}

const NoBag = ({ small = false }: { small?: boolean }) => (
  <span
    className={cn(
      "block rounded-full border-2 border-dashed border-foreground/35",
      small ? "size-9" : "size-13",
    )}
  />
);

/** A bag to choose, or none, or one more. */
function Tile({
  name,
  of,
  isChosen,
  onPick,
  children,
}: {
  name: string;
  /** Whose it is. */
  of?: string;
  isChosen?: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-pressed={isChosen}
        className={cn(BAG_TILE, "size-full px-1 pt-2 pb-2 text-center")}
        onClick={onPick}
      >
        <span className="mb-1.5 grid h-18 place-items-center">{children}</span>
        <span className={cn(NAME, "as-typed pb-0.5")}>{name}</span>
        {of && (
          <span className="as-typed block truncate text-xs leading-4 text-muted-foreground">
            {of}
          </span>
        )}
      </button>
    </li>
  );
}

/** A few words to choose from. */
function Choices<Key extends string>({
  of,
  none,
  chosen,
  onPick,
}: {
  of: { key: Key; name: string }[];
  /** What none of them is called, where that can be chosen too. */
  none?: string;
  chosen?: Key | null;
  onPick: (key: Key | null) => void;
}) {
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5 pb-1">
      {[...of, ...(none ? [{ key: null, name: none }] : [])].map(
        ({ key, name }) => (
          <li key={key ?? "none"} className="min-w-0">
            <button
              type="button"
              aria-pressed={chosen === undefined ? undefined : chosen === key}
              className={cn(
                BAG_TILE,
                "as-typed min-h-12 max-w-full truncate bg-white/80 px-4 text-[15px] font-semibold",
              )}
              onClick={() => onPick(key)}
            >
              {name}
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

function GiftFor({
  value,
  kept,
  onSave,
}: {
  value: string;
  kept: Kept;
  onSave: (name: string) => Promise<boolean>;
}) {
  const field = useSavedWords(value, onSave, kept);
  return (
    <input
      ref={(input) => input?.focus({ preventScroll: staysPut(input) })}
      aria-label="Who it’s for"
      placeholder="Mom"
      maxLength={40}
      enterKeyHint="done"
      className="input as-typed mt-3 mb-1"
      value={field.words}
      onChange={(event) => field.type(event.target.value)}
      onBlur={() => void field.save()}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}
