"use client";

import { Plus } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { SheetPanel, usePanel } from "@/components/sheet";

/** The dark button at the end of a strip: a sign, and a word if there is room. */
export const STRIP_PLUS =
  "strip-tool strip-add w-11 justify-center gap-0.5 px-0 text-[15px] font-bold worded:w-auto worded:pr-3 worded:pl-2 lg:px-0";

/**
 * The plus at the end of every page's strip, for a panel that opens
 * beside the page. `AddButton` is the same one with a dialog behind it.
 */
export function PlusButton({
  label,
  ...button
}: Omit<ComponentProps<"button">, "children" | "className" | "type"> & {
  /** What it adds here, read out and shown to a mouse: "Add a plan". */
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={STRIP_PLUS}
      {...button}
    >
      <Plus className="size-5.5" strokeWidth={2.4} aria-hidden />
      <span className="hidden worded:inline">Add</span>
    </button>
  );
}

/** The plus of a page that adds one thing, with the panel for it. */
export function AddButton({
  title,
  id,
  children,
}: {
  /** "Add a plan": what the button says, and the panel's title. */
  title: string;
  /** Lets another control open the panel by clicking this button. */
  id?: string;
  children: ReactNode;
}) {
  const { isThere, open, panel } = usePanel();
  return (
    <>
      <PlusButton id={id} label={title} onClick={open} />
      {isThere && (
        <SheetPanel title={title} {...panel}>
          {children}
        </SheetPanel>
      )}
    </>
  );
}
