"use client";

import { ChevronDown } from "lucide-react";
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  use,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import styles from "./motion.module.css";

type Group = { open: string | null; setOpen: (id: string | null) => void };
const GroupContext = createContext<Group | null>(null);

/**
 * Rows that open in place, one at a time: opening one closes the other.
 * Without a group around it, each `ExpandRow` opens and closes by itself.
 */
export function ExpandGroup({
  children,
  defaultOpen = null,
}: {
  children: ReactNode;
  /** The `id` of the row that starts open, if any. */
  defaultOpen?: string | null;
}) {
  const [open, setOpen] = useState<string | null>(defaultOpen);
  const group = useMemo(() => ({ open, setOpen }), [open]);
  return <GroupContext value={group}>{children}</GroupContext>;
}

/**
 * A row that grows where it stands to show its details: a plan on the Plan
 * page, an item on Packing. The rows below slide down, the row above does
 * not move, and the page does not change. Tap it again to close it.
 *
 * `summary` is the row itself and becomes one button, so put no buttons or
 * links inside it: those go in `aside` (beside the row) or in the details.
 * Full editing still opens the sheet or the side panel.
 */
export function ExpandRow({
  id,
  summary,
  aside,
  children,
  className,
}: {
  /** Needed inside an `ExpandGroup`, to tell the rows apart. */
  id?: string;
  summary: ReactNode;
  /** Controls that stay beside the row, such as a tick box. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const group = use(GroupContext);
  const [own, setOwn] = useState(false);
  const made = useId();
  const key = id ?? made;
  const open = group ? group.open === key : own;
  const button = useRef<HTMLButtonElement>(null);

  const toggle = () =>
    group ? group.setOpen(open ? null : key) : setOwn(!open);

  // Escape closes the row from anywhere inside it.
  function onKeyDown(event: KeyboardEvent) {
    const inDialog = (event.target as Element).closest("dialog");
    if (event.key !== "Escape" || !open || inDialog) return;
    event.stopPropagation();
    toggle();
    button.current?.focus();
  }

  return (
    <div
      className={cn(styles.expand, className)}
      data-open={open ? "" : undefined}
    >
      <div className="flex items-center gap-1">
        <button
          ref={button}
          type="button"
          id={`${made}-row`}
          className={styles.expandSummary}
          aria-expanded={open}
          aria-controls={`${made}-more`}
          onClick={toggle}
          onKeyDown={onKeyDown}
        >
          <span className="min-w-0 flex-1">{summary}</span>
          <ChevronDown
            className={cn(styles.expandChevron, "size-4")}
            aria-hidden
          />
        </button>
        {aside}
      </div>
      <div className={styles.expandPanel}>
        <section
          id={`${made}-more`}
          aria-labelledby={`${made}-row`}
          className={styles.expandInner}
          inert={!open}
          onKeyDown={onKeyDown}
        >
          {children}
        </section>
      </div>
    </div>
  );
}
