"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getTrip } from "@/features/trips/queries";
import type { Todo } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";

/** Adds one thing to do, and returns its id so it can be taken back. */
export async function addTodo(
  spaceKey: string,
  tripId: string,
  input: string,
  due: string | null = null,
): Promise<string | null> {
  const title = input.trim().slice(0, 160);
  if (!title) return null;
  const trip = await getTrip(spaceKey, tripId);
  const { id: added } = unwrapRow(
    await db(spaceKey)
      .from("todos")
      .insert({
        title,
        due_date: day.nullable().parse(due),
        trip_id: trip.id,
        space_id: trip.space_id,
      })
      .select("id")
      .single(),
  );
  refresh();
  return added;
}

const todo = z.object({
  title: text(160),
  person_id: blankable(id),
  due_date: blankable(day),
  notes: blankable(text(2000)),
});

export async function updateTodo(
  spaceKey: string,
  todoId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(todo, formData);
  if ("failure" in parsed) return parsed.failure;
  if (!parsed.changes) return ok;
  const kept = unwrap(
    await db(spaceKey)
      .from("todos")
      .update(parsed.changes)
      .eq("id", id.parse(todoId))
      .select("id"),
  );
  if (kept.length === 0) return deletedMeanwhile("to-do");
  refresh();
  return ok;
}

export async function setTodoDone(
  spaceKey: string,
  todoId: string,
  done: boolean,
) {
  unwrap(
    await db(spaceKey)
      .from("todos")
      .update({ done, done_at: done ? new Date().toISOString() : null })
      .eq("id", id.parse(todoId)),
  );
  refresh();
}

/** Hands back what it deleted, so `restoreTodo` can undo it. */
export async function deleteTodo(
  spaceKey: string,
  todoId: string,
): Promise<Todo | null> {
  const [deleted] = unwrap(
    await db(spaceKey)
      .from("todos")
      .delete()
      .eq("id", id.parse(todoId))
      .select(),
  );
  refresh();
  return deleted ?? null;
}

const deletedTodo = z.object({
  id,
  trip_id: id,
  title: text(160),
  person_id: id.nullable(),
  due_date: day.nullable(),
  notes: text(2000).nullable(),
  done: z.boolean(),
  done_at: z.string().nullable(),
  created_at: z.string(),
});

/** Undo: the to-do comes back as it was, in the same place in the list. */
export async function restoreTodo(spaceKey: string, deleted: Todo | null) {
  if (!deleted) return;
  const { trip_id, ...row } = deletedTodo.parse(deleted);
  const trip = await getTrip(spaceKey, trip_id);
  unwrap(
    await db(spaceKey)
      .from("todos")
      .upsert({ ...row, trip_id: trip.id, space_id: trip.space_id }),
  );
  refresh();
}
