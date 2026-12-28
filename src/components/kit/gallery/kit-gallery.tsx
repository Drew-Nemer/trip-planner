"use client";

import { CalendarDays, House, List, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Hanger, Suitcase } from "@/components/icons";
import { cn } from "@/lib/utils";
import { KIT, type KitEntry, VERDICT_WORDS, type Verdict } from "../catalog";
import { Fold, FoldGroup } from "../fold";
import { type Standing, Status, StatusDot } from "../status-dot";
import { Toaster } from "../toast";
import { ToolMenu } from "../tool-menu";
import { DEMOS } from "./demos";

/**
 * The color each area lends to the pieces inside it, through `--area`.
 * These are stand-ins taken from the icon set's area tints: the design
 * thread decides each area's real color, paper and texture.
 */
const AREAS: {
  key: string;
  label: string;
  icon: LucideIcon;
  color: string;
}[] = [
  { key: "overview", label: "Overview", icon: House, color: "" },
  {
    key: "plan",
    label: "Plan",
    icon: CalendarDays,
    color: "[--area:var(--color-indigo-600)]",
  },
  {
    key: "outfits",
    label: "Outfits",
    icon: Hanger,
    color: "[--area:var(--color-pink-600)]",
  },
  {
    key: "packing",
    label: "Packing",
    icon: Suitcase,
    color: "[--area:var(--color-amber-600)]",
  },
];

/** Teal for what is here, gray for what already was, red for what is still to come. */
const STANDING: Record<Verdict, Standing> = {
  had: "idle",
  improved: "done",
  new: "done",
  waiting: "todo",
  "left-out": "maybe",
};

function jumpTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ block: "start" });
}

/** Every element of the kit, live, in each of its states. */
export function KitGallery() {
  const [area, setArea] = useState("overview");
  const color = AREAS.find((each) => each.key === area)?.color;

  return (
    <div
      data-area={area}
      className={cn("mx-auto w-full max-w-6xl px-5 pb-32", color)}
    >
      <header className="toolbar sticky top-0 z-30 -mx-5 bg-background/90 px-5 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 backdrop-blur">
        <h1 className="font-display text-2xl sm:text-3xl">UI kit</h1>
        <fieldset className="seg ml-2 sm:ml-4">
          <legend className="sr-only">Show the pieces as they look in</legend>
          {AREAS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={area === key}
              aria-label={label}
              onClick={() => setArea(key)}
              className={cn("seg-item", area === key && "seg-on")}
            >
              <Icon aria-hidden className="size-4" />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </fieldset>
        <span className="flex-1" />
        <ToolMenu
          label="Jump to"
          icon={List}
          className="lg:hidden"
          entries={KIT.map((entry) => ({
            kind: "action",
            label: entry.asked,
            onSelect: () => jumpTo(entry.id),
          }))}
        />
      </header>

      <p className="mt-3 max-w-prose text-[15px] text-muted-foreground">
        Every element the app is built from, working, in each of its states.
        Make the window narrow to see how each one behaves on a phone. The
        switch beside the title shows how the pieces take on the color of the
        area they are in.
      </p>

      <div className="mt-6 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <nav
          aria-label="Elements"
          className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] self-start overflow-y-auto pb-6 lg:block"
        >
          <ul>
            {KIT.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  className="flex min-h-8 items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-secondary"
                >
                  <StatusDot
                    standing={STANDING[entry.verdict]}
                    label={VERDICT_WORDS[entry.verdict]}
                  />
                  {entry.asked}
                </a>
              </li>
            ))}
          </ul>
          <ul className="mt-4 grid gap-1.5 border-t border-border px-2 pt-4 text-[13px] text-muted-foreground">
            <li>
              <Status standing="done" className="text-[13px] text-inherit">
                Built or made better
              </Status>
            </li>
            <li>
              <Status standing="idle" className="text-[13px] text-inherit">
                Already had
              </Status>
            </li>
            <li>
              <Status standing="todo" className="text-[13px] text-inherit">
                Still to come
              </Status>
            </li>
            <li>
              <Status standing="maybe" className="text-[13px] text-inherit">
                Left out
              </Status>
            </li>
          </ul>
        </nav>

        <div className="divide-y divide-border">
          {KIT.map((entry) => (
            <Element key={entry.id} entry={entry} />
          ))}
        </div>
      </div>

      <Toaster />
    </div>
  );
}

function Element({ entry }: { entry: KitEntry }) {
  const Demo = DEMOS[entry.id];
  return (
    <section
      id={entry.id}
      aria-labelledby={`${entry.id}-title`}
      className="scroll-mt-20 py-9 first:pt-2"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${entry.id}-title`} className="font-display text-2xl">
          {entry.asked}
        </h2>
        <Status standing={STANDING[entry.verdict]}>
          {VERDICT_WORDS[entry.verdict]}
        </Status>
      </div>
      <p className="mt-1.5 max-w-prose text-[15px]">{entry.purpose}</p>

      {Demo && (
        <div className="mt-6">
          <Demo />
        </div>
      )}

      <FoldGroup className="mt-5 max-w-prose">
        <Fold value="about" label="When to use it" className="border-b-0">
          <dl className="grid gap-3 pb-1 text-[15px]">
            <div>
              <dt className="label-tiny text-muted-foreground">
                In the kit as
              </dt>
              <dd>{entry.name}</dd>
            </div>
            {entry.usedIn.length > 0 && (
              <div>
                <dt className="label-tiny text-muted-foreground">Used in</dt>
                <dd>
                  <ul className="list-disc pl-5">
                    {entry.usedIn.map((place) => (
                      <li key={place}>{place}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
            <div>
              <dt className="label-tiny text-muted-foreground">
                Pick something else when
              </dt>
              <dd>{entry.instead}</dd>
            </div>
            {entry.note && (
              <div>
                <dt className="label-tiny text-muted-foreground">Note</dt>
                <dd>{entry.note}</dd>
              </div>
            )}
            {entry.owner && (
              <div>
                <dt className="label-tiny text-muted-foreground">
                  Looked after by
                </dt>
                <dd>The thread “{entry.owner}”</dd>
              </div>
            )}
            {entry.files.length > 0 && (
              <div>
                <dt className="label-tiny text-muted-foreground">Files</dt>
                <dd className="font-mono text-[13px] break-all">
                  {entry.files.map((file) => (
                    <span key={file} className="block">
                      {file}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </Fold>
      </FoldGroup>
    </section>
  );
}
