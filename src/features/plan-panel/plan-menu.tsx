"use client";

import { Ellipsis, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export type MenuChoice = {
  label: string;
  icon: LucideIcon;
  onChoose: () => void;
};

/** A corner button on the picture: 42px of white glass, 44 to a finger. */
export const CORNER =
  "relative grid size-[42px] cursor-pointer place-items-center rounded-[14px] shadow-[0_0_0_1px_rgb(255_255_255/0.7),0_8px_16px_-8px_rgb(34_58_74/0.5)] backdrop-blur-md before:absolute before:-inset-1";
export const CORNER_GLASS =
  "bg-white/86 text-[#111114] hover:bg-white transition-colors";

/** The three dots of an opened plan, and what they unfold. */
export function PlanMenu({ choices }: { choices: MenuChoice[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const move = (event: React.KeyboardEvent) => {
    const rows = [
      ...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []),
    ];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const to = {
      ArrowDown: (at + 1) % rows.length,
      ArrowUp: (at - 1 + rows.length) % rows.length,
      Home: 0,
      End: rows.length - 1,
    }[event.key];
    if (to !== undefined) rows[to].focus();
    else if (event.key === "Escape") button.current?.focus();
    else if (event.key !== "Tab") return;
    // Escape folds the menu, not the whole plan.
    if (event.key !== "Tab") event.preventDefault();
    if (event.key === "Escape" || event.key === "Tab") setOpen(false);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys belong to the menu inside
    <div ref={root} onKeyDown={open ? move : undefined}>
      <button
        ref={button}
        type="button"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-tour="plan-more"
        className={`${CORNER} ${open ? "bg-[#111114] text-white" : CORNER_GLASS}`}
        onClick={() => setOpen(!open)}
      >
        <Ellipsis className="size-5" strokeWidth={3.2} aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label="More"
          className="absolute top-[52px] right-0 z-10 w-[206px] rounded-[20px] bg-white/95 p-1.5 shadow-[0_0_0_1px_rgb(255_255_255/0.9),0_24px_44px_-16px_rgb(34_58_74/0.75)] backdrop-blur-xl"
        >
          {choices.map(({ label, icon: Icon, onChoose }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="flex h-[46px] w-full cursor-pointer items-center gap-[13px] rounded-[14px] px-3 text-left text-[15.5px] font-bold outline-none hover:bg-[#302c7c]/8 focus-visible:bg-[#302c7c]/8"
              onClick={() => {
                button.current?.focus();
                setOpen(false);
                onChoose();
              }}
            >
              <Icon className="size-[21px]" strokeWidth={1.9} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
