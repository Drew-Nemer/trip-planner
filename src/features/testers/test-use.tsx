"use client";

import { useParams, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "@/components/kit/toast-store";
import { hasSeen, markSeen } from "@/features/guide/seen";
import { askOnceADay, followTurns, isOn } from "./kept-switch";
import type { Recorder } from "./recorder";

/** The page comes first: nothing here is asked or loaded before that. */
const AFTER_MS = 2500;
const TOLD = "tester";
const TOLD_MS = 8000;

/**
 * Notes the way of a tester through the app (see `recorder.ts`). For anybody
 * else it asks once a day whether they are one, and loads nothing.
 */
export function TestUse() {
  const { spaceKey } = useParams<{ spaceKey: string }>();
  const address = `${usePathname()}?${useSearchParams()}`;
  const [recorder, setRecorder] = useState<Recorder | null>(null);

  useEffect(() => {
    let current: Recorder | null = null;
    let isLeft = false;
    const settle = async () => {
      const on = isOn(spaceKey);
      if (on === (current !== null)) return;
      if (!on) {
        current?.stop();
        current = null;
      } else {
        const { record } = await import("./recorder");
        if (isLeft || current || !isOn(spaceKey)) return;
        current = record(spaceKey);
        if (!hasSeen(TOLD)) {
          markSeen(TOLD);
          toast(
            "You’re a tester: the app notes which buttons you use. It’s under Settings on your profile.",
            { duration: TOLD_MS },
          );
        }
      }
      setRecorder(current);
    };
    // With no signal it is asked again the next time the app opens.
    const settleQuietly = () => void settle().catch(() => {});
    settleQuietly();
    const stopFollowing = followTurns(settleQuietly);
    const asking = setTimeout(
      () => void askOnceADay(spaceKey).catch(() => {}),
      AFTER_MS,
    );
    return () => {
      isLeft = true;
      clearTimeout(asking);
      stopFollowing();
      current?.stop();
    };
  }, [spaceKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another address is what there is to note
  useEffect(() => recorder?.arrived(), [recorder, address]);
  return null;
}
