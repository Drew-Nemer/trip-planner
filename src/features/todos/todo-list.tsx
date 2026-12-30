"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useOptimistic, useRef } from "react";
import { frost } from "@/components/kit/day/frost";
import { QuickAdd } from "@/components/quick-add";
import { useToday } from "@/components/use-today";
import type { Scene } from "@/features/pictures/scenery";
import type { Person, Todo } from "@/lib/database.types";
import { addTodo } from "./actions";
import { AllDone } from "./all-done";
import { TODO_COLUMN } from "./column";
import { readTodo } from "./read-todo";
import { StaysPutContext, useSplitTodos } from "./stays-put";
import { TodoRow, TodoWords } from "./todo-row";

const LINES = "[&>li+li]:border-t [&>li+li]:border-border";

/** One that was just typed, until it is saved. */
type Adding = { key: string; title: string; due: string | null };

/** The soonest first, and those without a day after them, as they are kept. */
const byDue = (one: { due: string | null }, other: { due: string | null }) =>
  one.due === other.due
    ? 0
    : (one.due ?? "9999") < (other.due ?? "9999")
      ? -1
      : 1;

/** What is still to do, with what is done folded away under it. */
export function TodoList({
  spaceKey,
  tripId,
  todos,
  people,
  days,
  scene,
  children,
}: {
  spaceKey: string;
  tripId: string;
  todos: Todo[];
  people: Person[];
  /** The trip's. */
  days: string[];
  scene: Scene;
  /** What the list lies on. */
  children: ReactNode;
}) {
  const today = useToday();
  const typed = useRef(0);
  const { open, done, staysPut } = useSplitTodos(todos);
  const [adding, showAdding] = useOptimistic<Adding[], Adding>(
    [],
    (now, one) => [...now, one],
  );

  const rowOf = (todo: Todo) => (
    <TodoRow
      key={todo.id}
      todo={todo}
      people={people}
      days={days}
      spaceKey={spaceKey}
    />
  );
  const openRows = [
    ...open.map((todo) => ({ due: todo.due_date, row: rowOf(todo) })),
    ...adding.map(({ key, title, due }) => ({
      due,
      row: <AddingRow key={key} title={title} due={due} />,
    })),
  ].sort(byDue);

  /** "Buy sunscreen by June 1" says by when by itself. */
  function add(line: string) {
    const { title, due } = today
      ? readTodo(line, today)
      : { title: line, due: null };
    showAdding({ key: `adding-${typed.current++}`, title, due });
    return addTodo(spaceKey, tripId, title, due);
  }

  return (
    <StaysPutContext value={staysPut}>
      <AllDone
        over={openRows.length === 0 && done.length > 0}
        count={done.length}
        scene={scene}
      >
        {children}
        <div data-todo-list className={TODO_COLUMN}>
          <div className={`${frost("open")} rounded-3xl px-2 py-1`}>
            <ul className={LINES}>
              {openRows.map(({ row }) => row)}
              <li>
                <QuickAdd
                  line
                  keptAs="a to-do"
                  onAdd={add}
                  label={
                    openRows.length === 0 ? "Type a to-do" : "Type the next one"
                  }
                />
              </li>
            </ul>
            {done.length > 0 && (
              // What is done folds away, and stands open once nothing else is left.
              <details
                className="group/done border-t border-border"
                open={openRows.length === 0}
              >
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg px-3 font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
                  {done.length} done
                  <ChevronDown
                    className="size-4 transition-transform group-open/done:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ul className={LINES}>{done.map(rowOf)}</ul>
              </details>
            )}
          </div>
        </div>
      </AllDone>
    </StaysPutContext>
  );
}

/** A dashed ring until it is saved, and only then can it be ticked. */
function AddingRow({ title, due }: Omit<Adding, "key">) {
  return (
    <li className="flex min-h-14 items-center">
      <span className="grid size-11 shrink-0 place-items-center" aria-hidden>
        <span className="size-6 rounded-full border-2 border-muted-foreground/50 border-dashed" />
      </span>
      <TodoWords title={title} due={due} />
    </li>
  );
}
