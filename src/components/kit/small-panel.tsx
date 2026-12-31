"use client";

import { ArrowLeft, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { useFieldInSight } from "@/features/add-plan/field-in-sight";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { areaUnder } from "@/features/navigation/area-under";
import { cn } from "@/lib/utils";
import { useKeyboardUp } from "../use-keyboard-up";
import { useKeysFirst } from "../use-keys-first";
import { hasClosed, isPulledDown, useModal } from "../use-modal";
import { type PanelAct, PanelMenu } from "./panel-menu";
import styles from "./small-panel.module.css";

export type { PanelAct };

const TOOL =
  "press relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-[14px] before:absolute before:-inset-0.5";

/**
 * A small sheet about one thing, such as a look or a bag. It floats at the
 * foot of a phone and hangs under the right end of the strip on a computer,
 * and the thing it is about stays in sight. A tap in it does what it says
 * and offers Undo, so it has no Save button. What is done seldom, deleting
 * included, is behind the three dots. While a phone's keyboard is up it
 * stands on that, and its title and the cross stay however far it rolls.
 */
export function SmallPanel({
  label,
  title,
  fact,
  acts = [],
  isOpen,
  onBack,
  mayClose,
  onClose,
  children,
}: {
  /** What the panel is, read aloud: "About Dinner". */
  label: string;
  /** Its heading, or the field that changes it. */
  title: ReactNode;
  /** One line under the title. */
  fact?: ReactNode;
  /** Behind the three dots. Without any there are no dots. */
  acts?: PanelAct[];
  isOpen: boolean;
  /** For a second page of the panel: an arrow in front of its title. */
  onBack?: () => void;
  /** Keeps what was typed first. False when that failed: it stays open. */
  mayClose?: () => Promise<boolean>;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useModal(isOpen);
  useAboveKeyboard(dialog, isOpen);
  useFieldInSight(dialog, isOpen);
  const isTyping = useKeyboardUp();
  const keys = useKeysFirst();
  // The panel itself has the keyboard first, so nothing in it looks chosen,
  // unless there is a field in it that it was opened for.
  useEffect(() => {
    if (!isOpen) return;
    const field =
      dialog.current?.querySelector<HTMLElement>("[data-typed-first]");
    (field ?? dialog.current)?.focus({ preventScroll: true });
  }, [isOpen, dialog]);
  // What can't be saved holds the panel open once, so that the words are still
  // there to send again. Without signal that would be for good, so the next tap
  // leaves: the save is tried once more, and the notice says if it failed.
  const isHeld = useRef(false);
  const leave = async () => {
    const isAgain = isHeld.current;
    isHeld.current = true;
    const kept = mayClose?.() ?? true;
    if (isAgain || (await kept)) dialog.current?.close();
  };
  // Its height moves the notices out of its way: see the style sheet.
  const sized = useRef<ResizeObserver>(null);
  const measure = useCallback((inside: HTMLDivElement | null) => {
    sized.current?.disconnect();
    const panel = inside?.parentElement;
    if (!inside || !panel) return;
    sized.current = new ResizeObserver(() =>
      panel.style.setProperty("--panel-height", `${panel.offsetHeight}px`),
    );
    sized.current.observe(inside);
  }, []);
  if (!isOpen) return null;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={label}
      // On a computer the day list moves out from under it.
      data-beside-list
      data-stays-on-keys
      className={cn("sheet text-left outline-none", styles.panel)}
      onCancel={(event) => {
        // Escape, and the back gesture where a phone has one.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (onBack && !isPulledDown(event)) onBack();
        else void leave();
      }}
      onClose={(event) => {
        if (!hasClosed(event)) return;
        isHeld.current = false;
        onClose();
      }}
      onPointerDownCapture={keys.look}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target !== dialog.current || keys.wereUp()) return;
        const area = areaUnder(event);
        const panel = event.currentTarget;
        // What can't be saved holds the panel open, and her with it.
        void leave().then(() => !panel.open && area?.click());
      }}
    >
      <div ref={measure} className="px-3.5 pt-3.5 pb-3">
        <header
          className={cn("flex items-start gap-1", isTyping && styles.stays)}
        >
          {onBack && (
            <button
              type="button"
              aria-label="Back"
              className={cn(TOOL, "-ml-2")}
              onClick={onBack}
            >
              <ArrowLeft className="size-5" aria-hidden />
            </button>
          )}
          <div
            className={cn(
              "grid min-h-10 min-w-0 flex-1 content-center",
              !onBack && "pl-1.5",
            )}
          >
            {title}
            {fact}
          </div>
          {acts.length > 0 && <PanelMenu acts={acts} className={TOOL} />}
          <button
            type="button"
            aria-label="Close"
            className={cn(TOOL, "bg-foreground/6 hover:bg-foreground/10")}
            onClick={() => void leave()}
          >
            <X className="size-5" strokeWidth={2.4} aria-hidden />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** The title of a small panel, in the magazine's italic. */
export const PANEL_TITLE = "title-page text-[26px] leading-[1.15]";
