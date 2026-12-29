"use client";

import { CheckToggle } from "@/components/check-toggle";
import { toastUndo } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { useStaysPut } from "./stays-put";

/**
 * Ticks a to-do off. A finished one folds away under the others, so a tick
 * by mistake can be taken back where it happened.
 */
export function TodoTick({
  id,
  title,
  isDone,
  setDone,
}: {
  id: string;
  title: string;
  isDone: boolean;
  setDone: (done: boolean) => Promise<unknown>;
}) {
  const staysPut = useStaysPut();
  return (
    <CheckToggle
      checked={isDone}
      label={`${title} done`}
      onChange={async (done) => {
        await staysPut(id, () => setDone(done));
        if (done) {
          toastUndo({
            kind: "todo-done",
            words: (count) =>
              count === 1 ? `${title}: done` : `${count} done`,
            undo: () => saved(() => setDone(false)),
          });
        }
      }}
    />
  );
}
