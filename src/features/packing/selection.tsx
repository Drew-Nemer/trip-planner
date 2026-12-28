"use client";

import { Check, FolderInput, PackageCheck, Plus, X } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import { moveItems, restoreItems, setPackedMany } from "./actions";

/** As much of an item as moving it, and undoing that, needs. */
export type Placed = {
  id: string;
  bag: string | null;
  pocket: string | null;
  packed: boolean;
};

type Notice = { text: string; undo?: () => Promise<unknown> };

type Selection = {
  spaceKey: string;
  items: Placed[];
  bags: string[];
  pockets: Record<string, string[]>;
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

function useSelection(): Selection {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error("Used outside PackingSelection");
  return selection;
}

const PACK_TOO = "pack-on-move";
const NOTICE_MS = 7000;
const things = (count: number) =>
  `${count} ${count === 1 ? "thing" : "things"}`;

/**
 * Holds which items are picked while several are moved or ticked at once,
 * and shows the bar of actions and the "done, undo?" notice. Wraps the
 * packing page.
 */
export function PackingSelection({
  spaceKey,
  items,
  bags,
  pockets,
  children,
}: {
  spaceKey: string;
  /** Every item on the trip, so a move can be undone. */
  items: Placed[];
  bags: string[];
  /** Each bag's pockets, by bag name. */
  pockets: Record<string, string[]>;
  children: ReactNode;
}) {
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [, startTransition] = useTransition();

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

  const selection = useMemo(
    () => ({
      spaceKey,
      items,
      bags,
      pockets,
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
      items,
      bags,
      pockets,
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
      {children}
      {/* Room under the list, so the bar never sits on the last row. */}
      {selecting && <div aria-hidden className="h-24" />}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:pl-[6.5rem] lg:pl-72">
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
        {selecting && <SelectionBar />}
      </div>
    </SelectionContext>
  );
}

/** The actions for what is picked: move, tick, and leave. */
function SelectionBar() {
  const { spaceKey, items, chosen, stop, run } = useSelection();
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

/** Where the picked things go: a bag and a pocket of it, in one step. */
function MoveForm() {
  const { spaceKey, items, bags, pockets, chosen, stop, run } = useSelection();
  // Undefined until a choice is made; null is "not in a bag".
  const [bag, setBag] = useState<string | null | undefined>(undefined);
  const [bagName, setBagName] = useState("");
  const [pocket, setPocket] = useState<string | null>(null);
  const [pocketName, setPocketName] = useState("");
  const [packToo, setPackToo] = useState(false);

  useEffect(() => {
    setPackToo(localStorage.getItem(PACK_TOO) === "1");
  }, []);

  const toBag = bag === NEW ? bagName.trim() || undefined : bag;
  const toPocket = pocket === NEW ? pocketName.trim() || null : pocket;
  const ids = [...chosen];

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (toBag === undefined) return;
        const before = items.filter((item) => chosen.has(item.id));
        const where = toBag
          ? `${toBag}${toPocket ? `, ${toPocket}` : ""}`
          : null;
        run(
          where
            ? `Moved ${things(ids.length)} to ${where}`
            : `Took ${things(ids.length)} out of the bag`,
          () =>
            moveItems(spaceKey, ids, toBag, toBag ? toPocket : null, packToo),
          () => restoreItems(spaceKey, before),
        );
        event.currentTarget.closest("dialog")?.close();
        stop();
      }}
    >
      <fieldset>
        <legend className="field-label">Bag</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {bags.map((name) => (
            <Choice
              key={name}
              on={bag === name}
              onClick={() => {
                setBag(name);
                setPocket(null);
              }}
            >
              {name}
            </Choice>
          ))}
          <Choice
            on={bag === NEW}
            onClick={() => {
              setBag(NEW);
              setPocket(null);
            }}
          >
            <Plus className="size-4" aria-hidden />
            New bag
          </Choice>
          <Choice on={bag === null} onClick={() => setBag(null)}>
            Not in a bag
          </Choice>
        </div>
        {bag === NEW && (
          <input
            // biome-ignore lint/a11y/noAutofocus: the field appears because "New bag" was just tapped
            autoFocus
            className="input mt-3"
            aria-label="Name of the new bag"
            placeholder="Carry-on, backpack, tote…"
            maxLength={40}
            value={bagName}
            onChange={(event) => setBagName(event.target.value)}
          />
        )}
      </fieldset>

      {typeof bag === "string" && (
        <fieldset>
          <legend className="field-label">Pocket</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Choice on={pocket === null} onClick={() => setPocket(null)}>
              No pocket
            </Choice>
            {(pockets[bag] ?? []).map((name) => (
              <Choice
                key={name}
                on={pocket === name}
                onClick={() => setPocket(name)}
              >
                {name}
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
              className="input mt-3"
              aria-label="Name of the new pocket"
              placeholder="Front pocket, lid, shoe bag…"
              maxLength={40}
              value={pocketName}
              onChange={(event) => setPocketName(event.target.value)}
            />
          )}
        </fieldset>
      )}

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-[var(--brand)]"
          checked={packToo}
          onChange={(event) => {
            setPackToo(event.target.checked);
            localStorage.setItem(PACK_TOO, event.target.checked ? "1" : "0");
          }}
        />
        Mark them packed too
      </label>

      <button
        type="submit"
        className="btn btn-primary w-full"
        disabled={toBag === undefined}
      >
        Move {things(ids.length)}
      </button>
    </form>
  );
}

/** The toolbar button that starts picking several things. */
export function SelectToggle() {
  const { selecting, start, stop } = useSelection();
  return (
    <button
      type="button"
      aria-pressed={selecting}
      data-tour="packing-select"
      className={`chip cursor-pointer ${selecting ? "chip-on" : ""}`}
      onClick={selecting ? stop : start}
    >
      {selecting ? "Done" : "Select"}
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
  const { selecting, chosen, toggle } = useSelection();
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
  const { selecting, chosen, setMany } = useSelection();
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
  const { spaceKey, items, run } = useSelection();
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
