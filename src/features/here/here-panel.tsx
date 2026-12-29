"use client";

import { useId, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { choose, REFUSED_WORDS, turnOn, useChoice } from "./choice";

/** Turns location on and off, for the phone it is open on. */
export function HerePanel() {
  const id = useId();
  const isOn = useChoice() === "on";
  const [state, setState] = useState<"asking" | "refused" | null>(null);

  async function change(on: boolean) {
    setState(on ? "asking" : null);
    if (!on) return choose("off");
    setState((await turnOn()) ? null : "refused");
  }

  return (
    <>
      <div className="flex items-center gap-4 py-1">
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
          <span className="block font-semibold">
            Mark arrivals by itself, on this phone
          </span>
        </label>
        <Switch
          id={id}
          checked={isOn || state === "asking"}
          onCheckedChange={change}
        />
      </div>
      <p className="mt-2 text-[15px] text-muted-foreground" aria-live="polite">
        {state === "asking"
          ? "Your phone asks now. If nothing comes up, it can’t be turned on here."
          : state === "refused"
            ? REFUSED_WORDS
            : "It only looks while the app is open. Where you are stays on this phone and is never saved or sent."}
      </p>
    </>
  );
}
