"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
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
import { TodoRow } from "./todo-row";

const LINES = "[&>li+li]:border-t [&>li+li]:border-border";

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
  const { open, done, staysPut } = useSplitTodos(todos);

  const rows = (list: Todo[]) =>
    list.map((todo) => (
      <TodoRow
        key={todo.id}
        todo={todo}
        people={people}
        days={days}
        spaceKey={spaceKey}
      />
    ));

  /** "Buy sunscreen by June 1" says by when by itself. */
  function add(line: string) {
    const { title, due } = today
      ? readTodo(line, today)
      : { title: line, due: null };
    return addTodo(spaceKey, tripId, title, due);
  }

  return (
    <StaysPutContext value={staysPut}>
      <AllDone
        over={open.length === 0 && done.length > 0}
        count={done.length}
        scene={scene}
      >
        {children}
        <div className={TODO_COLUMN}>
          <div className={`${frost("open")} rounded-3xl px-2 py-1`}>
            <ul className={LINES}>
              {rows(open)}
              <li>
                <QuickAdd
                  line
                  onAdd={add}
                  label={
                    open.length === 0 ? "Type a to-do" : "Type the next one"
                  }
                />
              </li>
            </ul>
            {done.length > 0 && (
              // What is done folds away, and stands open once nothing else is left.
              <details
                className="group/done border-t border-border"
                open={open.length === 0}
              >
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg px-3 font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
                  {done.length} done
                  <ChevronDown
                    className="size-4 transition-transform group-open/done:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ul className={LINES}>{rows(done)}</ul>
              </details>
            )}
          </div>
        </div>
      </AllDone>
    </StaysPutContext>
  );
}
