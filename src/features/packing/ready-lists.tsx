"use client";

import {
  ArrowLeft,
  Baby,
  Backpack,
  Briefcase,
  Building2,
  Car,
  Check,
  Dumbbell,
  Globe,
  HeartPulse,
  ListPlus,
  type LucideIcon,
  Luggage,
  Mountain,
  MountainSnow,
  Music,
  Plus,
  Scissors,
  Shirt,
  ShowerHead,
  Snowflake,
  Sparkles,
  Tent,
  Umbrella,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { type Offer, type ReadyList, readyLists, typedAs } from "./starters";

type AddFor = (personId: string | null, input: string) => Promise<unknown>;

const CHIP =
  "label-tiny press cursor-pointer rounded-full border border-border px-3 py-2 text-muted-foreground hover:text-foreground";

/** A picture per list, so the panel can be scanned instead of read. */
const PICTURES: Record<string, LucideIcon> = {
  basics: Luggage,
  cold: Snowflake,
  snow: MountainSnow,
  roadtrip: Car,
  city: Building2,
  beach: Umbrella,
  hiking: Mountain,
  formal: Sparkles,
  work: Briefcase,
  abroad: Globe,
  gym: Dumbbell,
  festival: Music,
  camping: Tent,
  kids: Baby,
  undergarments: Shirt,
  toiletries: ShowerHead,
  "hair-makeup": Scissors,
  health: HeartPulse,
};

/**
 * One ready-made list as a panel of names. A tap adds that one thing straight
 * away, so nobody ends up with a list of things they do not own.
 */
function ReadyListPanel({
  list,
  personId,
  listed,
  onAdd,
}: {
  list: ReadyList;
  /** Whose things are being added, as the add box has it. */
  personId: string | null;
  /** Names already on the list, lower case. */
  listed: Set<string>;
  onAdd: AddFor;
}) {
  const [added, setAdded] = useState<string[]>([]);
  const [extras, setExtras] = useState(false);
  const [, startTransition] = useTransition();
  const have = (offer: Offer) =>
    listed.has(offer.name.toLowerCase()) || added.includes(offer.name);
  const shown = list.offers.filter((offer) => extras || !offer.extra);
  const hidden = list.offers.length - shown.length;
  const missing = shown.filter((offer) => !have(offer));

  function send(owner: string | null, offers: Offer[]) {
    if (offers.length === 0) return;
    const names = offers.map((offer) => offer.name);
    setAdded((now) => [...now, ...names]);
    startTransition(async () => {
      // A thing that did not save goes back to being offered.
      if (!(await saved(() => onAdd(owner, typedAs(offers))))) {
        setAdded((now) => now.filter((name) => !names.includes(name)));
      }
    });
  }

  function add(offers: Offer[]) {
    if (personId !== EACH_PERSON) return send(personId, offers);
    // "Each of us" gives everyone their own socks, but one toothpaste.
    send(
      null,
      offers.filter((offer) => offer.shared),
    );
    send(
      EACH_PERSON,
      offers.filter((offer) => !offer.shared),
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Tap what you are taking. Each one goes on the list as you tap it.
      </p>
      <ul className="flex flex-wrap gap-2">
        {shown.map((offer) => {
          const words = (
            <>
              {offer.name}
              {offer.quantity > 1 && (
                <span className="text-muted-foreground">×{offer.quantity}</span>
              )}
            </>
          );
          return (
            <li key={offer.name}>
              {have(offer) ? (
                <span className="chip border-transparent bg-brand/10 text-muted-foreground">
                  <Check className="size-3.5 text-brand" aria-hidden />
                  {words}
                  <span className="sr-only">is on the list</span>
                </span>
              ) : (
                <button
                  type="button"
                  className="chip press cursor-pointer"
                  onClick={() => add([offer])}
                >
                  <Plus className="size-3.5" aria-hidden />
                  {words}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {missing.length === 0 && (
        <p className="text-sm font-medium">All of these are on the list.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {missing.length > 1 && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => add(missing)}
          >
            Add all {missing.length}
          </button>
        )}
        {hidden > 0 && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => setExtras(true)}
          >
            {hidden} more {hidden === 1 ? "idea" : "ideas"}
          </button>
        )}
      </div>
    </div>
  );
}

/** Every ready-made list in one panel: pick one, tick things, step back. */
function AllLists({
  groups,
  kits,
  ...rest
}: {
  groups: ReadyList[];
  kits: ReadyList[];
  personId: string | null;
  listed: Set<string>;
  onAdd: AddFor;
}) {
  const [open, setOpen] = useState<ReadyList | null>(null);
  if (open) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-2 font-semibold hover:bg-foreground/5"
          onClick={() => setOpen(null)}
        >
          <ArrowLeft className="size-4" aria-hidden />
          <span className="sr-only">Back to all lists from</span>
          {open.label}
        </button>
        <ReadyListPanel key={open.key} list={open} {...rest} />
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {[
        { title: "By kind of trip", lists: kits },
        { title: "Easy to forget", lists: groups },
      ].map(({ title, lists }) => (
        <section key={title} aria-label={title}>
          <h3 className="eyebrow pb-1">{title}</h3>
          <ul className="grid grid-cols-2 gap-x-5 sm:grid-cols-3">
            {lists.map((list) => {
              const on = list.offers.filter((offer) =>
                rest.listed.has(offer.name.toLowerCase()),
              ).length;
              const Picture = PICTURES[list.key] ?? Backpack;
              return (
                <li key={list.key} className="border-b border-border">
                  <button
                    type="button"
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-left hover:bg-foreground/5"
                    onClick={() => setOpen(list)}
                  >
                    <Picture
                      className="size-[18px] shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 leading-tight">
                      {list.label}
                    </span>
                    {on > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-sm text-brand">
                        <Check className="size-3.5" aria-hidden />
                        {on}
                        <span className="sr-only">on the list</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

type ListsProps = {
  /** How long the trip is, which decides how many socks. */
  days: number;
  personId: string | null;
  /** Names already on the list, lower case. */
  listed: string[];
  onAdd: AddFor;
};

/** Every ready-made list behind one icon, for the end of the add box. */
export function ListsButton({ days, personId, listed, onAdd }: ListsProps) {
  const lists = useMemo(() => readyLists(days), [days]);
  return (
    <Sheet
      title="Ready-made lists"
      triggerLabel="Ready-made lists"
      triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground"
      trigger={<ListPlus className="size-5" aria-hidden />}
    >
      <AllLists
        {...lists}
        personId={personId}
        listed={new Set(listed)}
        onAdd={onAdd}
      />
    </Sheet>
  );
}

/**
 * The row under the add box. The first button holds every ready-made list;
 * the ones most often needed sit beside it, one tap away.
 */
export function ReadyLists({ days, personId, listed, onAdd }: ListsProps) {
  const { groups, kits } = useMemo(() => readyLists(days), [days]);
  const rest = { personId, listed: new Set(listed), onAdd };
  const close = [...kits.filter((kit) => kit.key === "basics"), ...groups];
  return (
    <ul
      aria-label="Ready-made lists"
      // The right edge fades out, which is what says the row slides.
      className="-mx-1 flex items-center gap-1.5 overflow-x-auto pr-8 pl-1 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none]"
    >
      <li className="shrink-0">
        <Sheet
          title="Ready-made lists"
          triggerClassName={`${CHIP} inline-flex items-center gap-1.5 text-foreground`}
          trigger={
            <>
              <ListPlus className="size-3.5" aria-hidden />
              Lists
            </>
          }
        >
          <AllLists groups={groups} kits={kits} {...rest} />
        </Sheet>
      </li>
      {close.map((list) => (
        <li key={list.key} className="shrink-0">
          <Sheet
            title={list.label}
            trigger={list.label}
            triggerClassName={CHIP}
          >
            <ReadyListPanel list={list} {...rest} />
          </Sheet>
        </li>
      ))}
    </ul>
  );
}
