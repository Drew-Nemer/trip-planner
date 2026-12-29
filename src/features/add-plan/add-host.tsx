"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { shownPart } from "@/features/navigation/shown-part";
import {
  type Adds,
  DraftContext,
  HostContext,
  type ShownDraft,
  type Start,
  StartContext,
  useStartAdding,
} from "./adding";

/**
 * Around all the pages of a trip: one add panel for every plus on them. It
 * stays while the pages change, so a line that was half typed is still there
 * on the next one.
 */
export function AddHost({
  panel,
  children,
}: {
  /** The `AddPanel`, which may arrive after the page. */
  panel: ReactNode;
  children: ReactNode;
}) {
  const [asked, setAsked] = useState<Start | null>(null);
  const [draft, show] = useState<ShownDraft | null>(null);
  const start = useCallback((to: Start = {}) => setAsked({ ...to }), []);
  const close = useCallback(() => setAsked(null), []);
  const hosting = useMemo(() => ({ asked, close, show }), [asked, close]);

  // Another page, by the back button or by opening a look.
  const pathname = usePathname();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the path says when
  useEffect(() => close, [pathname, close]);

  // The panel covers the foot of the page, so the plan being typed is brought
  // up beside it.
  const at = draft && `${draft.day} ${draft.at}`;
  useEffect(() => {
    if (!at) return;
    shownPart("draft")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [at]);

  return (
    <StartContext value={start}>
      <DraftContext value={draft}>{children}</DraftContext>
      <HostContext value={hosting}>{panel}</HostContext>
    </StartContext>
  );
}

/** The one button that adds, at the end of the title strip. */
export function AddPlus({ adds = "plan" }: { adds?: Adds }) {
  const start = useStartAdding();
  return (
    <button
      type="button"
      aria-label="Add"
      aria-haspopup="dialog"
      className="strip-tool strip-add w-11 justify-center rounded-[0.875rem] px-0"
      onClick={() => start({ adds })}
    >
      <Plus className="size-5.5" strokeWidth={2.4} aria-hidden />
    </button>
  );
}
