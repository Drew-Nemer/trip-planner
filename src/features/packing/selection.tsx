"use client";

import {
  Check,
  FolderInput,
  ListChecks,
  PackageCheck,
  Plus,
  X,
} from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { DragArea } from "@/components/kit/motion";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import type { Bag } from "@/lib/database.types";
import { moveItems, restoreItems, setPackedMany } from "./actions";
import { BagTray } from "./bag-tray";
import { readDrop } from "./drop";

/** As much of an item as moving it, and undoing that, needs. */
export type Placed = {
  id: string;
  name: string;
  bag_id: string | null;
  bag: string | null;
  pocket: string | null;
  packed: boolean;
};

type Notice = { text: string; undo?: () => Promise<unknown> };

type Selection = {
  spaceKey: string;
  tripId: string;
  items: Placed[];
  /** The bags coming on this trip. */
  bags: Bag[];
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
/** A hold that never went anywhere is not a drop, even if a bag is under it. */
const CARRIED_FAR = 24;
const things = (count: number) =>
  `${count} ${count === 1 ? "thing" : "things"}`;

/**
 * Holds which items are picked while several are moved or ticked at once,
 * and shows the bar of actions and the "done, undo?" notice. Wraps the
 * packing page.
 */
export function PackingSelection({
  spaceKey,
  tripId,
  items,
  bags,
  more,
  floating,
  children,
}: {
  spaceKey: string;
  tripId: string;
  /** Every item on the trip, so a move can be undone. */
  items: Placed[];
  /** The bags coming on this trip. */
  bags: Bag[];
  /** Saved bags that are not coming yet. */
  more: Bag[];
  /** Floats at the foot of the screen while nothing is being picked. */
  floating?: ReactNode;
  children: ReactNode;
}) {
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, startTransition] = useTransition();
  const pressed = useRef({ x: 0, y: 0 });
  const carried = useRef(0);

  useEffect(() => {
    if (!notice) return;
    const hide = setTimeout(() => setNotice(null), NOTICE_MS);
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
  const run = useCallback<Selection["run"]>((text, action, undo) => {
    startTransition(async () => {
      if (await saved(action)) setNotice({ text, undo });
    });
  }, []);

  /** Something was carried to a bag, or back out of one. */
  function letGo(itemId: string, target: string) {
    const item = items.find((one) => one.id === itemId);
    if (!item || carried.current < CARRIED_FAR) return;
    const drop = readDrop(item, target);
    const back = () => restoreItems(spaceKey, [item]);
    if (drop.does === "out") {
      const out = { bag_id: null, bag: null, pocket: null, packed: false };
      run(
        `Took ${item.name} out`,
        () => restoreItems(spaceKey, [{ ...item, ...out }]),
        back,
      );
    } else if (drop.does === "tick") {
      run(
        `Packed ${item.name}`,
        () => setPackedMany(spaceKey, [item.id], true),
        back,
      );
    } else if (drop.does === "bag") {
      const to = { bagId: drop.bagId, newBag: null, pocket: null };
      const bag = bags.find((one) => one.id === drop.bagId);
      run(
        `Packed ${item.name} in ${bag?.name ?? "the bag"}`,
        () => moveItems(spaceKey, tripId, [item.id], to, true),
        back,
      );
    }
  }

  const selection = useMemo(
    () => ({
      spaceKey,
      tripId,
      items,
      bags,
      more,
      selecting,
      chosen,
      start: () => setSelecting(true),
      stop,
      toggle,
      setMany,
      run,
    }),
    [
      spaceKey,
      tripId,
      items,
      bags,
      more,
      selecting,
      chosen,
      stop,
      toggle,
      setMany,
      run,
    ],
  );

  return (
    <SelectionContext value={selection}>
      <DragArea onDrop={letGo} className="group/tray">
        <div
          onPointerDownCapture={(event) => {
            pressed.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUpCapture={(event) => {
            const { x, y } = pressed.current;
            carried.current = Math.hypot(event.clientX - x, event.clientY - y);
          }}
        >
          {children}
        </div>
        {/* Room under the list, so the bar never sits on the last row. */}
        {selecting && <div aria-hidden className="h-24" />}
        {!selecting && floating && <div aria-hidden className="h-16" />}
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:pl-[6.5rem] lg:pl-72">
          <div className="flex max-w-full flex-col items-center gap-2 group-data-carrying/tray:invisible">
            {saving && !notice && (
              <output className="rounded-full bg-foreground px-4 py-2.5 text-sm font-medium text-background shadow-lg transition-opacity delay-500 starting:opacity-0">
                Saving…
              </output>
            )}
            {notice && (
              <output className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-4 text-sm font-medium text-background shadow-lg">
                <span className="min-w-0 truncate py-1.5">{notice.text}</span>
                {notice.undo && (
                  <button
                    type="button"
                    className="min-h-9 shrink-0 cursor-pointer rounded-full bg-background/15 px-3.5 font-semibold hover:bg-background/25"
                    onClick={() => {
                      const { undo } = notice;
                      setNotice(null);
                      if (undo) run("Put back", undo);
                    }}
                  >
                    Undo
                  </button>
                )}
              </output>
            )}
            {selecting ? <SelectionBar /> : floating}
          </div>
          <BagTray bags={bags} items={items} />
        </div>
      </DragArea>
    </SelectionContext>
  );
}

/** The actions for what is picked: move, tick, and leave. */
function SelectionBar() {
  const { spaceKey, items, chosen, stop, run } = usePacking();
  const ids = [...chosen];
  const before = items.filter((item) => chosen.has(item.id));

  return (
    <div
      role="toolbar"
      aria-label="Selected things"
      className="glass-strong pointer-events-auto flex max-w-full items-center gap-1 rounded-full p-1.5 shadow-lg"
    >
      <p
        className="px-3 text-sm font-semibold whitespace-nowrap"
        aria-live="polite"
      >
        {ids.length === 0 ? "Tap things to pick them" : `${ids.length} picked`}
      </p>
      {ids.length > 0 && (
        <>
          <Sheet
            title={`Move ${things(ids.length)}`}
            triggerClassName="btn btn-primary min-h-10 px-3.5 whitespace-nowrap"
            trigger={
              <>
                <FolderInput className="size-4" aria-hidden />
                Move to…
              </>
            }
          >
            <MoveForm />
          </Sheet>
          <button
            type="button"
            className="btn btn-quiet min-h-10 px-3.5 whitespace-nowrap"
            onClick={() => {
              run(
                `Packed ${things(ids.length)}`,
                () => setPackedMany(spaceKey, ids, true),
                () => restoreItems(spaceKey, before),
              );
              stop();
            }}
          >
            <PackageCheck className="size-4" aria-hidden />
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
  const { spaceKey, tripId, items, bags, more, chosen, stop, run } =
    usePacking();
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
        const before = items.filter((item) => chosen.has(item.id));
        const name = bag?.name ?? newName;
        const where = name ? `${name}${toPocket ? `, ${toPocket}` : ""}` : null;
        run(
          where
            ? `${packToo ? "Packed" : "Moved"} ${things(ids.length)} ${packToo ? "in" : "to"} ${where}`
            : `Took ${things(ids.length)} out of the bag`,
          () =>
            moveItems(
              spaceKey,
              tripId,
              ids,
              {
                bagId: bag?.id ?? null,
                newBag: newName || null,
                pocket: name ? toPocket : null,
              },
              Boolean(name) && packToo,
            ),
          () => restoreItems(spaceKey, before),
        );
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
            Not in a bag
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

/** The toolbar button that starts picking several things. */
export function SelectToggle() {
  const { selecting, start, stop } = usePacking();
  return (
    <button
      type="button"
      aria-pressed={selecting}
      data-tour="packing-select"
      className={`chip cursor-pointer ${selecting ? "chip-on" : ""}`}
      onClick={selecting ? stop : start}
    >
      {selecting ? (
        "Done"
      ) : (
        <>
          <ListChecks className="size-4 min-[390px]:hidden" aria-hidden />
          <span className="max-[389px]:sr-only">Select</span>
        </>
      )}
    </button>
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
 * Unticks a set of things so they can be packed again for the way home. It
 * does it straight away and offers Undo, and only touches what it names.
 */
export function RepackButton({
  ids,
  children,
}: {
  /** The packed items to untick. */
  ids: string[];
  children: ReactNode;
}) {
  const { spaceKey, items, run } = usePacking();
  return (
    <button
      type="button"
      data-tour="packing-repack"
      className="btn btn-quiet"
      onClick={() => {
        const before = items.filter((item) => ids.includes(item.id));
        run(
          `Unticked ${things(ids.length)}`,
          () => setPackedMany(spaceKey, ids, false),
          () => restoreItems(spaceKey, before),
        );
      }}
    >
      {children}
    </button>
  );
}
