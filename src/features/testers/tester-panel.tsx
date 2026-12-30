"use client";

import { useId, useOptimistic, useTransition } from "react";
import { ActionButton } from "@/components/action-button";
import { saved } from "@/components/save-failed";
import { Switch } from "@/components/ui/switch";
import { APP_NAME } from "@/lib/app";
import { forgetSteps, setRecording } from "./actions";
import { turn } from "./kept-switch";
import { dropSteps } from "./waiting";

/** Says what is kept of a tester's way through the app, and turns it off. */
export function TesterPanel({
  spaceKey,
  isOn,
  kept,
}: {
  spaceKey: string;
  isOn: boolean;
  /** How many steps there are. */
  kept: number;
}) {
  const id = useId();
  const [on, setOn] = useOptimistic(isOn);
  const [, startTransition] = useTransition();

  const change = (next: boolean) =>
    startTransition(async () => {
      setOn(next);
      // Here it stops at once, whatever the line is like.
      if (!next) {
        turn(spaceKey, false);
        dropSteps(spaceKey);
      }
      await saved(async () => {
        await setRecording(spaceKey, next);
        turn(spaceKey, next);
      });
    });

  return (
    <>
      <div className="flex items-center gap-4 py-1">
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
          <span className="block font-semibold">Note which buttons I use</span>
        </label>
        <Switch id={id} checked={on} onCheckedChange={change} />
      </div>
      <p className="mt-2 text-[15px] text-muted-foreground">
        It shows where the app gets confusing. Kept are the screens you open,
        the buttons you tap, how fast, and when you turn back. Never what you
        type, the names of your plans and things, or where you are.
      </p>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Whoever gave you {APP_NAME} reads it to make the app better. After 30
        days it is gone.
      </p>
      {kept > 0 && (
        <ActionButton
          className="btn btn-quiet mt-3"
          action={async () => {
            dropSteps(spaceKey);
            await forgetSteps(spaceKey);
          }}
        >
          Delete what was kept
        </ActionButton>
      )}
    </>
  );
}
