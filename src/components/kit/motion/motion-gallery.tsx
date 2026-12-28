"use client";

import {
  CalendarDays,
  Check,
  Ellipsis,
  List,
  Map as MapIcon,
  Shirt,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Suitcase } from "@/components/icons";
import { Dock, DockItem } from "./dock";
import { DragArea, DragPiece, DropTarget } from "./drag";
import { ExpandGroup, ExpandRow } from "./expand-row";
import { PressAndHold, SwipeRow } from "./gestures";
import { LeanCard, LeanLayer, RisingPin } from "./lean";
import { moveRow } from "./logic";
import { MoveBoard, MoveList, MoveRow } from "./move";
import { RollingNumber } from "./rolling-number";
import { SendButton } from "./send-button";
import { FadeSwap, SlidingSegments } from "./sliding-segments";
import { Trail, TrailStop } from "./trail";

/**
 * A stand-in for the kit's Undo notice, so this gallery works by itself.
 * On a real screen use `toast()` from `@/components/kit/toast` instead.
 */
function useNotice() {
  const [notice, setNotice] = useState<{
    text: string;
    undo?: () => void;
  } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function say(text: string, undo?: () => void) {
    window.clearTimeout(timer.current);
    setNotice({ text, undo });
    timer.current = window.setTimeout(() => setNotice(null), 6000);
  }
  const node = notice && (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
      <output className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-4 text-sm font-medium text-background shadow-lg">
        {notice.text}
        {notice.undo && (
          <button
            type="button"
            className="min-h-9 shrink-0 cursor-pointer rounded-full bg-background/15 px-3.5 font-semibold hover:bg-background/25"
            onClick={() => {
              notice.undo?.();
              setNotice(null);
            }}
          >
            Undo
          </button>
        )}
      </output>
    </div>
  );
  return [node, say] as const;
}

type Say = (text: string, undo?: () => void) => void;

function Section({
  title,
  where,
  children,
}: {
  title: string;
  /** Where in the app it belongs, and what to try. */
  where: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border py-7">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{where}</p>
      {children}
    </section>
  );
}

// ── The view switch ────────────────────────────────────────────────────────

const SPANS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "trip", label: "Trip" },
];
const SPAN_LINES: Record<string, string> = {
  day: "Saturday: ski lesson at 9:00, lunch at the lodge, dinner at 7:30.",
  week: "Friday to Sunday in Stowe, then home on the 2:10 train.",
  trip: "3 days, 7 plans, 4 outfits, 21 things to pack.",
};
const LAYOUTS = [
  { value: "list", label: "List", icon: List, iconOnly: true },
  { value: "calendar", label: "Calendar", icon: CalendarDays, iconOnly: true },
  { value: "map", label: "Map", icon: MapIcon, iconOnly: true },
];

function ViewSwitchDemo() {
  const [span, setSpan] = useState("day");
  const [layout, setLayout] = useState("list");
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <SlidingSegments
          label="How much to show"
          options={SPANS}
          value={span}
          onChange={setSpan}
        />
        <SlidingSegments
          label="Arranged as"
          options={LAYOUTS}
          value={layout}
          onChange={setLayout}
        />
      </div>
      <FadeSwap swapKey={`${span}-${layout}`} className="mt-4">
        <p>{SPAN_LINES[span]}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Shown as a {layout}.
        </p>
      </FadeSwap>
    </>
  );
}

// ── The count that rolls ───────────────────────────────────────────────────

const THINGS = [
  "Ski jacket",
  "Wool socks",
  "Base layer",
  "Goggles",
  "Toothbrush",
  "Phone charger",
  "Sunscreen",
  "Hand warmers",
  "Swimsuit",
  "Slippers",
  "Sleep mask",
  "Passport",
];

function CounterDemo() {
  const [packed, setPacked] = useState<string[]>(THINGS.slice(0, 9));
  const toggle = (thing: string) =>
    setPacked((now) =>
      now.includes(thing)
        ? now.filter((each) => each !== thing)
        : [...now, thing],
    );
  return (
    <>
      <p aria-live="polite" className="font-display text-2xl">
        <RollingNumber value={packed.length} /> of {THINGS.length} packed
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
        {THINGS.map((thing) => (
          <li key={thing}>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                className="size-5 accent-[var(--brand)]"
                checked={packed.includes(thing)}
                onChange={() => toggle(thing)}
              />
              <span className="text-sm">{thing}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

// ── Opens in place ─────────────────────────────────────────────────────────

const PLANS = [
  {
    id: "lesson",
    time: "9:00 AM",
    title: "Ski lesson",
    place: "Spruce Peak, Stowe",
    more: "18 min drive from the lodge. Leave by 8:30. Lift ticket in hand.",
  },
  {
    id: "lunch",
    time: "12:30 PM",
    title: "Lunch at the lodge",
    place: "The Den",
    more: "Walk-in, no booking. Change out of ski boots first.",
  },
  {
    id: "dinner",
    time: "7:30 PM",
    title: "Dinner",
    place: "Harrison's, Main Street",
    more: "Table for two under Maya. 12 min drive. Outfit: the green dress.",
  },
];

function ExpandDemo() {
  return (
    <ExpandGroup>
      <ul className="divide-y divide-border">
        {PLANS.map((plan) => (
          <li key={plan.id}>
            <ExpandRow
              id={plan.id}
              summary={
                <span className="flex min-h-14 items-center gap-3 py-2">
                  <span className="w-[4.5rem] shrink-0 text-sm tabular-nums text-muted-foreground">
                    {plan.time}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {plan.title}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {plan.place}
                    </span>
                  </span>
                </span>
              }
            >
              <div className="pb-4 pl-[5.25rem]">
                <p className="text-sm">{plan.more}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-quiet min-h-10">
                    Directions
                  </button>
                  <button type="button" className="btn btn-quiet min-h-10">
                    Change the time
                  </button>
                </div>
              </div>
            </ExpandRow>
          </li>
        ))}
      </ul>
    </ExpandGroup>
  );
}

// ── Send ───────────────────────────────────────────────────────────────────

const pause = (milliseconds: number) =>
  new Promise<void>((done) => window.setTimeout(done, milliseconds));

function SendDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SendButton label="Send to sitter" onSend={() => pause(700)} />
      <SendButton
        label="Closed without sending"
        className="btn btn-quiet"
        onSend={async () => {
          await pause(500);
          return false;
        }}
      />
    </div>
  );
}

// ── The dock, and dropping a piece on a target ─────────────────────────────

const TOPS = [
  "Cream knit",
  "Red fleece",
  "Striped tee",
  "Denim shirt",
  "Black turtleneck",
  "Grey hoodie",
  "Ski jacket",
];

function DockDemo({ say }: { say: Say }) {
  const [worn, setWorn] = useState<string | null>("Cream knit");
  const [inBag, setInBag] = useState<string[]>([]);
  const [hop, setHop] = useState(0);

  function wear(top: string) {
    const before = worn;
    setWorn(top);
    say(`${top} on`, () => setWorn(before));
  }
  function pack(top: string) {
    if (inBag.includes(top)) return;
    setInBag((now) => [...now, top]);
    setHop((count) => count + 1);
    say(`${top} packed`, () =>
      setInBag((now) => now.filter((each) => each !== top)),
    );
  }

  return (
    <DragArea
      onDrop={(top, target) => (target === "bag" ? pack(top) : wear(top))}
    >
      <div className="flex items-stretch gap-3">
        <DropTarget
          id="figure"
          className="stage grid min-h-36 flex-1 place-items-center rounded-2xl"
        >
          <p key={worn} className="animate-land text-center">
            <Shirt className="mx-auto size-9" aria-hidden />
            <span className="mt-1 block text-sm font-semibold">
              {worn ?? "Nothing on"}
            </span>
            <span className="label-tiny text-muted-foreground">Wearing</span>
          </p>
        </DropTarget>
        <DropTarget
          id="bag"
          className="grid w-28 place-items-center rounded-2xl bg-secondary"
        >
          <p className="text-center">
            <Suitcase
              key={hop}
              className={`mx-auto size-9 ${hop > 0 ? "animate-hop" : ""}`}
              aria-hidden
            />
            <span aria-live="polite" className="mt-1 block text-sm">
              <RollingNumber value={inBag.length} /> in the bag
            </span>
          </p>
        </DropTarget>
      </div>
      <Dock label="Tops" className="mt-2">
        {TOPS.map((top) => (
          <DockItem key={top} className="w-[76px]">
            <DragPiece
              id={top}
              type="top"
              hangs
              aria-pressed={worn === top}
              className="press w-full cursor-pointer text-center"
              onActivate={() => wear(top)}
            >
              <span
                className={`tile mx-auto grid place-items-center ${worn === top ? "tile-on" : ""}`}
              >
                <Shirt className="size-[26px]" aria-hidden />
                {inBag.includes(top) && (
                  <span className="absolute -top-px -right-px grid size-4 place-items-center bg-brand text-brand-foreground">
                    <Check className="size-3 stroke-[3]" aria-hidden />
                  </span>
                )}
              </span>
              <span className="mt-1 line-clamp-2 block h-[26px] text-[11px] leading-[13px] font-semibold">
                {top}
              </span>
            </DragPiece>
          </DockItem>
        ))}
      </Dock>
      <p className="mt-2 text-sm text-muted-foreground">
        Tap a piece to wear it, or pull it up out of the row and drop it on the
        figure or the bag.{" "}
        <button
          type="button"
          className="cursor-pointer font-semibold text-foreground underline underline-offset-4 disabled:opacity-50"
          disabled={!worn || inBag.includes(worn)}
          onClick={() => worn && pack(worn)}
        >
          Pack what she is wearing
        </button>
      </p>
    </DragArea>
  );
}

// ── Swipe to finish, hold to pick up ───────────────────────────────────────

const TOILETRIES = ["Toothbrush", "Face wash", "Moisturiser", "Hairbrush"];

function SwipeDemo({ say }: { say: Say }) {
  const [packed, setPacked] = useState<string[]>([]);
  const [hop, setHop] = useState(0);

  function setOne(thing: string, on: boolean, quiet = false) {
    setPacked((now) =>
      on ? [...new Set([...now, thing])] : now.filter((each) => each !== thing),
    );
    if (on) setHop((count) => count + 1);
    if (!quiet) {
      say(on ? `${thing} packed` : `${thing} unpacked`, () =>
        setOne(thing, !on, true),
      );
    }
  }

  return (
    <DragArea onDrop={(thing) => setOne(thing, true)}>
      <div className="flex items-start gap-3">
        <ul className="min-w-0 flex-1 divide-y divide-border">
          {TOILETRIES.map((thing) => {
            const done = packed.includes(thing);
            return (
              <li key={thing}>
                <SwipeRow
                  right={
                    done
                      ? undefined
                      : {
                          label: "Packed",
                          icon: Check,
                          onSwipe: () => setOne(thing, true),
                        }
                  }
                  left={
                    done
                      ? {
                          label: "Unpack",
                          tone: "plain",
                          onSwipe: () => setOne(thing, false),
                        }
                      : undefined
                  }
                >
                  <div className="flex min-h-12 items-center gap-2.5">
                    <input
                      type="checkbox"
                      aria-label={`${thing} packed`}
                      className="size-5 shrink-0 accent-[var(--brand)]"
                      checked={done}
                      onChange={() => setOne(thing, !done)}
                    />
                    <DragPiece
                      id={thing}
                      lift="hold"
                      className={`min-h-12 flex-1 cursor-pointer bg-background text-left ${done ? "text-muted-foreground line-through" : ""}`}
                      onActivate={() => setOne(thing, !done)}
                    >
                      {thing}
                    </DragPiece>
                  </div>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
        <DropTarget
          id="bag"
          className="sticky top-4 grid h-28 w-24 shrink-0 place-items-center rounded-2xl bg-secondary"
        >
          <p className="text-center">
            <Suitcase
              key={hop}
              className={`mx-auto size-8 ${hop > 0 ? "animate-hop" : ""}`}
              aria-hidden
            />
            <span aria-live="polite" className="mt-1 block text-sm">
              <RollingNumber value={packed.length} /> of {TOILETRIES.length}
            </span>
          </p>
        </DropTarget>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        On a phone: swipe a row to the right to pack it, or press and hold it
        and carry it to the bag. The tick box does the same with one tap.
      </p>
    </DragArea>
  );
}

function HoldDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <PressAndHold
        className="min-w-0 flex-1 rounded-xl"
        onHold={() => setOpen(true)}
      >
        <p className="py-2">
          <span className="block font-semibold">Horse ranch photos</span>
          <span className="block text-sm text-muted-foreground">
            {open
              ? "Move to Sunday · Make it a maybe · Remove"
              : "Press and hold for more, or use the button"}
          </span>
        </p>
      </PressAndHold>
      <button
        type="button"
        aria-label="More for Horse ranch photos"
        aria-expanded={open}
        className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-secondary"
        onClick={() => setOpen(!open)}
      >
        <Ellipsis className="size-5" aria-hidden />
      </button>
    </div>
  );
}

// ── The trail ──────────────────────────────────────────────────────────────

const DAY = [
  { time: "8:15 AM", title: "Train up", state: "past" },
  { time: "11:40 AM", title: "Shuttle to the lodge", state: "past" },
  { time: "3:00 PM", title: "Lodge check-in", state: "now" },
  { time: "5:30 PM", title: "Get ready", state: "next" },
  { time: "7:30 PM", title: "Dinner at the inn", state: "next" },
  { time: "9:00 PM", title: "Fire pit", state: "next" },
] as const;

function TrailDemo() {
  return (
    <Trail label="Friday" className="grid gap-9">
      {DAY.map((stop) => (
        <TrailStop key={stop.time} state={stop.state}>
          <p className="text-sm text-muted-foreground tabular-nums">
            {stop.time}
          </p>
          <p className="font-medium">{stop.title}</p>
        </TrailStop>
      ))}
    </Trail>
  );
}

// ── Depth ──────────────────────────────────────────────────────────────────

function LeanDemo() {
  const [chosen, setChosen] = useState("map");
  const pins = [
    { id: "map", name: "Lodge", icon: MapIcon },
    { id: "shirt", name: "Photo spot", icon: Shirt },
    { id: "day", name: "Dinner", icon: CalendarDays },
  ];
  return (
    <div className="flex flex-wrap items-end gap-x-14 gap-y-20">
      <LeanCard className="w-56">
        <div className="rounded-2xl bg-paper p-5 shadow-lg ring-1 ring-foreground/10">
          <LeanLayer depth={44}>
            <Suitcase className="size-16" />
          </LeanLayer>
          <LeanLayer depth={24} className="mt-4">
            <p className="font-display text-2xl">Weekend bag</p>
          </LeanLayer>
          <p className="mt-1 text-sm text-muted-foreground">9 of 21 packed</p>
        </div>
      </LeanCard>
      <div className="flex gap-8">
        {pins.map(({ id, name, icon: Icon }) => (
          <RisingPin
            key={id}
            name={name}
            chosen={chosen === id}
            onClick={() => setChosen(id)}
            head={
              <span className="grid size-11 place-items-center rounded-xl bg-paper shadow-md ring-1 ring-foreground/15">
                <Icon className="size-5" aria-hidden />
              </span>
            }
          />
        ))}
      </div>
    </div>
  );
}

// ── Plans you pick up and move ─────────────────────────────────────────────

const DAYS: {
  id: string;
  label: string;
  sorted?: boolean;
  rows: { id: string; name: string; when: string }[];
}[] = [
  {
    id: "sat",
    label: "Saturday",
    sorted: true,
    rows: [
      { id: "lesson", name: "Ski lesson", when: "9:00 AM" },
      { id: "lunch", name: "Lunch at the lodge", when: "12:30 PM" },
    ],
  },
  { id: "sun", label: "Sunday", sorted: true, rows: [] },
  {
    id: "ideas",
    label: "Ideas, in any order",
    rows: [
      { id: "sled", name: "Sledding", when: "" },
      { id: "cider", name: "Cider mill", when: "" },
      { id: "photos", name: "Horse ranch photos", when: "" },
    ],
  },
];

function MoveDemo({ say }: { say: Say }) {
  const [days, setDays] = useState(DAYS);
  return (
    <MoveBoard
      days={days}
      onMove={(id, to) => {
        const before = days;
        const next = moveRow(days, id, to);
        setDays(days.map((day, index) => ({ ...day, rows: next[index].rows })));
        const day = days.find((each) => each.id === to.list);
        const row = days.flatMap((each) => each.rows).find((r) => r.id === id);
        say(`${row?.name}: ${day?.label}`, () => setDays(before));
      }}
    >
      <div className="grid gap-5">
        {days.map((day) => (
          <div key={day.id}>
            <h3 className="mb-2.5 text-sm font-semibold">{day.label}</h3>
            <MoveList day={day.id}>
              {day.rows.map((row) => (
                <MoveRow
                  key={row.id}
                  id={row.id}
                  className="bg-paper shadow-sm ring-1 ring-foreground/10"
                >
                  <p className="flex min-h-12 items-center justify-between gap-3 pr-4">
                    <span className="font-medium">{row.name}</span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {row.when}
                    </span>
                  </p>
                </MoveRow>
              ))}
            </MoveList>
          </div>
        ))}
      </div>
    </MoveBoard>
  );
}

/**
 * Every movement in the kit with made-up trip data, to try by hand. The
 * kit's gallery page shows it as one of its sections.
 */
export function MotionGallery() {
  const [notice, say] = useNotice();
  return (
    <div>
      <p className="eyebrow">Kit</p>
      <h1 className="font-display text-3xl">Movement and gestures</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        Each one has a tap or keyboard way to do the same thing, and a calm
        version: turn on Reduce Motion in the phone's settings and things change
        in place.
      </p>
      <Section
        title="Plans you pick up and move"
        where="Plan and the calendar. Drag a row by its grip to another day, or tap the grip for buttons and arrow keys. Saturday and Sunday keep their order by time; ideas can go in any order."
      >
        <MoveDemo say={say} />
      </Section>
      <Section
        title="The trail down the day"
        where="A day on Plan and Today. The line draws itself as you scroll, teal up to now."
      >
        <TrailDemo />
      </Section>
      <Section
        title="Cards that lean, pins that rise"
        where="Outfit and plan cards, and pins on the map. Move the mouse over the card or press it; tap a pin."
      >
        <LeanDemo />
      </Section>
      <Section
        title="The view switch"
        where="Day, Week and Trip on the calendar; List, Bags and People on Packing. The thumb slides from where it was."
      >
        <ViewSwitchDemo />
      </Section>
      <Section
        title="The count that rolls"
        where="“9 of 21 packed”, the number on the bag, a countdown. Tick and untick to see it go both ways."
      >
        <CounterDemo />
      </Section>
      <Section
        title="Opens in place"
        where="A plan on the Plan page, a thing on Packing. Tap a row; tap another and the first one closes."
      >
        <ExpandDemo />
      </Section>
      <Section
        title="The dock"
        where="The tray of clothes under the figure. With a mouse the row swells under the pointer."
      >
        <DockDemo say={say} />
      </Section>
      <Section
        title="Swipe to finish, hold to pick up"
        where="A packing list. Swiping never clashes with scrolling, or with the iPhone's swipe back from the edge."
      >
        <SwipeDemo say={say} />
      </Section>
      <Section
        title="Press and hold"
        where="A shortcut to what a visible button also does. The row sinks a little while the hold builds."
      >
        <HoldDemo />
      </Section>
      <Section
        title="Send"
        where="Sending the pet list to the sitter. It only says Sent when the sending worked."
      >
        <SendDemo />
      </Section>
      {notice}
    </div>
  );
}
