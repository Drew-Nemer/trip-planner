"use client";

import { useState } from "react";
import { Face } from "@/features/spaces/face";
import type { Person, Todo } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { setTodoDone } from "./actions";
import { TodoPanel } from "./todo-panel";
import { TodoTick } from "./todo-tick";

export function TodoRow({
  todo,
  people,
  days,
  spaceKey,
}: {
  todo: Todo;
  people: Person[];
  /** The trip's. */
  days: string[];
  spaceKey: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const owner = people.find((person) => person.id === todo.person_id);

  return (
    <li className="flex items-center" data-todo={todo.id}>
      <TodoTick
        id={todo.id}
        title={todo.title}
        isDone={todo.done}
        setDone={setTodoDone.bind(null, spaceKey, todo.id)}
      />
      <button
        type="button"
        className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pr-2 text-left"
        onClick={() => setOpen(true)}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={`as-typed ${todo.done ? "text-muted-foreground line-through" : "font-semibold"}`}
          >
            {todo.title}
          </span>
          {todo.due_date && (
            <span className="text-xs text-muted-foreground">
              By {formatShortDay(todo.due_date)}
            </span>
          )}
        </span>
        {owner && (
          <>
            <span className="sr-only">for {owner.name}</span>
            <Face person={owner} className="size-8" />
          </>
        )}
      </button>
      <TodoPanel
        spaceKey={spaceKey}
        todo={todo}
        people={people}
        days={days}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </li>
  );
}
