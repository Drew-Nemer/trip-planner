"use client";

import { useState } from "react";
import { addTodo, deleteTodo } from "@/features/todos/actions";
import { readTodo } from "@/features/todos/read-todo";
import { formatShortDay } from "@/lib/dates";
import { DueChip } from "./other-chips";
import type { Way } from "./way";

/** One thing to do. "Call the hotel Friday" says by when by itself. */
export function useTodoWay({
  spaceKey,
  tripId,
  text,
  days,
  today,
}: {
  spaceKey: string;
  tripId: string;
  text: string;
  days: string[];
  today: string;
}): Way {
  // Undefined until it is picked by hand, which wins over the words.
  const [picked, setPicked] = useState<string | null>();
  const read = readTodo(text, today);
  const due = picked === undefined ? read.due : picked;
  // Words that turn out not to be the day stay in the name.
  const title = due === read.due ? read.title : text.trim();
  return {
    label: "A to-do",
    example: "Call the hotel Friday",
    button: "Add",
    chips: <DueChip due={due} today={today} days={days} onPick={setPicked} />,
    save: async () => {
      const added = await addTodo(spaceKey, tripId, title, due);
      const said = title[0].toUpperCase() + title.slice(1);
      return {
        words: `${said}${due ? `, by ${formatShortDay(due)}` : ""}, is on your to-dos`,
        undo: added ? () => deleteTodo(spaceKey, added) : undefined,
      };
    },
    clear: () => {
      setPicked(undefined);
      return () => setPicked(picked);
    },
  };
}
