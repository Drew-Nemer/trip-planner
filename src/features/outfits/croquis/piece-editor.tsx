"use client";

/**
 * Changing a piece by tapping: its picture on top, a tab for each part of it,
 * and the choices drawn as the piece itself would look. `usePiece` holds what
 * it is by now, so that the panel's title can change its name too.
 *
 * The layout and the value-and-onChange shape are adapted from
 * avatars-customizer (github.com/schoolhouse-world/avatars-customizer),
 * Copyright (c) 2019 Chris Gross, MIT License. See THIRD_PARTY_NOTICES.md.
 */

import { Check, RotateCcw, Undo2 } from "lucide-react";
import { useState } from "react";
import { glide } from "@/components/kit/motion/flights";
import type { CroquisSlot, Look } from "./croquis";
import {
  type Choice,
  change,
  type Detail,
  detailsFor,
  lookWith,
  readChanges,
  summaryOf,
} from "./details";
import { LookPicture, Swatch } from "./piece-picture";
import { calledNow, type Restyled, restyled, withDetail } from "./restyle";

/** The order the tabs come in; anything not named here follows. */
const ORDER = [
  "kind",
  "style",
  "color",
  "neck",
  "length",
  "shape",
  "leg",
  "sleeve",
  "fit",
  "print",
  "material",
  "closure",
];

const isFlag = (detail: Detail) =>
  detail.choices.length === 2 && detail.choices[0].value === "no";

/** One tab per detail, with the yes-or-no ones sharing the last tab. */
function tabsFor(look: Look): { key: string; label: string; of: Detail[] }[] {
  const details = detailsFor(look);
  const rank = (key: string) => {
    const at = ORDER.indexOf(key);
    return at < 0 ? ORDER.length : at;
  };
  const flags = details.filter(isFlag);
  return [
    ...details
      .filter((detail) => !isFlag(detail))
      .sort((a, b) => rank(a.key) - rank(b.key))
      .map((detail) => ({
        key: detail.key,
        label: detail.label,
        of: [detail],
      })),
    ...(flags.length > 0
      ? [{ key: "finish", label: "Finishing", of: flags }]
      : []),
  ];
}

/** A piece while it is being changed, with the way back. */
export function usePiece({
  name,
  slot,
  changes,
  onChange,
}: {
  name: string;
  slot: CroquisSlot;
  /** What was changed before, as kept with the piece. */
  changes: unknown;
  /** Called after every change; the name follows what the piece looks like. */
  onChange: (piece: Restyled) => void;
}) {
  const [now, setNow] = useState<Restyled>(() => ({
    name,
    look: readChanges(changes),
  }));
  const [before, setBefore] = useState<Restyled[]>([]);
  const look = lookWith(now.name, slot, now.look);

  const show = (next: Restyled, back: Restyled[]) => {
    setBefore(back);
    setNow(next);
    onChange(next);
  };
  return {
    name: now.name,
    look,
    steps: before.length,
    pick: (key: string, value: string) => {
      if (!look) return;
      const next = withDetail(look, slot, key, value);
      if (next !== look) show(restyled(next, slot), [...before, now]);
    },
    /** Under a name someone typed. No name typed leaves it as it was. */
    call: (typed: string) => {
      const next = typed.trim();
      if (!next || next === now.name) return;
      show(calledNow({ ...now, slot }, next), [...before, now]);
    },
    undo: () => {
      const last = before.at(-1);
      if (last) show(last, before.slice(0, -1));
    },
    startOver: () => {
      if (before.length > 0) show(before[0], []);
    },
  };
}

export function PieceEditor({
  look,
  steps,
  pick,
  undo,
  startOver,
}: Pick<
  ReturnType<typeof usePiece>,
  "steps" | "pick" | "undo" | "startOver"
> & { look: Look }) {
  const [tab, setTab] = useState<string | null>(null);

  const tabs = tabsFor(look);
  const open = tabs.find((each) => each.key === tab) ?? tabs[0];
  const main = open.of[0];

  return (
    <div>
      <div className="flex items-center gap-4">
        <div className="grid size-36 shrink-0 place-items-center rounded-2xl bg-secondary">
          <LookPicture look={look} size={124} label={look.name} />
        </div>
        <div className="min-w-0 flex-1">
          <p aria-live="polite" className="text-sm leading-relaxed">
            {summaryOf(look)}
          </p>
          <div className="mt-2 -ml-2.5 flex flex-wrap">
            <button
              type="button"
              className="tool press disabled:cursor-default disabled:opacity-35"
              disabled={steps === 0}
              onClick={undo}
            >
              <Undo2 className="size-4" aria-hidden /> Undo
            </button>
            {steps > 1 && (
              <button type="button" className="tool press" onClick={startOver}>
                <RotateCcw className="size-4" aria-hidden /> Start over
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="What to change"
        className="-mx-3.5 mt-4 flex gap-1 overflow-x-auto px-3.5 pb-1 [scrollbar-width:none]"
      >
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={key === open.key}
            className={`press min-h-10 shrink-0 cursor-pointer rounded-full px-3.5 text-sm font-semibold ${
              key === open.key
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-secondary"
            }`}
            onClick={(event) => {
              setTab(key);
              event.currentTarget.scrollIntoView({
                behavior: glide(),
                inline: "center",
                block: "nearest",
              });
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={open.label} className="mt-3 min-h-60">
        {main.show === "color" ? (
          <Colors detail={main} look={look} onPick={pick} />
        ) : open.key === "finish" ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            {open.of.map((detail) => (
              <div key={detail.key}>
                <p className="field-label">{detail.label}</p>
                <div className="flex gap-2">
                  {detail.choices.map((choice) => (
                    <Option
                      key={choice.value}
                      detail={detail}
                      choice={choice}
                      look={look}
                      onPick={pick}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-x-1.5 gap-y-3">
            {main.choices.map((choice) => (
              <Option
                key={choice.value}
                detail={main}
                choice={choice}
                look={look}
                onPick={pick}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** One choice: the piece as it would be, its neckline close up, or its cloth. */
function Option({
  detail,
  choice,
  look,
  onPick,
}: {
  detail: Detail;
  choice: Choice;
  look: Look;
  onPick: (key: string, value: string) => void;
}) {
  const on = choice.value === detail.value;
  const would = on ? look : change(look, detail.key, choice.value);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={choice.label}
      className="press block min-w-0 cursor-pointer self-start text-center"
      onClick={() => onPick(detail.key, choice.value)}
    >
      <span
        className={`tile mx-auto grid place-items-center overflow-hidden ${on ? "tile-on" : ""}`}
      >
        {detail.show === "swatch" ? (
          <Swatch look={would} size={62} />
        ) : (
          <LookPicture
            look={would}
            size={54}
            zoom={detail.show === "neck" ? "neck" : undefined}
          />
        )}
        {on && <Tick />}
      </span>
      <span
        className={`mt-1 block text-[11px] leading-[13px] font-semibold text-balance ${on ? "" : "text-muted-foreground"}`}
      >
        {choice.label}
      </span>
    </button>
  );
}

function Tick() {
  return (
    <span className="absolute -top-px -right-px grid size-4 place-items-center bg-foreground text-background">
      <Check className="size-3 stroke-[3]" aria-hidden />
    </span>
  );
}

function Colors({
  detail,
  look,
  onPick,
}: {
  detail: Detail;
  look: Look;
  onPick: (key: string, value: string) => void;
}) {
  const named = detail.choices.find((choice) => choice.value === detail.value);
  return (
    <div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-y-1.5">
        {detail.choices.map((choice) => {
          const on = choice.value === detail.value;
          return (
            <button
              key={choice.value}
              type="button"
              aria-label={choice.label}
              aria-pressed={on}
              title={choice.label}
              className="press grid min-h-11 cursor-pointer place-items-center"
              onClick={() => onPick(detail.key, choice.value)}
            >
              <span
                className={`block size-8 rounded-full border border-foreground/15 ${
                  on
                    ? "ring-2 ring-foreground ring-offset-2 ring-offset-white"
                    : ""
                }`}
                style={{ background: choice.value }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex min-h-11 items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">
          {named?.label ?? (detail.value ? "Your own color" : "No color yet")}
        </span>
        <label className="tool press">
          <input
            // Starts again from the piece's colour when another one is tapped.
            key={look.color}
            type="color"
            aria-label="Any other color"
            className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
            defaultValue={look.color}
            // React's onChange follows every step of a drag across the picker.
            // The browser's own "change" comes once, with the colour chosen.
            ref={(input) => {
              if (!input) return;
              const keep = () => onPick(detail.key, input.value);
              input.addEventListener("change", keep);
              return () => input.removeEventListener("change", keep);
            }}
          />
          Any color
        </label>
      </div>
    </div>
  );
}
