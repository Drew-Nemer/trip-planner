"use client";

import { Ellipsis, type LucideIcon } from "lucide-react";
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { closeOnBack } from "../back-closes";
import { MENU_PANEL, MENU_ROW } from "./menu-style";

export type PanelAct = {
  label: string;
  icon: LucideIcon;
  onChoose: () => void;
};

/** Room left between the menu and the edge of the screen, in pixels. */
const EDGE = 8;

/**
 * The three dots of a small panel, and what they unfold. Drawn the plain way,
 * as the opened plan's: it hangs from its own button and opens on a tap. A
 * menu that is placed by measuring the page stayed out of sight in Safari,
 * inside a dialog with frosted glass.
 */
export function PanelMenu({
  acts,
  className,
}: {
  acts: PanelAct[];
  className: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();

  // Longer than the sheet, it reaches out of it, and up instead of off screen.
  useLayoutEffect(() => {
    const menu = list.current;
    const sheet = menu?.closest("dialog");
    if (!isOpen || !menu || !sheet) return;
    const { top, bottom } = menu.getBoundingClientRect();
    const isOut = bottom > sheet.getBoundingClientRect().bottom;
    const over = Math.min(bottom + EDGE - window.innerHeight, top - EDGE);
    if (over > 0) menu.style.translate = `0 ${-over}px`;
    sheet.toggleAttribute("data-menu-out", isOut);
    return () => sheet.removeAttribute("data-menu-out");
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    // The menu, not its first line, which would look chosen after a tap.
    list.current?.focus({ preventScroll: true });
    const close = () => setOpen(false);
    // A tap beside it only folds it, whatever lies under that finger.
    const away = (event: MouseEvent) => {
      if (root.current?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    document.addEventListener("click", away, true);
    const forget = closeOnBack(close);
    return () => {
      document.removeEventListener("click", away, true);
      forget();
    };
  }, [isOpen]);

  const move = (event: KeyboardEvent) => {
    const rows = [
      ...(list.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []),
    ];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const to = {
      ArrowDown: (at + 1) % rows.length,
      ArrowUp: at > 0 ? at - 1 : rows.length - 1,
      Home: 0,
      End: rows.length - 1,
    }[event.key];
    if (to !== undefined) rows[to].focus();
    else if (event.key !== "Escape" && event.key !== "Tab") return;
    if (event.key === "Tab") setOpen(false);
    else event.preventDefault();
    // Escape folds the menu, not the whole panel.
    if (event.key === "Escape") {
      button.current?.focus();
      setOpen(false);
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys belong to the menu inside
    <div
      ref={root}
      className="relative shrink-0"
      onKeyDown={isOpen ? move : undefined}
    >
      <button
        ref={button}
        type="button"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        className={cn(className, isOpen && "bg-foreground/10")}
        onClick={() => setOpen(!isOpen)}
      >
        <Ellipsis className="size-5" strokeWidth={3} aria-hidden />
      </button>
      {isOpen && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label="More"
          tabIndex={-1}
          className={cn(
            MENU_PANEL,
            "absolute top-[calc(100%+0.375rem)] right-0 z-10 border bg-white shadow-lg outline-none",
          )}
        >
          {acts.map(({ label, icon: Icon, onChoose }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={cn(
                MENU_ROW,
                "flex w-full items-center rounded-lg py-2 text-left font-semibold outline-none hover:bg-accent focus-visible:bg-accent active:bg-accent",
              )}
              onClick={() => {
                button.current?.focus({ preventScroll: true });
                setOpen(false);
                onChoose();
              }}
            >
              <Icon className="size-4.5 shrink-0" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
