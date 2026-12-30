"use client";

import { type ReactNode, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "./save-failed";
import { undone } from "./undone";

/**
 * Takes something away on the first tap, closes the panel it stood in and
 * offers Undo. Nobody has to say they are sure, because it can come back.
 * For what cannot come back there is `ConfirmButton`.
 */
export function RemoveButton<T>({
  remove,
  restore,
  gone,
  children,
  className = "btn btn-danger",
}: {
  /** Removes it and hands back all that is needed to restore it. */
  remove: () => Promise<T>;
  restore: (removed: T) => Promise<unknown>;
  /** What the notice says: "To-do deleted". */
  gone: string;
  children: ReactNode;
  className?: string;
}) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={className}
      disabled={isPending}
      onClick={({ currentTarget }) =>
        startTransition(async () => {
          const removed: T[] = [];
          const isGone = await saved(async () => {
            removed.push(await remove());
          });
          if (!isGone) return;
          currentTarget.closest("dialog")?.close();
          toast(gone, {
            action: {
              label: "Undo",
              onClick: () => undone(() => restore(removed[0])),
            },
          });
        })
      }
    >
      {children}
    </button>
  );
}
