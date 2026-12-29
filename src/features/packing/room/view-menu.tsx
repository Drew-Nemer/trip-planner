"use client";

import { ChevronDown, Shirt, TextAlignJustify } from "lucide-react";
import { type ReactNode, useState } from "react";
import { AREA_ICONS } from "@/components/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { OutfitLinks } from "@/features/outfits/queries";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { TripBagPanel } from "../change-bag";
import type { PackingShow, PackingSort } from "../group";
import { LegButton, usePacking } from "../selection";
import { LookFigure } from "./look-figure";
import { MiniBag, MiniBags } from "./mini";
import type { RoomGroup, RoomView } from "./state";
import { artFor } from "./thing-art";
import { useBegun } from "./use-begun";
import { useRoom } from "./view-state";

const SHOWS: Record<PackingShow, string> = {
  all: "Everything",
  left: "Left to pack",
  packed: "Packed",
  loose: "Not in a bag",
};
const GROUPS: Record<RoomGroup, string> = {
  kind: "Kind",
  bag: "Bag",
  person: "Person",
};
const SORTS: Record<PackingSort, string> = {
  left: "To pack first",
  name: "A to Z",
  new: "Newest first",
};
const ICONS = {
  open: AREA_ICONS.packing,
  list: TextAlignJustify,
  looks: Shirt,
};

const ACTION =
  "flex min-h-11 w-full cursor-pointer items-center text-left text-[15px] font-semibold";

/**
 * Everything about how the bag is looked at, behind one button: three
 * pictures of it, then what a list shows and in what order, then the few
 * things done to the whole bag.
 */
export function ViewMenu({
  people,
  links,
  starts,
}: {
  people: Person[];
  links: OutfitLinks;
  /** The trip's first day. */
  starts: string;
}) {
  const { items, bags, leg, start } = usePacking();
  // Once they are there it no longer matters what was ticked for the way.
  const begun = useBegun(starts);
  const { state, go } = useRoom();
  const [open, setOpen] = useState(false);
  const [isChanging, setChanging] = useState(false);
  const close = () => setOpen(false);
  const bag = bags.find((one) => one.id === state.bag);
  const views: { value: RoomView; label: string; picture: ReactNode }[] = [
    {
      value: "open",
      label: bag ? "Open bag" : "Bags",
      picture: bag ? (
        <MiniBag bag={bag} bags={bags} items={items} leg={leg} />
      ) : (
        <MiniBags bags={bags} />
      ),
    },
    { value: "list", label: "List", picture: listPicture() },
    // On the way home nothing is packed for a look any more.
    ...(leg === "home"
      ? []
      : [
          {
            value: "looks" as const,
            label: "By look",
            picture: lookPicture(),
          },
        ]),
  ];
  const Icon = ICONS[state.view];
  const narrowed = state.show !== "all" || state.who !== "all";
  // These say how a list is laid out, so choosing one opens the list.
  const list = state.view === "open" ? "list" : state.view;

  function listPicture() {
    if (items.length === 0) {
      return (
        <span className="grid w-full gap-2.5 px-3">
          {["w-4/5", "w-3/5", "w-full", "w-2/3"].map((width) => (
            <span
              key={width}
              className={`h-2 rounded-full bg-foreground/15 ${width}`}
            />
          ))}
        </span>
      );
    }
    return (
      <span className="grid w-full content-start gap-1.5 self-start p-2">
        {items.slice(0, 4).map((item) => (
          <span key={item.id} className="flex items-center gap-1">
            <span className="grid size-4 shrink-0">{artFor(item).picture}</span>
            <span className="truncate text-[7px] leading-none font-bold">
              {item.name}
            </span>
          </span>
        ))}
      </span>
    );
  }
  function lookPicture() {
    const outfit = links.outfits[0];
    if (!outfit) return <Shirt className="size-8" strokeWidth={1.4} />;
    return (
      <span className="grid size-full justify-items-center overflow-hidden bg-[#dfe9ee] pt-2">
        <LookFigure
          outfit={outfit}
          items={items}
          links={links}
          people={people}
          className="h-80"
        />
      </span>
    );
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          className="strip-tool"
          data-tour="packing-views"
          aria-label={`View: ${views.find((view) => view.value === state.view)?.label}${narrowed ? ", some things are hidden" : ""}. Change it.`}
        >
          <Icon className="size-5" aria-hidden />
          <span className="max-xl:hidden">
            {views.find((view) => view.value === state.view)?.label}
          </span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          {narrowed && (
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-hot ring-2 ring-white" />
          )}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={14}
          alignOffset={-86}
          collisionPadding={10}
          className="max-h-(--radix-popover-content-available-height) w-78 overflow-y-auto rounded-[22px] p-3.5"
        >
          <div className="grid grid-cols-3 gap-2.5 border-b border-foreground/15 pb-3">
            {views.map(({ value, label, picture }) => {
              const on = value === state.view;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  className="group cursor-pointer text-center"
                  onClick={() => {
                    go({
                      view: value,
                      ...(value === "open" && { show: "all" }),
                    });
                    setOpen(false);
                  }}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid h-24 place-items-center overflow-hidden rounded-[18px] border bg-white",
                      on
                        ? "border-transparent outline-3 outline-foreground"
                        : "border-foreground/20 group-hover:border-foreground/50",
                    )}
                  >
                    {picture}
                  </span>
                  <span
                    className={`mt-1.5 block text-sm ${on ? "font-bold" : "font-semibold"}`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
          <Setting
            label="Show"
            value={state.show}
            options={SHOWS}
            onPick={(show) => go({ show, view: list })}
          />
          {state.view !== "looks" && (
            <Setting
              label="Group by"
              value={state.group}
              options={GROUPS}
              onPick={(group) => go({ group, view: "list" })}
            />
          )}
          <Setting
            label="Order"
            value={state.sort}
            options={SORTS}
            onPick={(sort) => go({ sort, view: list })}
          />
          {people.length > 1 && (
            <Setting
              label="Whose"
              value={state.who}
              options={{
                all: "Everyone’s",
                ...Object.fromEntries(
                  people.map((person) => [person.id, person.name]),
                ),
                shared: "Shared",
              }}
              onPick={(who) => go({ who })}
            />
          )}
          <div className="mt-1 border-t border-foreground/15 pt-1 empty:hidden">
            {items.length > 0 && (
              <button
                type="button"
                className={ACTION}
                onClick={() => {
                  go({ view: list });
                  start();
                  setOpen(false);
                }}
              >
                Pick several things
              </button>
            )}
            {bag && (
              <button
                type="button"
                className={ACTION}
                onClick={() => {
                  close();
                  setChanging(true);
                }}
              >
                <span className="as-typed min-w-0 truncate">
                  Change {bag.name}
                </span>
              </button>
            )}
            {leg === "home" ? (
              <LegButton to="out" className={ACTION} onDone={close}>
                Back to packing for the way there
              </LegButton>
            ) : (
              (begun || items.some((item) => item.packed)) && (
                <LegButton to="home" className={ACTION} onDone={close}>
                  Pack to go home
                </LegButton>
              )
            )}
          </div>
        </PopoverContent>
      </Popover>
      {bag && (
        <TripBagPanel
          key={bag.id}
          bag={bag}
          people={people}
          isOpen={isChanging}
          onClose={() => setChanging(false)}
        />
      )}
    </>
  );
}

/** One line of the menu: what it is, and what it is set to. */
function Setting<Value extends string>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: Value;
  options: Record<Value, string>;
  onPick: (value: Value) => void;
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center gap-2 rounded-lg text-[15px] focus-within:outline-2 focus-within:outline-foreground">
      <span className="flex-1 font-medium text-muted-foreground">{label}</span>
      <span className="font-semibold" aria-hidden>
        {options[value]}
      </span>
      <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      <select
        aria-label={label}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={value}
        onChange={(event) => onPick(event.target.value as Value)}
      >
        {(Object.keys(options) as Value[]).map((key) => (
          <option key={key} value={key}>
            {options[key]}
          </option>
        ))}
      </select>
    </label>
  );
}
