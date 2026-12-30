"use client";

import { useState } from "react";
import { Face } from "@/features/spaces/face";
import type { Person, Todo } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { setTodoDone } from "./actions";
import { TodoPanel } from "./todo-panel";
import { TodoTick } from "./todo-tick";

/** What a row says: the to-do, and under it by when. */
export function TodoWords({
  title,
  due,
  isDone = false,
}: {
  title: string;
  due: string | null;
  isDone?: boolean;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span
        className={`as-typed ${isDone ? "text-muted-foreground line-through" : "font-semibold"}`}
      >
        {title}
      </span>
      {due && (
        <span className="text-xs text-muted-foreground">
          By {formatShortDay(due)}
        </span>
      )}
    </span>
  );
}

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
        <TodoWords title={todo.title} due={todo.due_date} isDone={todo.done} />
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
