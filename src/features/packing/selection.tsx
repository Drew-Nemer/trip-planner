"use client";

import { Check, FolderInput, PackageCheck, Plus, X } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { checkConnection } from "@/components/connection";
import { DragArea } from "@/components/kit/motion";
import { useOnlyNotice } from "@/components/kit/toast";
import {
  announceSaved,
  saved,
  savedOr,
  withSignal,
} from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import { newsFor } from "@/features/offline/box";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import type { Bag, PackingItem } from "@/lib/database.types";
import {
  type Destination,
  moveItems,
  packFor,
  putBagIn,
  restoreItems,
} from "./actions";
import { askAlso, askLess } from "./asking";
import type { BagOnTrip } from "./bags";
import { readDrop } from "./drop";
import { inNoBag } from "./group";
import { keepBags, keptBags, withBags } from "./kept-bags";
import { keptNames } from "./kept-names";
import { type Leg, type Place, placeOf } from "./leg";
import { withNames } from "./rename";
import { keepSaid, type SaidBags, saidBagFor } from "./room/said-bags";
import { bagsToAsk, sureBagFor } from "./room/where";
import { secondTaps } from "./second-tap";
import { isDraft } from "./typing";
import { useResting } from "./use-resting";
import { isWearing } from "./wearing";

/**
 * What changes about some things, by id, shown before it is saved. A thing
 * that is not on the list yet is given whole, and shows at its end.
 */
export type Changes = Map<string, Partial<PackingItem>>;

function withChanges(now: PackingItem[], changes: Changes): PackingItem[] {
  const known = new Set(now.map((item) => item.id));
  const fresh = [...changes.values()].filter(
    (item): item is PackingItem => item.id !== undefined && !known.has(item.id),
  );
  return [
    ...now.map((item) => {
      const change = changes.get(item.id);
      if (!change) return item;
      // Going in now makes it the newest in the bag, not as old as its last tick.
      const goesIn = change.packed && !item.packed;
      return { ...item, ...(goesIn && JUST_NOW), ...change };
    }),
    ...fresh,
  ];
}
const JUST_NOW = { packed_at: null, home_at: null };

type Notice = {
  text: string;
  undo?: () => void;
  /** The one thing it is about, which can be changed from here. */
  about?: string;
  /** What one tap ticked, for its next part to be added to. */
  ticked?: Ticked;
  /** It says that Undo didn't work, and stays to try again. */
  isWaiting?: boolean;
};

type Ticked = {
  ids: string[];
  /** What puts those that went to another bag back where they were. */
  putBack: (() => void)[];
  /** The bag they all went in. */
  into?: string;
};

/** What else a tick comes with. */
type Along = {
  /** Returns those that went to another bag with it. */
  putBack?: () => void;
  /** The bag they went in. */
  into?: string;
  /** One tap packed things in several bags, and this is not the first. */
  isNextPart?: boolean;
};

/** Things that were ticked before anyone said which bag they are in. */
export type Asking = {
  items: PackingItem[];
  /** The bags they could be in. */
  among: BagOnTrip[];
  /** What was tapped last, which the question stands beside. */
  beside: { on: Element | null; getBoundingClientRect: () => DOMRect };
};

type Selection = {
  spaceKey: string;
  tripId: string;
  /** The trip's first and last day. */
  starts: string;
  ends: string;
  /** Which set of ticks is on screen: the way out, or the way home. */
  leg: Leg;
  /** Every item on the trip, `packed` being its tick for that leg. */
  items: PackingItem[];
  /** Those someone has on when they leave: not packed, and not left to pack. */
  wearing: ReadonlySet<string>;
  /** What was on that list and is not coming after all. */
  gone: PackingItem[];
  /** The bags coming on this trip, and which lies in which. */
  bags: BagOnTrip[];
  /** Saved bags that are not coming yet. */
  more: Bag[];
  selecting: boolean;
  chosen: ReadonlySet<string>;
  start: () => void;
  stop: () => void;
  toggle: (id: string) => void;
  setMany: (ids: string[], on: boolean) => void;
  /** Does something straight away, then says so and offers to undo it. */
  run: (
    text: string,
    action: () => Promise<unknown>,
    undo?: () => Promise<unknown>,
  ) => void;
  /**
   * The thing as it lay before the taps of this moment. A ticked one keeps its
   * place until she stops: see `useResting`. Only for where a thing goes on
   * the screen. What it looks like, and the counts, take the thing itself.
   */
  asItLay: (item: PackingItem) => PackingItem;
  /**
   * The keys of what was added below the things in this moment, by `nameKey`.
   * It counts already, and lies among them once she stops: see `useResting`.
   */
  coming: ReadonlySet<string>;
  comes: (name: string) => void;
  /** Ticks one thing, or unticks it. In no bag, it goes in one or she is asked. */
  tick: (id: string, packed: boolean) => void;
  /** Ticks everything named here, with one Undo, and is done picking. */
  tickAll: (ids: string[], where?: string) => void;
  /** Which bag it is, while that is asked. See `WhichBag`. */
  asking: Asking | null;
  /** Null is no bag yet. Without an answer nothing is ticked. */
  answer: (bagId?: string | null) => void;
  /** Packs one thing in a bag. */
  putIn: (id: string, bagId: string) => void;
  /**
   * Moves things to a bag, or out of them all, and ticks or unticks them if
   * `packed` is given.
   */
  move: (ids: string[], to: Destination, packed?: boolean) => void;
  /** Inside a transition: shows changes until what they wait for is saved. */
  show: (changes: Changes) => void;
  /**
   * Says something in the notice at the foot, and can offer to undo it, or to
   * change the one thing it is about.
   */
  say: (text: string, undo?: () => Promise<unknown>, about?: string) => void;
  /** The thing whose panel is open, from wherever it was opened. */
  editing: string | null;
  edit: (id: string | null) => void;
};

const SelectionContext = createContext<Selection | null>(null);

/** What the packing page shares with its buttons, bars and panels. */
export function usePacking(): Selection {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error("Used outside PackingSelection");
  return selection;
}

/** Moving things into a bag ticks them, unless this was switched off. */
const PLAN_ONLY = "move-without-packing";
const NOTICE_MS = 7000;
/** Time to walk back to where there is signal. */
const WAITING_MS = 60_000;
const NOTICE_BUTTON =
  "min-h-10 shrink-0 cursor-pointer rounded-full bg-background/15 px-3.5 font-semibold hover:bg-background/25";
/** A hold that never went anywhere is not a drop, even if a bag is under it. */
const CARRIED_FAR = 24;
const things = (count: number) =>
  `${count} ${count === 1 ? "thing" : "things"}`;
/** "Board game", or "3 things". */
export const nameOf = (some: PackingItem[]) =>
  some.length === 1 ? some[0].name : things(some.length);
/** Longer than this, a name would push the bag it went in off the notice. */
const LONG = 48;
export const inShort = (text: string) =>
  text.length > LONG ? `${text.slice(0, LONG).trimEnd()}…` : text;
const onlyOne = (some: PackingItem[]) =>
  some.length === 1 ? some[0].id : undefined;
const inBag = (bagId: string | null): Destination => ({
  bagId,
  newBag: null,
  pocket: null,
});

/** What a question about the thing that was just tapped stands beside. */
function besideOf(tapped: Element | null): Asking["beside"] {
  const on = tapped?.closest("button, li") ?? tapped;
  const was = on?.getBoundingClientRect() ?? new DOMRect();
  return {
    on,
    // A find is gone from its line once it is tapped.
    getBoundingClientRect: () =>
      on?.isConnected ? on.getBoundingClientRect() : was,
  };
}

/** Runs a save that nothing hangs on, and only answers whether it worked. */
async function tried(save: () => Promise<unknown>): Promise<boolean> {
  try {
    await withSignal(save);
    announceSaved();
    return true;
  } catch {
    return false;
  }
}

/**
 * Holds which items are picked while several are moved or ticked at once,
 * and shows the bar of actions and the "done, undo?" notice. Wraps the
 * packing page.
 */
export function PackingSelection({
  spaceKey,
  tripId,
  starts,
  ends,
  leg,
  readAt,
  items: savedItems,
  worn,
  gone,
  bags,
  more,
  children,
}: {
  spaceKey: string;
  tripId: string;
  starts: string;
  ends: string;
  leg: Leg;
  /** When the page was read. What was saved from here since shows over it. */
  readAt: string;
  /** Every item on the trip, so a move can be undone. */
  items: PackingItem[];
  /** What the look for the ride there is made of: see `wornThere`. */
  worn: string[];
  /** What was on that list and is not coming after all. */
  gone: PackingItem[];
  /** The bags coming on this trip, and which lies in which. */
  bags: BagOnTrip[];
  /** Saved bags that are not coming yet. */
  more: Bag[];
  children: ReactNode;
}) {
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, startTransition] = useTransition();
  // A tick, a picked bag and a new name are kept on this phone and sent when
  // there is signal.
  const { ticks, tick: keepTick } = useTicks(spaceKey);
  const box = useSyncExternalStore(
    keptBags.follow,
    () => keptBags.of(spaceKey),
    keptBags.none,
  );
  const names = useSyncExternalStore(
    keptNames.follow,
    () => keptNames.of(spaceKey),
    keptNames.none,
  );
  const kept = useMemo(() => {
    const named = withNames(savedItems, newsFor(names, readAt));
    return withBags(withTicks(named, ticks, leg), newsFor(box, readAt), [
      ...bags,
      ...more,
    ]);
  }, [savedItems, names, ticks, leg, box, readAt, bags, more]);
  // A move shows at once and is saved behind it. If saving fails, the things
  // go back to where they were.
  const [items, showChanges] = useOptimistic(kept, withChanges);
  const { asItLay, rest, coming, comes, touched, justCame } = useResting();
  const wearing = useMemo(() => {
    const those = new Set(worn);
    return new Set(
      items
        .filter((item) => isWearing(asItLay(item), those))
        .map(({ id }) => id),
    );
  }, [items, worn, asItLay]);
  const [editing, edit] = useState<string | null>(null);
  /**
   * Takes something back. When that can't be saved, the notice says why and
   * still has its Undo: a deleted thing would be gone otherwise, for want of
   * signal in that one moment. `show` puts it back on the screen first.
   */
  const undoIt = useCallback(
    (undo: () => Promise<unknown>, show?: () => void) => {
      startTransition(async () => {
        show?.();
        const isBack = await savedOr(undo, (why) =>
          setNotice({
            text: why,
            undo: () => undoIt(undo, show),
            isWaiting: true,
          }),
        );
        if (isBack) setNotice({ text: "Put back" });
      });
    },
    [],
  );
  const say = useCallback<Selection["say"]>(
    (text, undo, about) => {
      setNotice({ text, about, undo: undo && (() => undoIt(undo)) });
    },
    [undoIt],
  );
  const [asking, setAsking] = useState<Asking | null>(null);
  /** The bags she said, so that it is asked once and not for each alike thing. */
  const said = useRef<SaidBags>(new Map());
  const pressed = useRef({ x: 0, y: 0 });
  const tapped = useRef<Element | null>(null);
  const carried = useRef(0);
  /** What is let go over a bag is in there at once. */
  const isDrop = useRef(false);
  const [taps] = useState(() => secondTaps());
  const again = useRef(false);
  /** Something moves, or a question opens, under the finger that tapped. */
  const changed = useCallback(() => {
    const { seen } = taps.changed(pressed.current);
    requestAnimationFrame(() => requestAnimationFrame(seen));
  }, [taps]);

  useOnlyNotice(notice, () => setNotice(null));
  useEffect(() => {
    if (!notice) return;
    const stays = notice.isWaiting ? WAITING_MS : NOTICE_MS;
    const hide = setTimeout(() => setNotice(null), stays);
    return () => clearTimeout(hide);
  }, [notice]);

  const stop = useCallback(() => {
    setSelecting(false);
    setChosen(new Set());
  }, []);
  const toggle = useCallback((id: string) => {
    setChosen((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const setMany = useCallback((ids: string[], on: boolean) => {
    setChosen((now) => {
      const next = new Set(now);
      for (const id of ids) on ? next.add(id) : next.delete(id);
      return next;
    });
  }, []);
  const run = useCallback<Selection["run"]>(
    (text, action, undo) => {
      startTransition(async () => {
        if (await saved(action)) say(text, undo);
      });
    },
    [say],
  );

  /** Changes things: on screen first, then saved, then offered to undo. */
  const place = useCallback(
    (
      some: PackingItem[],
      change: Partial<Place>,
      text: string,
      save: () => Promise<unknown>,
    ) => {
      startTransition(async () => {
        showChanges(new Map(some.map(({ id }) => [id, change])));
        if (!(await saved(save))) return;
        const before = some.map(placeOf);
        setNotice({
          text,
          about: onlyOne(some),
          undo: () =>
            undoIt(
              () => restoreItems(spaceKey, before, leg),
              () => showChanges(new Map(before.map((was) => [was.id, was]))),
            ),
        });
      });
    },
    [spaceKey, leg, showChanges, undoIt],
  );
  /**
   * Ticks things, or unticks them, then offers to undo it. Undo takes back what
   * this one tap did and not the taps before it, which can be many.
   */
  const tickThese = useCallback(
    (
      some: PackingItem[],
      packed: boolean,
      text: string,
      { putBack, into, isNextPart }: Along = {},
    ) => {
      const those = some.filter((item) => item.packed !== packed);
      const ids = those.map(({ id }) => id);
      if (ids.length > 0) keepTick(ids, packed, leg);
      if (!isDrop.current) rest(those);
      // A question goes on about the things that are still without a bag.
      setAsking((now) => {
        const items = now ? askLess(now.items, some) : [];
        return now && items.length > 0 ? { ...now, items } : null;
      });
      changed();
      setNotice((now) => {
        const before = isNextPart ? now?.ticked : undefined;
        const all = [...new Set([...(before?.ids ?? []), ...ids])];
        const back = [
          ...(before?.putBack ?? []),
          ...(putBack ? [putBack] : []),
        ];
        const at = !before || before.into === into ? into : undefined;
        return {
          text: before
            ? `Packed ${things(all.length)}${at ? ` in ${at}` : ""}`
            : text,
          about: before ? undefined : onlyOne(some),
          ticked: { ids: all, putBack: back, into: at },
          undo: () => {
            if (all.length > 0) keepTick(all, !packed, leg);
            for (const put of back) put();
            setNotice({ text: "Put back" });
          },
        };
      });
    },
    [keepTick, leg, changed, rest],
  );
  /**
   * The tick and the bag are both kept on this phone, so this needs no signal.
   * Only a bag that is new, or not coming yet, has to be saved right away.
   * Should that fail, the thing is still packed, only not in there.
   */
  const moveThese = useCallback(
    (
      ids: string[],
      to: Destination,
      packed?: boolean,
      isNextPart?: boolean,
    ) => {
      const some = items.filter(({ id }) => ids.includes(id) && !isDraft(id));
      if (some.length === 0) return;
      const pocket = to.pocket ?? null;
      const known = [...bags, ...more].find(({ id }) => id === to.bagId);
      const bag = to.newBag ?? known?.name ?? null;
      const what = inShort(nameOf(some));
      const where = pocket ? `${bag}, ${pocket}` : bag;
      const text = !bag
        ? `Took ${what} out${packed === undefined ? " of the bag" : ""}`
        : packed
          ? `Packed ${what} in ${where}`
          : `Moved ${what} to ${where}`;
      const onlyMoves =
        packed === undefined || some.every((item) => item.packed === packed);

      const isComing =
        !bag ||
        (bags.some(({ id }) => id === to.bagId) &&
          (!pocket || known?.pockets.includes(pocket)));
      if (isComing) {
        const { bagId } = to;
        keepBags(
          spaceKey,
          tripId,
          some.map(({ id, bag_id }) => ({ id, from: bag_id, bagId, pocket })),
        );
        const putBack = () =>
          keepBags(
            spaceKey,
            tripId,
            some.map(({ id, bag_id, pocket }) => ({
              id,
              from: bagId,
              bagId: bag_id,
              pocket,
            })),
          );
        if (!onlyMoves) {
          return tickThese(some, packed, text, {
            putBack,
            into: where ?? undefined,
            isNextPart,
          });
        }
        setNotice({
          text,
          about: onlyOne(some),
          undo: () => {
            putBack();
            setNotice({ text: "Put back" });
          },
        });
        return;
      }

      const change = { bag_id: to.bagId, bag, pocket };
      const save = () =>
        moveItems(
          spaceKey,
          tripId,
          some.map(({ id }) => id),
          to,
        );
      if (onlyMoves) return place(some, change, text, save);
      const before = some.map(placeOf);
      const putBack = () =>
        startTransition(async () => {
          showChanges(new Map(before.map((was) => [was.id, was])));
          await tried(() => restoreItems(spaceKey, before, leg));
        });
      tickThese(some, packed, text, { putBack, isNextPart });
      startTransition(async () => {
        showChanges(new Map(some.map(({ id }) => [id, change])));
        if (await tried(save)) return;
        const why = (await checkConnection()) ? "try again" : "no signal";
        setNotice((now) =>
          now && (now.text === text || now.ticked)
            ? { ...now, text: `Packed, but not in ${bag}: ${why}` }
            : now,
        );
      });
    },
    [items, bags, more, spaceKey, tripId, leg, place, tickThese, showChanges],
  );
  const move = useCallback<Selection["move"]>(
    (ids, to, packed) => moveThese(ids, to, packed),
    [moveThese],
  );
  const putIn = useCallback<Selection["putIn"]>(
    (id, bagId) => moveThese([id], inBag(bagId), true),
    [moveThese],
  );
  /**
   * Packs things. One that is in no bag goes in the bag that is clearly meant,
   * else in the one she says, before anything is ticked. What she says holds
   * for what comes next, until she takes something back.
   */
  const pack = useCallback(
    (some: PackingItem[], where?: string, now?: string | null) => {
      const loose = bags.length > 0 ? inNoBag(some, bags) : [];
      const isUnsure = (item: PackingItem) => !sureBagFor(item, bags);
      const unsure = loose.filter(isUnsure);
      if (now !== undefined) {
        for (const item of unsure) {
          // "No bag yet" is said of one thing. The next may well have a bag.
          if (now) keepSaid(said.current, item, now);
        }
      }
      const saidFor = (item: PackingItem) => {
        if (now !== undefined) return now;
        const bagId = saidBagFor(said.current, item, bags);
        return bagsToAsk([item], bags).find(({ id }) => id === bagId)?.id;
      };
      if (unsure.some((item) => saidFor(item) === undefined)) {
        const beside = besideOf(tapped.current);
        changed();
        setAsking((now) => {
          const items = askAlso(now?.items ?? [], some);
          if (items.length === 0) return null;
          const among = bagsToAsk(inNoBag(items, bags).filter(isUnsure), bags);
          return { items, among, beside };
        });
        return;
      }
      const parts = new Map<string | null, PackingItem[]>();
      for (const item of some) {
        const to = loose.includes(item)
          ? (sureBagFor(item, bags)?.id ?? saidFor(item) ?? null)
          : null;
        parts.set(to, [...(parts.get(to) ?? []), item]);
      }
      for (const [at, [bagId, part]] of [...parts].entries()) {
        const isNextPart = at > 0;
        if (bagId) {
          const ids = part.map(({ id }) => id);
          moveThese(ids, inBag(bagId), true, isNextPart);
          continue;
        }
        const bag = where ?? (part.length === 1 ? part[0].bag : null);
        const into = part.some((item) => loose.includes(item))
          ? ", no bag yet"
          : bag
            ? ` in ${bag}`
            : "";
        tickThese(part, true, `Packed ${nameOf(part)}${into}`, { isNextPart });
      }
      if (selecting) stop();
    },
    [bags, moveThese, tickThese, selecting, stop, changed],
  );
  const answer = useCallback<Selection["answer"]>(
    (bagId) => {
      setAsking(null);
      if (asking && bagId !== undefined) pack(asking.items, undefined, bagId);
    },
    [asking, pack],
  );
  const tick = useCallback<Selection["tick"]>(
    (id, packed) => {
      const item = items.find((one) => one.id === id);
      if (!item || item.packed === packed || isDraft(id)) return;
      if (packed) pack([item]);
      else tickThese([item], false, `Took ${item.name} out`);
    },
    [items, pack, tickThese],
  );
  const tickAll = useCallback<Selection["tickAll"]>(
    (ids, where) => {
      const some = items.filter(
        ({ id, packed }) => ids.includes(id) && !packed && !isDraft(id),
      );
      if (some.length > 0) pack(some, where);
      else stop();
    },
    [items, pack, stop],
  );

  /** Something was carried to a bag, or back out of one. */
  function letGo(itemId: string, target: string) {
    if (carried.current < CARRIED_FAR) return;
    const small = bags.find((bag) => bag.id === itemId);
    const into = bags.find((bag) => bag.id === target);
    if (small && into) {
      run(
        `${small.name} is in ${into.name}`,
        () => putBagIn(spaceKey, tripId, [small.id], into.id),
        () => putBagIn(spaceKey, tripId, [small.id], small.inside),
      );
      return;
    }
    const item = items.find((one) => one.id === itemId);
    if (!item) return;
    const around = bags.find((bag) => bag.id === item.bag_id)?.inside;
    const drop = readDrop(item, target, around);
    isDrop.current = true;
    if (drop.does === "tick") tick(item.id, true);
    if (drop.does === "untick") tick(item.id, false);
    if (drop.does === "bag") putIn(item.id, drop.bagId);
    if (drop.does === "out") move([item.id], inBag(null), false);
    isDrop.current = false;
  }

  const selection = useMemo(
    () => ({
      spaceKey,
      tripId,
      starts,
      ends,
      leg,
      items,
      wearing,
      gone,
      bags,
      more,
      selecting,
      chosen,
      start: () => setSelecting(true),
      stop,
      toggle,
      setMany,
      run,
      asItLay,
      coming,
      comes,
      tick,
      tickAll,
      asking,
      answer,
      putIn,
      move,
      show: showChanges,
      say,
      editing,
      edit,
    }),
    [
      spaceKey,
      tripId,
      starts,
      ends,
      leg,
      items,
      wearing,
      gone,
      bags,
      more,
      selecting,
      chosen,
      stop,
      toggle,
      setMany,
      run,
      asItLay,
      coming,
      comes,
      tick,
      tickAll,
      asking,
      answer,
      putIn,
      move,
      showChanges,
      say,
      editing,
    ],
  );

  return (
    <SelectionContext value={selection}>
      <DragArea onDrop={letGo} className="group/tray">
        <div
          onPointerDownCapture={(event) => {
            pressed.current = { x: event.clientX, y: event.clientY };
            again.current = taps.isAgain(pressed.current) || justCame(event);
            if (event.target instanceof Element) {
              tapped.current = event.target;
              // The empty place of what just went in closes all the same.
              if (!event.target.closest("[data-gap]")) touched();
            }
          }}
          onKeyDownCapture={({ target }) => {
            again.current = false;
            touched();
            if (target instanceof Element) tapped.current = target;
          }}
          onPointerUpCapture={(event) => {
            const { x, y } = pressed.current;
            carried.current = Math.hypot(event.clientX - x, event.clientY - y);
          }}
          onClickCapture={(event) => {
            if (!again.current) return;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          {children}
          {/* At the head on a phone: at the foot its Undo would come up under
              the thumb that goes on packing, in a list as much as where the
              bags are. Adding to the list, the line typed in is at the head.
              Beside the bags the names of the groups are at the head, and at the
              foot nothing can be tapped, until it asks what is forgotten. */}
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex flex-col items-center px-4 max-lg:group-has-data-[foot=count]/tray:top-[calc(var(--frame-top)+0.625rem)] max-lg:group-has-data-[foot=count]/tray:bottom-auto max-lg:group-has-data-[foot=adding]/tray:bottom-[calc(var(--frame-bottom)+5rem)] max-lg:group-has-data-[foot=picking]/tray:bottom-[calc(var(--frame-bottom)+0.75rem)] max-lg:group-has-data-[foot=hem]/tray:bottom-[calc(var(--frame-bottom)+0.25rem)] group-has-data-[foot=shelf]/tray:top-[calc(var(--frame-top)+0.625rem)] group-has-data-[foot=shelf]/tray:bottom-auto group-has-data-[foot=typing]/tray:top-[calc(var(--frame-top)+0.625rem)] group-has-data-[foot=typing]/tray:bottom-auto">
            <div className="flex max-w-full flex-col items-center gap-2 group-data-carrying/tray:invisible">
              {saving && !notice && (
                <output className="rounded-full bg-foreground px-4 py-2.5 text-sm font-medium text-background shadow-lg transition-opacity delay-500 starting:opacity-0">
                  Saving…
                </output>
              )}
              {notice && (
                <output
                  className={`pointer-events-auto flex max-w-[min(28rem,100%)] items-center gap-1.5 rounded-3xl bg-foreground py-1.5 pl-4 text-sm font-medium text-background shadow-lg ${notice.undo ? "pr-1.5" : "pr-4"}`}
                >
                  {/* All that was made of a dictated line is worth reading. */}
                  <span className="mr-1.5 line-clamp-4 min-w-0 py-1.5 leading-5 wrap-anywhere">
                    {notice.text}
                  </span>
                  {notice.about && (
                    <button
                      type="button"
                      className={NOTICE_BUTTON}
                      onClick={() => {
                        said.current.clear();
                        edit(notice.about ?? null);
                        setNotice(null);
                      }}
                    >
                      Edit
                    </button>
                  )}
                  {notice.undo && (
                    <button
                      type="button"
                      className={NOTICE_BUTTON}
                      onClick={() => {
                        const { undo } = notice;
                        said.current.clear();
                        setNotice(null);
                        undo?.();
                      }}
                    >
                      Undo
                    </button>
                  )}
                </output>
              )}
              {selecting && <SelectionBar />}
            </div>
          </div>
        </div>
      </DragArea>
    </SelectionContext>
  );
}

/** The actions for what is picked: move, tick, and leave. */
function SelectionBar() {
  const { chosen, stop, tickAll } = usePacking();
  const ids = [...chosen];

  return (
    <div
      role="toolbar"
      aria-label="Selected things"
      className="glass-strong pointer-events-auto flex max-w-full items-center gap-1 rounded-full p-1.5 shadow-lg"
    >
      <p
        className="pr-1 pl-2.5 text-sm font-semibold whitespace-nowrap"
        aria-live="polite"
      >
        {ids.length === 0 ? (
          "Tap things to pick them"
        ) : (
          <>
            {ids.length}
            <span className="max-[22.5rem]:sr-only"> picked</span>
          </>
        )}
      </p>
      {ids.length > 0 && (
        <>
          <Sheet
            title={`Move ${things(ids.length)}`}
            triggerClassName="btn btn-primary min-h-10 px-3 whitespace-nowrap"
            trigger={
              <>
                <FolderInput className="size-4 max-sm:hidden" aria-hidden />
                Move to…
              </>
            }
          >
            <MoveForm />
          </Sheet>
          <button
            type="button"
            className="btn btn-quiet min-h-10 px-3 whitespace-nowrap"
            onClick={() => tickAll(ids)}
          >
            <PackageCheck className="size-4 max-sm:hidden" aria-hidden />
            Packed
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="Stop picking"
        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent"
        onClick={stop}
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/** One of a few choices, as a chip that stays pressed. */
function Choice({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`chip cursor-pointer ${on ? "chip-on" : ""}`}
    >
      {children}
    </button>
  );
}

const NEW = "\u0000new";

/**
 * Where the picked things go: a bag and a pocket of it, in one step. Putting
 * things in a bag ticks them as packed, because that is what it usually
 * means; the switch underneath is for planning where things will go.
 */
function MoveForm() {
  const { bags, more, chosen, stop, move } = usePacking();
  // Undefined until a choice is made; null is "not in a bag".
  const [bagId, setBagId] = useState<string | null | undefined>(undefined);
  const [bagName, setBagName] = useState("");
  const [pocket, setPocket] = useState<string | null>(null);
  const [pocketName, setPocketName] = useState("");
  const [packToo, setPackToo] = useState(true);

  useEffect(() => {
    setPackToo(localStorage.getItem(PLAN_ONLY) !== "1");
  }, []);

  const bag = [...bags, ...more].find((known) => known.id === bagId);
  const newName = bagId === NEW ? bagName.trim() : "";
  const ready = bagId === null || Boolean(bag) || newName !== "";
  const toPocket = pocket === NEW ? pocketName.trim() || null : pocket;
  const ids = [...chosen];

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        const to = {
          bagId: bag?.id ?? null,
          newBag: newName || null,
          pocket: bag || newName ? toPocket : null,
        };
        move(ids, to, (bag || newName) && packToo ? true : undefined);
        event.currentTarget.closest("dialog")?.close();
        stop();
      }}
    >
      <fieldset>
        <legend className="field-label">Bag</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {[...bags, ...more].map((known) => (
            <Choice
              key={known.id}
              on={bagId === known.id}
              onClick={() => {
                setBagId(known.id);
                setPocket(null);
              }}
            >
              <span className="as-typed">{known.name}</span>
            </Choice>
          ))}
          <Choice
            on={bagId === NEW}
            onClick={() => {
              setBagId(NEW);
              setPocket(null);
            }}
          >
            <Plus className="size-4" aria-hidden />
            New bag
          </Choice>
          <Choice on={bagId === null} onClick={() => setBagId(null)}>
            No bag yet
          </Choice>
        </div>
        {bagId === NEW && (
          <input
            // biome-ignore lint/a11y/noAutofocus: the field appears because "New bag" was just tapped
            autoFocus
            className="input as-typed mt-3"
            aria-label="Name of the new bag"
            placeholder="Carry-on, backpack, tote…"
            maxLength={40}
            value={bagName}
            onChange={(event) => setBagName(event.target.value)}
          />
        )}
      </fieldset>

      {typeof bagId === "string" && (
        <fieldset>
          <legend className="field-label">Pocket</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Choice on={pocket === null} onClick={() => setPocket(null)}>
              No pocket
            </Choice>
            {(bag?.pockets ?? []).map((name) => (
              <Choice
                key={name}
                on={pocket === name}
                onClick={() => setPocket(name)}
              >
                <span className="as-typed">{name}</span>
              </Choice>
            ))}
            <Choice on={pocket === NEW} onClick={() => setPocket(NEW)}>
              <Plus className="size-4" aria-hidden />
              Pocket
            </Choice>
          </div>
          {pocket === NEW && (
            <input
              // biome-ignore lint/a11y/noAutofocus: the field appears because "Pocket" was just tapped
              autoFocus
              className="input as-typed mt-3"
              aria-label="Name of the new pocket"
              placeholder="Front pocket, lid, shoe bag…"
              maxLength={40}
              value={pocketName}
              onChange={(event) => setPocketName(event.target.value)}
            />
          )}
        </fieldset>
      )}

      {typeof bagId === "string" && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-[var(--brand)]"
            checked={packToo}
            onChange={(event) => {
              setPackToo(event.target.checked);
              localStorage.setItem(PLAN_ONLY, event.target.checked ? "0" : "1");
            }}
          />
          <span>
            Mark them packed too
            <span className="block text-xs text-muted-foreground">
              Untick to only plan where they will go.
            </span>
          </span>
        </label>
      )}

      <button
        type="submit"
        className="btn btn-primary w-full"
        disabled={!ready}
      >
        {typeof bagId === "string" && packToo ? "Pack" : "Move"}{" "}
        {things(ids.length)}
      </button>
    </form>
  );
}

/**
 * A row of the list. Normally it is whatever it wraps; while picking, it
 * becomes one big tick box so a thumb can run down the list.
 */
export function Selectable({
  id,
  name,
  detail,
  children,
}: {
  id: string;
  name: string;
  detail?: string;
  children: ReactNode;
}) {
  const { selecting, chosen, toggle } = usePacking();
  if (!selecting) return children;
  const on = chosen.has(id);
  return (
    <li>
      {/* biome-ignore lint/a11y/useSemanticElements: a native checkbox cannot hold the two-line label as its tap area */}
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => toggle(id)}
        className={`flex min-h-11 w-full cursor-pointer items-center rounded-xl text-left ${on ? "bg-brand-soft" : ""}`}
      >
        <span className="grid size-11 shrink-0 place-items-center">
          <span
            className={`grid size-6 place-items-center rounded-md border-2 ${
              on
                ? "border-brand bg-brand text-brand-foreground"
                : "border-muted-foreground/50 bg-card"
            }`}
          >
            {on && <Check className="size-4" strokeWidth={3} aria-hidden />}
          </span>
        </span>
        <span className="min-w-0 flex-1 py-2 pr-3">
          <span className="block truncate">{name}</span>
          {detail && (
            <span className="block truncate text-xs text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** While picking, a group's heading offers to take the whole group. */
export function SelectAll({ ids }: { ids: string[] }) {
  const { selecting, chosen, setMany } = usePacking();
  if (!selecting || ids.length === 0) return null;
  const all = ids.every((id) => chosen.has(id));
  return (
    <button
      type="button"
      className="-my-1.5 min-h-9 min-w-11 cursor-pointer rounded-full px-3 text-xs font-semibold text-foreground underline underline-offset-4 hover:bg-foreground/5"
      onClick={() => setMany(ids, !all)}
    >
      {all ? "None" : "All"}
    </button>
  );
}

/**
 * Starts a fresh set of ticks for the way home, or goes back to the way out.
 * Neither set is ever cleared, so it happens straight away, with Undo.
 */
export function LegButton({
  to,
  className,
  onDone,
  children,
}: {
  to: Leg;
  className: string;
  onDone?: () => void;
  children: ReactNode;
}) {
  const { spaceKey, tripId, leg, run } = usePacking();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onDone?.();
        run(
          to === "home" ? "Now packing to go home" : "Back to the way there",
          async () => {
            await packFor(spaceKey, tripId, to);
            // The button sits at the end of a long list; the new one starts
            // at the top.
            window.scrollTo({ top: 0 });
          },
          () => packFor(spaceKey, tripId, leg),
        );
      }}
    >
      {children}
    </button>
  );
}
