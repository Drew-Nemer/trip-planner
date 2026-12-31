"use client";

import { Trash2 } from "lucide-react";
import { useOptimistic, useRef, useTransition } from "react";
import { savedOrBack } from "@/components/bring-back";
import {
  type Kept,
  PanelName,
  type SaveWords,
  useKept,
  useSavedWords,
} from "@/components/kit/panel-words";
import { SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { useToday } from "@/components/use-today";
import { DueChip } from "@/features/add-plan/other-chips";
import { Whose } from "@/features/spaces/whose";
import type { Person, Todo } from "@/lib/database.types";
import {
  changeTodo,
  deleteTodo,
  noteTodo,
  restoreTodo,
  type TodoChanges,
} from "./actions";

/**
 * One to-do: its words, who does it, by when, and a note. A tap does it, and
 * what is typed is kept on leaving the field, so there is nothing to save.
 */
export function TodoPanel({
  spaceKey,
  todo: savedTodo,
  people,
  days,
  isOpen,
  onClose,
}: {
  spaceKey: string;
  todo: Todo;
  people: Person[];
  /** The trip's. */
  days: string[];
  isOpen: boolean;
  onClose: () => void;
}) {
  const [todo, show] = useOptimistic(
    savedTodo,
    (now: Todo, to: TodoChanges) => ({ ...now, ...to }),
  );
  const [, startTransition] = useTransition();
  const typed = useKept(isOpen);
  const today = useToday();

  /** What was changed since the other phone deleted it: more than one field. */
  const missed = useRef<Partial<Todo>>({});
  const keep = (to: Partial<Todo>, save: () => Promise<unknown>) =>
    savedOrBack(
      () =>
        save().catch((failure) => {
          missed.current = { ...missed.current, ...to };
          throw failure;
        }),
      () => restoreTodo(spaceKey, { ...savedTodo, ...missed.current }),
    );

  const change = (to: TodoChanges) =>
    startTransition(async () => {
      show(to);
      await keep(to, () => changeTodo(spaceKey, todo.id, to));
    });

  const remove = () =>
    startTransition(async () => {
      let gone: Todo | null = null;
      const isGone = await saved(async () => {
        gone = await deleteTodo(spaceKey, todo.id);
      });
      if (!isGone) return;
      onClose();
      toast("To-do deleted", {
        action: {
          label: "Undo",
          onClick: () => saved(() => restoreTodo(spaceKey, gone)),
        },
      });
    });

  /** With what the other person wrote in it meanwhile. */
  const keepNote: SaveWords = async (note, was) => {
    let now = note.trim();
    const isKept = await keep({ notes: now || null }, async () => {
      now = await noteTodo(spaceKey, todo.id, note, was);
    });
    if (!isKept) return false;
    if (now !== note.trim()) toast("Both of your notes are kept");
    return { now };
  };

  return (
    <SmallPanel
      label={`Change ${todo.title}`}
      isOpen={isOpen}
      mayClose={typed.keep}
      onClose={onClose}
      acts={[{ label: "Delete", icon: Trash2, onChoose: remove }]}
      title={
        <PanelName
          key={todo.title}
          label="What to do"
          name={todo.title}
          ownName={todo.title}
          max={160}
          kept={typed}
          onSave={async (title) =>
            // There is always something to do: nothing typed leaves it as it was.
            !title.trim() ||
            keep({ title }, () => changeTodo(spaceKey, todo.id, { title }))
          }
        />
      }
    >
      {people.length > 1 && (
        <Whose
          people={people}
          value={todo.person_id}
          label="Who does it"
          nobody="Anyone"
          onPick={(person_id) => change({ person_id })}
        />
      )}
      {today && (
        <div className="mt-2.5">
          <DueChip
            due={todo.due_date}
            today={today}
            days={days}
            onPick={(due_date) => change({ due_date })}
          />
        </div>
      )}
      <Note note={todo.notes ?? ""} kept={typed} onSave={keepNote} />
    </SmallPanel>
  );
}

function Note({
  note,
  kept,
  onSave,
}: {
  note: string;
  kept: Kept;
  onSave: SaveWords;
}) {
  const field = useSavedWords(note, onSave, kept);
  return (
    <textarea
      aria-label="Note"
      placeholder="A number, a link, what to ask"
      rows={1}
      maxLength={2000}
      value={field.words}
      className="as-typed mt-2.5 block field-sizing-content max-h-40 min-h-11 w-full resize-none rounded-2xl bg-white px-3.5 py-2.5 text-base leading-6 font-medium outline-offset-0 placeholder:text-muted-foreground"
      onChange={(event) => field.type(event.target.value)}
      onBlur={() => void field.save()}
    />
  );
}
