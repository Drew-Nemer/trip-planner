"use client";

import { ArrowLeft, Ellipsis, type LucideIcon, X } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { BackCloses } from "@/components/back-closes";
import { useFieldInSight } from "@/features/add-plan/field-in-sight";
import { useAboveKeyboard } from "@/features/add-plan/use-keyboard";
import { cn } from "@/lib/utils";
import { useKeyboardUp } from "../use-keyboard-up";
import { useKeysFirst } from "../use-keys-first";
import { hasClosed, useModal } from "../use-modal";
import { MENU_PANEL, MENU_ROW } from "./menu-style";
import styles from "./small-panel.module.css";

export type PanelAct = {
  label: string;
  icon: LucideIcon;
  onChoose: () => void;
};

const TOOL =
  "press relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-[14px] before:absolute before:-inset-0.5";

/**
 * A small sheet about one thing, such as a look or a bag. It floats at the
 * foot of a phone and hangs under the right end of the strip on a computer,
 * and the thing it is about stays in sight. A tap in it does what it says
 * and offers Undo, so it has no Save button. What is done seldom, deleting
 * included, is behind the three dots.
 */
export function SmallPanel({
  label,
  title,
  fact,
  acts = [],
  isOpen,
  staysOnKeys = true,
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
  /**
   * Stands on a phone's keyboard instead of behind it, and while that is up
   * its title and the cross stay in sight however far the panel rolls.
   */
  staysOnKeys?: boolean;
  /** For a second page of the panel: an arrow in front of its title. */
  onBack?: () => void;
  /** Keeps what was typed first. False when that failed: it stays open. */
  mayClose?: () => Promise<boolean>;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useModal(isOpen);
  useAboveKeyboard(dialog, staysOnKeys && isOpen);
  useFieldInSight(dialog, staysOnKeys && isOpen);
  const isTyping = useKeyboardUp() && staysOnKeys;
  const keys = useKeysFirst();
  // The panel itself has the keyboard first, so nothing in it looks chosen,
  // unless there is a field in it that it was opened for.
  useEffect(() => {
    if (!isOpen) return;
    const field =
      dialog.current?.querySelector<HTMLElement>("[data-typed-first]");
    (field ?? dialog.current)?.focus({ preventScroll: true });
  }, [isOpen, dialog]);
  const leave = async () => {
    if (!mayClose || (await mayClose())) dialog.current?.close();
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
      data-stays-on-keys={staysOnKeys || undefined}
      className={cn("sheet text-left outline-none", styles.panel)}
      onCancel={(event) => {
        // Escape, and the back gesture where a phone has one.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (onBack) onBack();
        else void leave();
      }}
      onClose={(event) => {
        if (hasClosed(event)) onClose();
      }}
      onPointerDownCapture={keys.look}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target !== dialog.current || keys.wereUp()) return;
        void leave();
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
          {acts.length > 0 && (
            <Menu.Root modal={false}>
              <Menu.Trigger aria-label="More" className={TOOL}>
                <Ellipsis className="size-5" strokeWidth={3} aria-hidden />
              </Menu.Trigger>
              {/* Not moved to the page's end: behind an open dialog nothing
                  there can be seen or tapped. */}
              <Menu.Content
                data-slot="dropdown-menu-content"
                align="end"
                sideOffset={6}
                className={cn(MENU_PANEL, "z-10 border bg-white outline-none")}
              >
                <BackCloses />
                {acts.map(({ label: does, icon: Icon, onChoose }) => (
                  <Menu.Item
                    key={does}
                    className={cn(
                      MENU_ROW,
                      "flex items-center rounded-lg font-semibold outline-none data-highlighted:bg-accent",
                    )}
                    onSelect={onChoose}
                  >
                    <Icon className="size-4.5" aria-hidden />
                    {does}
                  </Menu.Item>
                ))}
              </Menu.Content>
            </Menu.Root>
          )}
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
