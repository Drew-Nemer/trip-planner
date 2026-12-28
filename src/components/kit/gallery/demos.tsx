"use client";

// The live examples on the gallery page: one per element in the catalogue,
// each showing every state the element has. The people, bags and trips here
// are made up.

import {
  ArrowDownUp,
  CalendarDays,
  Check,
  Copy,
  Ellipsis,
  Hourglass,
  House,
  List,
  ListFilter,
  type LucideIcon,
  Pencil,
  Plus,
  Printer,
  Search,
  Share,
  Trash2,
  Users,
} from "lucide-react";
import { type ComponentType, type ReactNode, useState } from "react";
import {
  Hanger,
  PACKING_ICONS,
  PACKING_TINTS,
  PET_ICONS,
  PLAN_ICONS,
  PLAN_TINTS,
  Pouch,
  Suitcase,
} from "@/components/icons";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { CoachMark, StepActions } from "@/features/guide/coach-mark";
import { cn } from "@/lib/utils";
import { Banner } from "../banner";
import { ConfirmDialog } from "../confirm-dialog";
import { Fold, FoldGroup } from "../fold";
import { IconButton } from "../icon-button";
import { SlidingSegments } from "../motion";
import { MotionGallery } from "../motion/motion-gallery";
import { Overlay } from "../overlay";
import { PersonAvatar } from "../person-avatar";
import { Photo } from "../photo";
import { ProgressBar, ProgressRing } from "../progress";
import { Rail, RailItem } from "../rail";
import { SkeletonHeading, SkeletonRows } from "../skeleton-rows";
import { type Standing, Status, StatusDot } from "../status-dot";
import { Stepper } from "../stepper";
import { SwatchPicker } from "../swatch-picker";
import { SWATCHES, tintFor } from "../swatches";
import { toast } from "../toast";
import { type MenuEntry, RowMenu, ToolMenu } from "../tool-menu";
import {
  PanelChecks,
  PanelChoices,
  PanelRow,
  type View,
  ViewPanel,
} from "../view-panel";

/** A small flat drawing that stands in for a photo, so the page asks no other site for one. */
function picture(sky: string, hill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice"><rect width="400" height="400" fill="${sky}"/><circle cx="300" cy="96" r="38" fill="#f6ecd6"/><path d="M0 270 130 130l84 96 58-62 128 136v100H0z" fill="${hill}"/><path d="M0 320 124 250l116 62 160-52v140H0z" fill="#f8fafb"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
const MORNING = picture("#dbe5ee", "#8ea2b6");
const EVENING = picture("#e9dccf", "#a58f86");
const NOON = picture("#d6e6e2", "#7f9f9a");

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** One state of an element, named in small capitals above it. */
function Shown({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="label-tiny mb-2 text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

/** States side by side where there is room, stacked on a phone. */
function States({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-x-10 gap-y-6 sm:grid-cols-2", className)}>
      {children}
    </div>
  );
}

/** For an element another thread is building or drawing. */
function Waiting({ children }: { children: ReactNode }) {
  return (
    <p className="flex max-w-prose items-start gap-2.5 text-[15px] text-muted-foreground">
      <Hourglass aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** A plain row of a list, as the app's lists draw them. */
function Line({
  icon: Icon,
  tint,
  name,
  children,
}: {
  icon?: LucideIcon;
  tint?: string;
  name: string;
  children?: ReactNode;
}) {
  return (
    <>
      {Icon && (
        <span
          className={cn(
            "icon-tile grid size-8 shrink-0 place-items-center rounded-lg",
            tint,
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-[15px]">{name}</span>
      {children}
    </>
  );
}
const LINE = "flex min-h-12 items-center gap-3 py-1.5";

const PACKING_VIEWS: View[] = [
  {
    value: "list",
    label: "By kind",
    icon: List,
    picture: <List aria-hidden className="size-7" />,
  },
  {
    value: "bags",
    label: "By bag",
    icon: Suitcase,
    picture: <Suitcase aria-hidden className="size-7" />,
  },
  {
    value: "people",
    label: "By person",
    icon: Users,
    picture: <Users aria-hidden className="size-7" />,
  },
];

/** Packing's View button, with everything that changes what the list shows. */
function PackingView({ align }: { align?: "start" | "end" }) {
  const [view, setView] = useState("bags");
  const [order, setOrder] = useState("due");
  const [packed, setPacked] = useState(true);
  const [notes, setNotes] = useState(false);
  const [whose, setWhose] = useState("all");
  return (
    <ViewPanel
      align={align}
      views={PACKING_VIEWS}
      value={view}
      onChange={setView}
      changed={Number(!packed) + Number(notes) + Number(whose !== "all")}
    >
      <PanelRow label="Order">
        <SlidingSegments
          label="Order"
          value={order}
          onChange={setOrder}
          options={[
            { value: "due", label: "To pack first" },
            { value: "name", label: "A to Z" },
          ]}
        />
      </PanelRow>
      <PanelChecks
        label="Show"
        options={[
          { label: "Packed", checked: packed, onChange: setPacked },
          { label: "Notes", checked: notes, onChange: setNotes },
        ]}
      />
      <PanelChoices
        label="Whose"
        value={whose}
        onChange={setWhose}
        options={[
          { value: "all", label: "Everyone" },
          { value: "maya", label: "Maya" },
          { value: "jo", label: "Jo" },
        ]}
      />
    </ViewPanel>
  );
}

function ControlsDemo() {
  return (
    <States>
      <Shown label="Button: one black one per screen, the rest plain">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary press">
            Add a plan
          </button>
          <button type="button" className="tool press">
            <Share aria-hidden className="size-4" />
            Share
          </button>
          <button type="button" className="btn btn-danger press">
            Delete trip
          </button>
          <button type="button" className="btn btn-primary" disabled>
            Saving…
          </button>
        </div>
      </Shown>
      <Shown label="Tag: says something, never tappable">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tag tint-pink-600">Maya</span>
          <span className="tag tint-amber-600">Carry-on</span>
          <span className="tag">Booked</span>
          <span className="tag tint-indigo-600">Dinner</span>
        </div>
      </Shown>
      <Shown label="Filter: one tool, which names what is on">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="tool press">
            <ListFilter aria-hidden className="size-4" />
            Filter
          </button>
          <button type="button" className="tool tool-on press px-3">
            <ListFilter aria-hidden className="size-4" />
            Maya
          </button>
        </div>
      </Shown>
      <Shown label="View: one button, with a picture of each layout inside">
        <PackingView align="start" />
      </Shown>
    </States>
  );
}

function FoldDemo() {
  return (
    <FoldGroup defaultOpen={["carry-on"]} className="max-w-md">
      <Fold value="carry-on" icon={Suitcase} label="Carry-on" count="1 of 3">
        <ul className="divide-y divide-border">
          <li className={LINE}>
            <Line
              icon={PACKING_ICONS.documents}
              tint={PACKING_TINTS.documents}
              name="Passport"
            >
              <Status standing="done">Packed</Status>
            </Line>
          </li>
          <li className={LINE}>
            <Line
              icon={PACKING_ICONS.electronics}
              tint={PACKING_TINTS.electronics}
              name="Phone charger"
            />
          </li>
          <li className={LINE}>
            <Line
              icon={PACKING_ICONS.clothing}
              tint={PACKING_TINTS.clothing}
              name="Wool socks"
            >
              <span className="text-sm text-muted-foreground">×3</span>
            </Line>
          </li>
        </ul>
      </Fold>
      <Fold value="toiletry" icon={Pouch} label="Toiletry bag" count="2 to go">
        <ul className="divide-y divide-border">
          <li className={LINE}>
            <Line
              icon={PACKING_ICONS.toiletries}
              tint={PACKING_TINTS.toiletries}
              name="Toothbrush"
            />
          </li>
          <li className={LINE}>
            <Line
              icon={PACKING_ICONS.beauty}
              tint={PACKING_TINTS.beauty}
              name="Lipstick"
            />
          </li>
        </ul>
      </Fold>
      <Fold
        value="packed"
        icon={Check}
        tint="[--tint:var(--brand)]"
        label="Packed"
        count="12"
      >
        <p className="py-2 text-[15px] text-muted-foreground">
          Packed things sink here, out of the way, and can be opened to check.
        </p>
      </Fold>
    </FoldGroup>
  );
}

function SwatchDemo() {
  const [person, setPerson] = useState<string | null>("pink");
  const [bag, setBag] = useState<string | null>(null);
  return (
    <States>
      <Shown label="One picked">
        <SwatchPicker
          label="Maya's color"
          value={person}
          onChange={setPerson}
        />
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <PersonAvatar name="Maya" tint={tintFor(person)} size="sm" />
          <span className={cn("tag", tintFor(person))}>Maya</span>
          wears it across the app
        </p>
      </Shown>
      <Shown label="None picked yet, from a shorter set">
        <SwatchPicker
          label="Bag color"
          value={bag}
          onChange={setBag}
          swatches={SWATCHES.slice(0, 5)}
        />
      </Shown>
    </States>
  );
}

const DAYS: { day: string; date: number; standing: Standing; word: string }[] =
  [
    { day: "Thu", date: 14, standing: "done", word: "All set" },
    { day: "Fri", date: 15, standing: "done", word: "All set" },
    { day: "Sat", date: 16, standing: "now", word: "Today" },
    { day: "Sun", date: 17, standing: "todo", word: "2 things to do" },
    { day: "Mon", date: 18, standing: "todo", word: "1 thing to do" },
    { day: "Tue", date: 19, standing: "idle", word: "Nothing planned" },
    { day: "Wed", date: 20, standing: "maybe", word: "Not decided" },
    { day: "Thu", date: 21, standing: "idle", word: "Nothing planned" },
    { day: "Fri", date: 22, standing: "idle", word: "Nothing planned" },
    { day: "Sat", date: 23, standing: "idle", word: "Nothing planned" },
  ];

function RailDemo() {
  const [date, setDate] = useState(16);
  return (
    <div className="grid gap-6">
      <Shown label="Days of a trip: slide, or use the arrows with a mouse">
        <Rail label="Days of the trip" className="max-w-xl">
          {DAYS.map(({ day, date: number, standing, word }) => (
            <RailItem key={number}>
              <button
                type="button"
                aria-pressed={date === number}
                onClick={() => setDate(number)}
                className={cn(
                  "press flex h-16 w-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl",
                  date === number
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-secondary",
                )}
              >
                <span className="label-tiny">{day}</span>
                <span className="text-base leading-none font-semibold">
                  {number}
                </span>
                <StatusDot
                  standing={standing}
                  label={word}
                  className={cn("mt-1", date === number && "opacity-0")}
                />
              </button>
            </RailItem>
          ))}
        </Rail>
      </Shown>
      <Shown label="A day's looks: each clicks into place">
        <Rail label="Saturday's looks" className="max-w-xl">
          {[
            ["Breakfast", MORNING],
            ["On the hill", NOON],
            ["Dinner", EVENING],
            ["Fireside", MORNING],
            ["Drive home", NOON],
          ].map(([name, src]) => (
            <RailItem key={name} className="w-32">
              <Photo src={src} alt={`Inspiration for ${name}`} shape="square" />
              <p className="mt-1.5 truncate text-sm font-medium">{name}</p>
            </RailItem>
          ))}
        </Rail>
      </Shown>
    </div>
  );
}

function BannerDemo() {
  const [closed, setClosed] = useState(false);
  return (
    <div className="grid max-w-xl gap-3">
      <Shown label="A note, in the color of its area, with one thing to do">
        {closed ? (
          <button
            type="button"
            className="tool press"
            onClick={() => setClosed(false)}
          >
            Show it again
          </button>
        ) : (
          <Banner
            title="2 bookings found in your email"
            action={
              <button
                type="button"
                className="font-semibold underline underline-offset-2"
                onClick={() => toast("2 bookings added to Plan")}
              >
                Add them
              </button>
            }
            onClose={() => setClosed(true)}
          >
            A dinner on Saturday and the train home.
          </Banner>
        )}
      </Shown>
      <Shown label="Still to do">
        <Banner tone="todo" title="3 things are in no bag yet" />
      </Shown>
      <Shown label="Done">
        <Banner tone="done" title="Everything is packed" />
      </Shown>
      <Shown label="No signal, which cannot be closed">
        <Banner tone="offline" title="No signal">
          Changes are kept on this phone and sent when you are back.
        </Banner>
      </Shown>
    </div>
  );
}

function ProgressDemo() {
  const total = 18;
  const [done, setDone] = useState(4);
  return (
    <div className="grid gap-6">
      <States>
        <Shown label="Nothing yet">
          <ProgressBar done={0} total={total} word="packed" />
        </Shown>
        <Shown label="Under way">
          <ProgressBar done={4} total={total} word="packed" />
        </Shown>
        <Shown label="All of it">
          <ProgressBar done={total} total={total} word="packed" />
        </Shown>
        <Shown label="Nothing to count: it steps aside for the empty state">
          <ProgressBar done={0} total={0} word="packed" />
          <p className="text-[15px] text-muted-foreground">
            (Nothing is drawn. The list says “No things yet”.)
          </p>
        </Shown>
      </States>
      <Shown label="Ring, where there is no room for a line">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {[0, 4, 11, total].map((count) => (
            <span key={count} className="flex items-center gap-2 text-sm">
              <ProgressRing done={count} total={total} word="packed" />
              {count} of {total}
            </span>
          ))}
          <ProgressRing done={11} total={total} word="packed" size={32} />
        </div>
      </Shown>
      <Shown label="Try it">
        <div className="flex max-w-md flex-wrap items-center gap-4">
          <Stepper
            label="Things packed"
            value={done}
            onChange={setDone}
            min={0}
            max={total}
          />
          <ProgressRing done={done} total={total} word="packed" size={28} />
          <ProgressBar
            done={done}
            total={total}
            word="packed"
            className="min-w-40 flex-1"
          />
        </div>
      </Shown>
    </div>
  );
}

function SkeletonDemo() {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="grid gap-6">
      <Shown label="The page keeps its shape when the rows arrive">
        <div className="max-w-md">
          <div className="toolbar mb-1">
            <SlidingSegments
              label="Show the list"
              value={loaded ? "loaded" : "loading"}
              onChange={(next) => setLoaded(next === "loaded")}
              options={[
                { value: "loading", label: "Loading" },
                { value: "loaded", label: "Loaded" },
              ]}
            />
          </div>
          {loaded ? (
            <ul className="divide-y divide-border">
              {["Passport", "Phone charger", "Wool socks"].map((name) => (
                <li key={name} className={LINE}>
                  <span
                    aria-hidden
                    className="size-6 shrink-0 rounded-full border-2 border-input"
                  />
                  <span className="min-w-0 flex-1 truncate text-[15px]">
                    {name}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <SkeletonRows rows={3} />
          )}
        </div>
      </Shown>
      <States className="sm:grid-cols-3">
        <Shown label="Rows with an icon">
          <SkeletonRows rows={2} lead="icon" />
        </Shown>
        <Shown label="Plain rows">
          <SkeletonRows rows={2} lead="none" />
        </Shown>
        <Shown label="A group heading">
          <SkeletonHeading />
        </Shown>
      </States>
    </div>
  );
}

function StepperDemo() {
  const [socks, setSocks] = useState(3);
  const [low, setLow] = useState(1);
  const [gone, setGone] = useState(false);
  const [high, setHigh] = useState(99);
  return (
    <States>
      <Shown label="In the middle: tap, or type a number">
        <Stepper label="Wool socks" value={socks} onChange={setSocks} />
      </Shown>
      <Shown label="At the lowest: minus rests">
        <Stepper label="Nights" value={low} onChange={setLow} />
      </Shown>
      <Shown label="At the lowest, where one fewer means none">
        {gone ? (
          <button
            type="button"
            className="tool press"
            onClick={() => setGone(false)}
          >
            Put it back
          </button>
        ) : (
          <Stepper
            label="Sunglasses"
            value={1}
            onChange={() => undefined}
            max={1}
            onRemove={() => {
              setGone(true);
              toast("Sunglasses removed", {
                action: { label: "Undo", onClick: () => setGone(false) },
              });
            }}
          />
        )}
      </Shown>
      <Shown label="At the highest: plus rests">
        <Stepper label="Tissues" value={high} onChange={setHigh} />
      </Shown>
    </States>
  );
}

function StatusDemo() {
  return (
    <div className="grid gap-6">
      <Shown label="Each standing, with its word">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <Status standing="done">Packed</Status>
          <Status standing="now">Now</Status>
          <Status standing="todo">2 to go</Status>
          <Status standing="idle">Not started</Status>
          <Status standing="maybe">Maybe</Status>
        </div>
      </Shown>
      <Shown label="On a row, beside what it is about">
        <ul className="max-w-md divide-y divide-border">
          <li className={LINE}>
            <Line
              icon={PLAN_ICONS.food}
              tint={PLAN_TINTS.food}
              name="Dinner at the inn"
            >
              <Status standing="done">Booked</Status>
            </Line>
          </li>
          <li className={LINE}>
            <Line
              icon={PLAN_ICONS.activity}
              tint={PLAN_TINTS.activity}
              name="Sleigh ride"
            >
              <Status standing="maybe">Maybe</Status>
            </Line>
          </li>
        </ul>
      </Shown>
    </div>
  );
}

function TitleLineDemo() {
  return (
    <div className="grid gap-4">
      <Shown label="One line: the page, one fact, its view, everything rare">
        <div className="toolbar max-w-2xl">
          <Suitcase
            aria-hidden
            className="icon-ink size-5 shrink-0 [--tint:var(--area,var(--muted-foreground))] max-[359px]:hidden"
          />
          <p className="font-display text-2xl">Packing</p>
          <span className="tag max-sm:hidden">In 4 days</span>
          <span className="flex-1" />
          <PackingView />
          <ToolMenu
            label="More"
            icon={Ellipsis}
            iconOnly
            entries={[
              {
                kind: "action",
                label: "Print the list",
                icon: Printer,
                onSelect: () => toast("This would open the printer"),
              },
              {
                kind: "action",
                label: "Copy from another trip",
                icon: Copy,
                onSelect: () => toast("This would list your other trips"),
              },
            ]}
          />
        </div>
      </Shown>
      <Waiting>
        The line itself is TitleBar, which the navigation thread builds once
        Drew has approved its blueprint. What is shown here are the kit’s tools
        sitting in the theme’s toolbar.
      </Waiting>
    </div>
  );
}

const STEPS = [
  {
    title: "Everything you’re taking",
    body: "Tick a thing when it’s in the bag. It moves to Packed at the bottom.",
  },
  {
    title: "Add as you think of it",
    body: "Type a word and pick from the list, or press Enter to add it as it is.",
  },
];

function CoachMarkDemo() {
  // The note's place: a step of the walk, or the single note.
  const [at, setAt] = useState<"one" | 0 | 1 | null>(null);
  const [row, setRow] = useState<HTMLElement | null>(null);
  const [add, setAdd] = useState<HTMLElement | null>(null);
  const step = at === "one" ? 1 : (at ?? 0);
  const close = () => setAt(null);
  return (
    <div className="grid max-w-md gap-4">
      <ul className="divide-y divide-border">
        <li ref={setRow} className={LINE}>
          <Line
            icon={PACKING_ICONS.electronics}
            tint={PACKING_TINTS.electronics}
            name="Phone charger"
          />
        </li>
      </ul>
      <button
        ref={setAdd}
        type="button"
        className="tool press justify-self-start"
        onClick={() => setAt("one")}
      >
        <Plus aria-hidden className="size-4" />
        Add a thing
      </button>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-quiet press"
          onClick={() => setAt("one")}
        >
          One mark
        </button>
        <button
          type="button"
          className="btn btn-quiet press"
          onClick={() => setAt(0)}
        >
          A walk of two
        </button>
      </div>
      {/* It dims and holds the whole page while mounted, so only for a note. */}
      {at !== null && (
        <CoachMark
          onClose={close}
          note={{
            eyebrow: "Packing",
            ...STEPS[step],
            target: step === 0 ? row : add,
            actions:
              at === "one" ? (
                <StepActions
                  index={0}
                  count={1}
                  onBack={close}
                  onNext={close}
                />
              ) : (
                <StepActions
                  index={step}
                  count={2}
                  onBack={() => setAt(0)}
                  onNext={() => (step === 0 ? setAt(1) : close())}
                />
              ),
          }}
        />
      )}
    </div>
  );
}

function rowEntries(name: string): MenuEntry[] {
  return [
    {
      kind: "action",
      label: "Edit",
      icon: Pencil,
      onSelect: () => toast(`Editing ${name}`),
    },
    {
      kind: "action",
      label: "Duplicate",
      icon: Copy,
      onSelect: () =>
        toast(`${name} duplicated`, {
          action: { label: "Undo", onClick: () => toast("Copy removed") },
        }),
    },
    { kind: "divider" },
    {
      kind: "action",
      label: "Delete",
      icon: Trash2,
      danger: true,
      onSelect: () =>
        toast(`${name} deleted`, {
          action: { label: "Undo", onClick: () => toast(`${name} is back`) },
        }),
    },
  ];
}

function RowMenuDemo() {
  return (
    <Shown label="Right-click a row, or press and hold it on a phone. The same list is behind “more”.">
      <ul className="max-w-md divide-y divide-border">
        {(
          [
            ["Passport", "documents"],
            ["Phone charger", "electronics"],
            ["Wool socks", "clothing"],
          ] as const
        ).map(([name, group]) => (
          <RowMenu key={name} entries={rowEntries(name)}>
            <li
              className={cn(LINE, "select-none [-webkit-touch-callout:none]")}
            >
              <Line
                icon={PACKING_ICONS[group]}
                tint={PACKING_TINTS[group]}
                name={name}
              >
                <ToolMenu
                  label={`More for ${name}`}
                  icon={Ellipsis}
                  entries={rowEntries(name)}
                  iconOnly
                />
              </Line>
            </li>
          </RowMenu>
        ))}
      </ul>
    </Shown>
  );
}

function DialogDemo() {
  return (
    <States>
      <Shown label="Asks, works, then closes">
        <ConfirmDialog
          trigger={
            <button type="button" className="btn btn-danger press">
              Delete Carry-on
            </button>
          }
          title="Delete Carry-on?"
          confirmLabel="Delete Carry-on"
          pendingLabel="Deleting…"
          onConfirm={async () => {
            await wait(900);
            toast("Carry-on deleted");
          }}
        >
          The 12 things in it stay on your list and go back to “Not in a bag
          yet”.
        </ConfirmDialog>
      </Shown>
      <Shown label="When it cannot be saved, it stays open and says so">
        <ConfirmDialog
          trigger={
            <button type="button" className="btn btn-danger press">
              Delete the trip
            </button>
          }
          title="Delete Lake weekend?"
          confirmLabel="Delete the trip"
          pendingLabel="Deleting…"
          onConfirm={async () => {
            await wait(900);
            throw new Error("The gallery pretends this save failed");
          }}
        >
          Its 9 plans, 6 looks and packing list go with it. This cannot be
          undone.
        </ConfirmDialog>
      </Shown>
    </States>
  );
}

function OverlayDemo() {
  return (
    <States>
      <Shown label="With a title and a tool">
        <Overlay
          title="On the hill"
          description="Saturday, added by Maya"
          trigger={
            <button type="button" className="btn btn-quiet press">
              Open a photo
            </button>
          }
          tools={
            <IconButton
              icon={Share}
              label="Share"
              onClick={() => toast("Link copied")}
            />
          }
        >
          <div className="mx-auto max-w-3xl p-5">
            <Photo
              src={NOON}
              alt="Inspiration for On the hill"
              shape="landscape"
            />
          </div>
        </Overlay>
      </Shown>
      <Shown label="Where the title would only repeat the picture">
        <Overlay
          title="Dinner look"
          hideTitle
          trigger={
            <button type="button" className="btn btn-quiet press">
              Open without a title
            </button>
          }
        >
          <div className="mx-auto max-w-3xl p-5">
            <Photo src={EVENING} alt="Dinner look" shape="landscape" />
          </div>
        </Overlay>
      </Shown>
    </States>
  );
}

function ToolMenuDemo() {
  const [whose, setWhose] = useState("all");
  const [hidePacked, setHidePacked] = useState(false);
  const [onlyBagless, setOnlyBagless] = useState(false);
  const [order, setOrder] = useState("group");
  const count =
    (whose === "all" ? 0 : 1) + (hidePacked ? 1 : 0) + (onlyBagless ? 1 : 0);
  const on =
    count > 1
      ? `${count} filters`
      : whose !== "all"
        ? whose
        : hidePacked
          ? "Not packed"
          : onlyBagless
            ? "No bag yet"
            : undefined;
  return (
    <Shown label="A drop-down on a computer, a sheet on a phone, from one list. Set a filter and the tool names it.">
      <div className="toolbar">
        <ToolMenu
          label="Filter"
          icon={ListFilter}
          on={on}
          align="start"
          entries={[
            {
              kind: "choice",
              label: "Whose things",
              value: whose,
              onChange: setWhose,
              options: [
                { value: "all", label: "Everyone" },
                { value: "Maya", label: "Maya" },
                { value: "Jo", label: "Jo" },
              ],
            },
            { kind: "divider" },
            {
              kind: "check",
              label: "Hide packed",
              checked: hidePacked,
              onChange: setHidePacked,
            },
            {
              kind: "check",
              label: "Only things in no bag",
              checked: onlyBagless,
              onChange: setOnlyBagless,
            },
          ]}
        />
        <ToolMenu
          label="Sort"
          icon={ArrowDownUp}
          align="start"
          entries={[
            {
              kind: "choice",
              label: "Order",
              value: order,
              onChange: setOrder,
              options: [
                { value: "group", label: "By kind" },
                { value: "bag", label: "By bag" },
                { value: "name", label: "A to Z" },
              ],
            },
          ]}
        />
        <ToolMenu
          label="More"
          icon={Ellipsis}
          align="start"
          entries={[
            {
              kind: "action",
              label: "Share the list",
              icon: Share,
              onSelect: () => toast("Link copied"),
            },
            {
              kind: "action",
              label: "Print",
              icon: Printer,
              onSelect: () => toast("Sent to the printer"),
            },
            { kind: "divider" },
            {
              kind: "action",
              label: "Clear the list",
              icon: Trash2,
              danger: true,
              onSelect: () =>
                toast("List cleared", {
                  action: {
                    label: "Undo",
                    onClick: () => toast("List is back"),
                  },
                }),
            },
          ]}
        />
      </div>
    </Shown>
  );
}

function PopoverDemo() {
  const [color, setColor] = useState<string | null>("blue");
  return (
    <Shown label="A small box tied to the thing it changes">
      <Popover>
        <PopoverTrigger className="tool press">
          <span
            aria-hidden
            className={cn(
              "size-4 rounded-full bg-[var(--tint)]",
              tintFor(color),
            )}
          />
          Bag color
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto rounded-2xl p-3.5">
          <PopoverTitle className="caps mb-2.5">Bag color</PopoverTitle>
          <SwatchPicker
            label="Bag color"
            value={color}
            onChange={setColor}
            swatches={SWATCHES.slice(0, 6)}
          />
        </PopoverContent>
      </Popover>
    </Shown>
  );
}

function ToastDemo() {
  return (
    <Shown label="One at a time, at the bottom, above the navigation bar on a phone">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-quiet press"
          onClick={() =>
            toast("Wool socks packed", {
              action: {
                label: "Undo",
                onClick: () => toast("Wool socks unpacked"),
              },
            })
          }
        >
          With Undo
        </button>
        <button
          type="button"
          className="btn btn-quiet press"
          onClick={() => toast("Link copied")}
        >
          Just the news
        </button>
        <button
          type="button"
          className="btn btn-quiet press"
          onClick={() =>
            toast("That didn’t save", {
              tone: "problem",
              action: { label: "Retry", onClick: () => toast("Saved") },
            })
          }
        >
          A problem, with Retry
        </button>
      </div>
    </Shown>
  );
}

function TooltipDemo() {
  const [on, setOn] = useState(true);
  return (
    <Shown label="Rest the pointer on one. A phone shows no tooltip, so these icons are ones people know.">
      <div className="toolbar">
        <IconButton icon={ListFilter} label="Filter" />
        <IconButton icon={Search} label="Search" shortcut="/" />
        <IconButton
          icon={ArrowDownUp}
          label={on ? "Sorted A to Z" : "Sort"}
          on={on}
          onClick={() => setOn(!on)}
        />
        <IconButton icon={Ellipsis} label="More" disabled />
      </div>
    </Shown>
  );
}

function AvatarDemo() {
  return (
    <States>
      <Shown label="Three sizes, each in the person's color">
        <div className="flex items-center gap-3">
          <PersonAvatar name="Maya" tint="tint-pink-600" size="sm" />
          <PersonAvatar name="Maya" tint="tint-pink-600" />
          <PersonAvatar name="Maya" tint="tint-pink-600" size="lg" />
          <PersonAvatar name="Jo" tint="tint-blue-600" size="lg" />
          <PersonAvatar name="Sam" size="lg" />
        </div>
      </Shown>
      <Shown label="A pet, in the same frame">
        <div className="flex items-center gap-3">
          <PersonAvatar name="Biscuit the dog" tint="tint-amber-600" size="lg">
            <span className="icon-tile grid size-full place-items-center">
              <PET_ICONS.dog aria-hidden className="size-5" />
            </span>
          </PersonAvatar>
          <PersonAvatar name="Miso the cat" tint="tint-violet-600" size="lg">
            <span className="icon-tile grid size-full place-items-center">
              <PET_ICONS.cat aria-hidden className="size-5" />
            </span>
          </PersonAvatar>
        </div>
      </Shown>
      <Shown
        label="On a row, standing in for “Maya’s”"
        className="sm:col-span-2"
      >
        <ul className="max-w-md divide-y divide-border">
          <li className={LINE}>
            <Line name="Wool socks">
              <PersonAvatar name="Maya" tint="tint-pink-600" size="sm" />
            </Line>
          </li>
          <li className={LINE}>
            <Line name="Phone charger">
              <PersonAvatar name="Jo" tint="tint-blue-600" size="sm" />
            </Line>
          </li>
        </ul>
      </Shown>
    </States>
  );
}

function IconGrid({
  icons,
  tints,
  ink = false,
}: {
  icons: Record<string, LucideIcon>;
  tints: Record<string, string>;
  ink?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-3">
      {Object.entries(icons).map(([key, Icon]) => (
        <li key={key} className="flex w-24 flex-col items-center gap-1.5">
          {ink ? (
            <Icon aria-hidden className={cn("icon-ink size-6", tints[key])} />
          ) : (
            <span
              className={cn(
                "icon-tile grid size-9 place-items-center rounded-xl",
                tints[key],
              )}
            >
              <Icon aria-hidden className="size-5" />
            </span>
          )}
          <span className="label-tiny w-full truncate text-center text-muted-foreground">
            {key}
          </span>
        </li>
      ))}
    </ul>
  );
}

function IconDemo() {
  return (
    <div className="grid gap-6">
      <Shown label="The four areas">
        <IconGrid
          icons={{
            overview: House,
            plan: CalendarDays,
            outfits: Hanger,
            packing: Suitcase,
          }}
          tints={{
            overview: "tint-stone-500",
            plan: "tint-indigo-600",
            outfits: "tint-pink-600",
            packing: "tint-amber-600",
          }}
        />
      </Shown>
      <Shown label="Packing groups, on a soft tile">
        <IconGrid icons={PACKING_ICONS} tints={PACKING_TINTS} />
      </Shown>
      <Shown label="Kinds of plan, as colored line">
        <IconGrid icons={PLAN_ICONS} tints={PLAN_TINTS} ink />
      </Shown>
    </div>
  );
}

function PhotoDemo() {
  return (
    <div className="grid max-w-2xl grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
      <Shown label="Tall">
        <Photo src={MORNING} alt="Breakfast look" />
      </Shown>
      <Shown label="Square">
        <Photo src={NOON} alt="On the hill" shape="square" />
      </Shown>
      <Shown label="While it loads">
        <Skeleton className="aspect-square w-full rounded-none border border-border" />
      </Shown>
      <Shown label="Cannot be shown">
        <Photo
          src="data:image/png;base64,AAAA"
          alt="Dinner look"
          shape="square"
        />
      </Shown>
      <Shown label="Wide" className="col-span-2">
        <Photo src={EVENING} alt="The inn at dusk" shape="landscape" />
      </Shown>
    </div>
  );
}

/** The live example for each catalogue entry, by its id. */
export const DEMOS: Record<string, ComponentType> = {
  controls: ControlsDemo,
  accordion: FoldDemo,
  "color-picker": SwatchDemo,
  carousel: RailDemo,
  banner: BannerDemo,
  progress: ProgressDemo,
  "side-navigation": () => (
    <Waiting>
      The live app has a floating bar on a phone and a side menu on a computer.
      The navigation thread’s blueprint replaces both with AreaNav, built once
      Drew has approved it, so it is not copied here.
    </Waiting>
  ),
  skeleton: SkeletonDemo,
  stepper: StepperDemo,
  "status-dot": StatusDemo,
  "top-bar": TitleLineDemo,
  "coach-mark": CoachMarkDemo,
  "context-menu": RowMenuDemo,
  dialog: DialogDemo,
  overlay: OverlayDemo,
  "dropdown-menu": ToolMenuDemo,
  popover: PopoverDemo,
  toast: ToastDemo,
  tooltip: TooltipDemo,
  avatar: AvatarDemo,
  icon: IconDemo,
  logo: () => (
    <Waiting>
      No mark has been drawn yet, and the app still carries the starter icon.
      The design thread decides it.
    </Waiting>
  ),
  photo: PhotoDemo,
  board: () => (
    <Waiting>
      The board view of a trip is being built by the thread “Prototype board
      game trip view”, with picture cards for the stops and a marker that looks
      like a person. It shows here once it is in. No round counters: Drew ruled
      those out.
    </Waiting>
  ),
  motion: MotionGallery,
};
