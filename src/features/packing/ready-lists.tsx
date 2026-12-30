"use client";

import {
  ArrowLeft,
  Baby,
  Backpack,
  Briefcase,
  Brush,
  Building2,
  Car,
  Check,
  Droplet,
  Dumbbell,
  Globe,
  HeartPulse,
  type LucideIcon,
  Luggage,
  Mountain,
  MountainSnow,
  Music,
  Plus,
  Scissors,
  Shirt,
  ShowerHead,
  Smartphone,
  Snowflake,
  Sparkles,
  Tent,
  Umbrella,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { saved } from "@/components/save-failed";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { type Offer, type ReadyList, readyLists, typedAs } from "./starters";
import { nameKey } from "./words";

/** Adds the things and returns their ids. */
type AddFor = (personId: string | null, input: string) => Promise<string[]>;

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
  hair: Scissors,
  makeup: Brush,
  skin: Droplet,
  electronics: Smartphone,
  health: HeartPulse,
};

/** One name to tap, which turns into a tick once it is on the list. */
export function OfferChip({
  name,
  quantity = 1,
  have,
  onAdd,
}: {
  name: string;
  quantity?: number;
  have: boolean;
  onAdd: () => void;
}) {
  const words = (
    <>
      {name}
      {quantity > 1 && (
        <span className="text-muted-foreground">×{quantity}</span>
      )}
    </>
  );
  if (have) {
    return (
      <span className="chip border-transparent bg-brand/10 text-muted-foreground">
        <Check className="size-3.5 text-brand" aria-hidden />
        {words}
        <span className="sr-only">is on the list</span>
      </span>
    );
  }
  return (
    <button type="button" className="chip press cursor-pointer" onClick={onAdd}>
      <Plus className="size-3.5" aria-hidden />
      {words}
    </button>
  );
}

/**
 * One ready-made list as a panel of names. A tap adds that one thing straight
 * away, so nobody ends up with a list of things they do not own.
 */
function ReadyListPanel({
  list,
  personId,
  listed,
  onAdd,
  onAll,
}: {
  list: ReadyList;
  /** Whose things are being added, as the add box has it. */
  personId: string | null;
  /** Names already on the list, as `nameKey` has them. */
  listed: Set<string>;
  onAdd: AddFor;
  onAll: (ids: Promise<string[]>) => void;
}) {
  const [added, setAdded] = useState<string[]>([]);
  const [extras, setExtras] = useState(false);
  const have = (offer: Offer) =>
    listed.has(nameKey(offer.name)) || added.includes(offer.name);
  const shown = list.offers.filter((offer) => extras || !offer.extra);
  const hidden = list.offers.length - shown.length;
  const missing = shown.filter((offer) => !have(offer));

  async function send(owner: string | null, offers: Offer[]) {
    if (offers.length === 0) return [];
    const names = offers.map((offer) => offer.name);
    setAdded((now) => [...now, ...names]);
    let ids: string[] = [];
    const worked = await saved(async () => {
      ids = await onAdd(owner, typedAs(offers));
    });
    // A thing that did not save goes back to being offered.
    if (!worked) {
      setAdded((now) => now.filter((name) => !names.includes(name)));
    }
    return ids;
  }

  async function add(offers: Offer[]) {
    if (personId !== EACH_PERSON) return send(personId, offers);
    // "Each of us" gives everyone their own socks, but one toothpaste.
    const ids = await Promise.all([
      send(
        null,
        offers.filter((offer) => offer.shared),
      ),
      send(
        EACH_PERSON,
        offers.filter((offer) => !offer.shared),
      ),
    ]);
    return ids.flat();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Tap what you are taking. Each one goes on the list as you tap it.
      </p>
      <ul className="flex flex-wrap gap-2">
        {shown.map((offer) => (
          <li key={offer.name}>
            <OfferChip
              name={offer.name}
              quantity={offer.quantity}
              have={have(offer)}
              onAdd={() => add([offer])}
            />
          </li>
        ))}
      </ul>
      {missing.length === 0 && (
        <p className="text-sm font-medium">All of these are on the list.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {missing.length > 1 && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => onAll(add(missing))}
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

/**
 * Every ready-made list: pick one, tap things, step back. It stays in the
 * panel it is in, so there is never a panel on top of a panel.
 */
export function ReadyLists({
  days,
  personId,
  listed: names,
  opensOn,
  onAdd,
  onAll,
  back,
}: {
  /** How long the trip is, which decides how many socks. */
  days: number;
  personId: string | null;
  /** Names already on the list. */
  listed: string[];
  /** The list to start on, by its key. */
  opensOn?: string;
  onAdd: AddFor;
  /** A whole list was added at once, and is on its way. */
  onAll: (ids: Promise<string[]>) => void;
  /** The way back to where this was opened from, while no list is open. */
  back?: ReactNode;
}) {
  const { groups, kits } = useMemo(() => readyLists(days), [days]);
  const listed = new Set(names.map(nameKey));
  const [open, setOpen] = useState<ReadyList | null>(
    () => [...kits, ...groups].find((list) => list.key === opensOn) ?? null,
  );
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
        <ReadyListPanel
          key={open.key}
          list={open}
          personId={personId}
          listed={listed}
          onAdd={onAdd}
          onAll={onAll}
        />
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {back}
      {[
        { title: "By kind of trip", lists: kits },
        { title: "Easy to forget", lists: groups },
      ].map(({ title, lists }) => (
        <section key={title} aria-label={title}>
          <h3 className="eyebrow pb-1">{title}</h3>
          <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-3 lg:grid-cols-2">
            {lists.map((list) => {
              const on = list.offers.filter((offer) =>
                listed.has(nameKey(offer.name)),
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
                      <span className="shrink-0 text-sm font-bold text-brand">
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
