"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { frost } from "@/components/kit/day/frost";
import { Skeleton } from "@/components/ui/skeleton";
import type { PickGroup } from "@/features/packing/pick/pick";
import { PickPanel } from "@/features/packing/pick/pick-panel";
import { scenePostcard } from "@/features/pictures/scene-files";
import { cn } from "@/lib/utils";
import styles from "./from-old.module.css";
import {
  countPicked,
  type OldTrip,
  pickedAtFirst,
  sayPicked,
  type WhatCame,
} from "./what-came";

/** What comes along from which trip. */
export type Bringing = {
  trip: OldTrip;
  picked: string[];
  /** In words: "58 things, 2 places". */
  says: string;
};

type Look = (tripId: string) => Promise<WhatCame>;

/** What was on a trip, and the same as it is shown. */
type Came = { all: WhatCame; groups: PickGroup[] };

/**
 * On "Where to?": the trips that are over, to start from one of them. A tap
 * opens what was on it, to say what stays home, and from then on one card
 * stands here for all that comes along. Nothing is saved before Start.
 */
export function FromOld({
  trips,
  lookInto,
  bringing,
  onBringing,
}: {
  /** The latest first. */
  trips: OldTrip[];
  lookInto: Look;
  bringing: Bringing | null;
  onBringing: (bringing: Bringing | null) => void;
}) {
  const [open, setOpen] = useState<OldTrip | null>(null);
  const [came, setCame] = useState<Record<string, Came>>({});
  // For each trip, so that closing the panel by accident loses no choice.
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [isStuck, setIsStuck] = useState(false);

  async function show(trip: OldTrip) {
    setOpen(trip);
    if (came[trip.id]) return;
    setIsStuck(false);
    try {
      // The pictures come with the first list, so the page is light without.
      const [all, { groupsOf }] = await Promise.all([
        lookInto(trip.id),
        import("./groups"),
      ]);
      const groups = groupsOf(all, trip.scene.startsWith("snowy"));
      setCame((others) => ({ ...others, [trip.id]: { all, groups } }));
      setPicks((others) => ({ ...others, [trip.id]: pickedAtFirst(all) }));
    } catch (error) {
      console.error(error);
      setIsStuck(true);
    }
  }

  /** The card says what stays home as the panel does, however it is closed. */
  function close(trip: OldTrip) {
    setOpen(null);
    if (bringing?.trip.id !== trip.id || !came[trip.id]) return;
    const picked = picks[trip.id];
    const says = sayPicked(countPicked(came[trip.id].all, picked));
    onBringing(says ? { trip, picked, says } : null);
  }

  if (trips.length === 0) return null;
  return (
    <>
      {bringing ? (
        <div className={styles.along}>
          <button
            type="button"
            className="press flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
            onClick={() => show(bringing.trip)}
          >
            <Postcard trip={bringing.trip} className={styles.stamp} />
            <span className="min-w-0">
              <span className="block text-[15px] leading-5 font-extrabold">
                {bringing.says}
              </span>
              <span className="as-typed block truncate text-[13px] leading-4.5 font-semibold text-muted-foreground">
                From {bringing.trip.name}
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label={`Bring nothing from ${bringing.trip.name}`}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl"
            onClick={() => onBringing(null)}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ) : (
        <section
          aria-labelledby="from-old"
          className={cn(frost("button"), styles.trips)}
        >
          <h2 id="from-old" className="px-3.5 pb-2 text-[15px] font-extrabold">
            Or start from an old trip
          </h2>
          <ul className={styles.row}>
            {trips.map((trip) => (
              <li key={trip.id}>
                <button
                  type="button"
                  className="press block w-full cursor-pointer rounded-xl text-left"
                  onClick={() => show(trip)}
                >
                  <Postcard trip={trip} className={styles.card} />
                  <span className="as-typed mt-1.5 line-clamp-2 text-[13px] leading-4.5 font-bold">
                    {trip.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {open && (
        <WhatComes
          key={open.id}
          came={came[open.id] ?? null}
          picked={picks[open.id] ?? []}
          onPicked={(ids) => setPicks({ ...picks, [open.id]: ids })}
          onRetry={isStuck ? () => show(open) : null}
          onBring={(says) => {
            onBringing({ trip: open, picked: picks[open.id], says });
            setOpen(null);
          }}
          onClose={() => close(open)}
        />
      )}
    </>
  );
}

function Postcard({ trip, className }: { trip: OldTrip; className: string }) {
  return (
    // biome-ignore lint/performance/noImgElement: a small picture, already the size it is shown at
    <img
      src={scenePostcard(trip.scene)}
      alt=""
      loading="lazy"
      draggable={false}
      className={className}
    />
  );
}

/** What was on one old trip, in the panel where things are picked. */
function WhatComes({
  came,
  picked,
  onPicked,
  onRetry,
  onBring,
  onClose,
}: {
  /** Null while it is on its way. */
  came: Came | null;
  picked: string[];
  onPicked: (ids: string[]) => void;
  /** Set when it didn't come. */
  onRetry: (() => void) | null;
  onBring: (says: string) => void;
  onClose: () => void;
}) {
  const says = came ? sayPicked(countPicked(came.all, picked)) : "";
  return (
    <PickPanel
      title="What comes along?"
      line="Tap what stays home."
      groups={came?.groups ?? []}
      picked={picked}
      onPicked={onPicked}
      button={came && (says ? `Bring ${says}` : "Pick something first")}
      onDone={() => onBring(says)}
      onClose={onClose}
    >
      {!came &&
        (onRetry ? (
          <div role="alert" className="py-6 text-center">
            <p className="font-semibold">
              That list didn’t open. Check your connection.
            </p>
            <button
              type="button"
              className="btn btn-primary mt-4"
              onClick={onRetry}
            >
              Try again
            </button>
          </div>
        ) : (
          <Waiting />
        ))}
    </PickPanel>
  );
}

/** Tiles where the things will be, so nothing jumps when they come. */
function Waiting() {
  return (
    <output aria-label="Looking what was on it" className="block">
      {[4, 8].map((tiles) => (
        <span key={tiles} className="mb-5 block">
          <Skeleton className="my-3 h-4 w-24 rounded" />
          <span className="grid grid-cols-4 gap-2">
            {Array.from({ length: tiles }, (_, at) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: identical placeholders that never reorder
              <Skeleton key={at} className="h-15 rounded-xl" />
            ))}
          </span>
        </span>
      ))}
    </output>
  );
}
