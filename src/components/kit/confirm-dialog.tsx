"use client";

import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { checkConnection } from "@/components/connection";
import { announceSaved, SAVE_FAILED_MESSAGE } from "@/components/save-failed";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/**
 * The question asked before something big goes for good: a whole trip, a
 * bag with things in it, a person. It rises from the bottom on a phone and
 * sits in the middle on a computer. The button says exactly what will
 * happen, and the safe answer is the one under the thumb.
 *
 * Everything else in the app is done at once and offers Undo in a toast.
 * If the thing can be put back, do not ask: use `toast()` with Undo.
 *
 * A failure is said inside the dialog, which stays open to try again. The
 * app's floating notice would land on top of the two buttons.
 */
export function ConfirmDialog({
  trigger,
  title,
  children,
  confirmLabel,
  pendingLabel = "Working…",
  keepLabel = "Keep it",
  onConfirm,
}: {
  /** The button that starts it, usually red text: "Delete bag". */
  trigger: ReactNode;
  /** The question, naming the thing: "Delete Carry-on?" */
  title: string;
  /** What goes with it: "The 12 things in it go back to No bag yet." */
  children: ReactNode;
  /** The result as a verb and a thing: "Delete Carry-on". */
  confirmLabel: string;
  /** Shown on the button while it works. */
  pendingLabel?: string;
  keepLabel?: string;
  onConfirm: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (next: boolean) => {
    setFailed(false);
    setOpen(next);
  };

  const confirm = () =>
    startTransition(async () => {
      setFailed(false);
      try {
        await onConfirm();
        announceSaved();
        setOpen(false);
      } catch (error) {
        // Moving to another page is how some deletes finish; let those go.
        unstable_rethrow(error);
        console.error(error);
        setFailed(true);
        void checkConnection();
      }
    });

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="top-auto bottom-0 max-w-none translate-y-0 gap-5 rounded-t-3xl rounded-b-none px-5 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] data-[state=closed]:zoom-out-100 data-[state=closed]:slide-out-to-bottom-8 data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-bottom-8 sm:top-[50%] sm:bottom-auto sm:max-w-md sm:translate-y-[-50%] sm:rounded-3xl sm:p-6">
        <AlertDialogHeader className="gap-1.5 text-left">
          <AlertDialogTitle className="font-display text-2xl">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-[15px]">
            {children}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="-mt-2 text-[15px] font-semibold text-hot">
            {SAVE_FAILED_MESSAGE}
          </p>
        )}
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row-reverse sm:justify-start">
          <AlertDialogCancel className="btn btn-quiet" disabled={pending}>
            {keepLabel}
          </AlertDialogCancel>
          <button
            type="button"
            className="btn btn-danger"
            disabled={pending}
            onClick={confirm}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
