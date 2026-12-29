"use client";

import { useState } from "react";
import { addTodo, deleteTodo } from "@/features/todos/actions";
import { addDays, eachDay, formatShortDay } from "@/lib/dates";
import { readDay } from "./day-in-line";
import { DueChip } from "./other-chips";
import type { Way } from "./way";

/** How far ahead "Friday" or "Jan 20" is looked for in the words. */
const AHEAD = 90;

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
  const read = readDay(text, {
    days: eachDay(today, addDays(today, AHEAD)),
    near: today,
    today,
  });
  const due = picked === undefined ? read.day : picked;
  // Words that turn out not to be the day stay in the name.
  const title = (due === read.day && read.rest.trim()) || text.trim();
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
