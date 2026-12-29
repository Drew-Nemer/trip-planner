"use client";

import { Plus } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { SheetPanel } from "@/components/sheet";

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
      className="strip-tool strip-add"
      {...button}
    >
      <Plus className="size-5.5" strokeWidth={2.4} aria-hidden />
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
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <PlusButton id={id} label={title} onClick={() => setOpen(true)} />
      {isOpen && (
        <SheetPanel title={title} onClose={() => setOpen(false)}>
          {children}
        </SheetPanel>
      )}
    </>
  );
}
