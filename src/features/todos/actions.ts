"use server";

import { z } from "zod";
import { bothNotes } from "@/features/outfits/both-notes";
import { getTrip } from "@/features/trips/queries";
import type { Todo } from "@/lib/database.types";
import { db, TAKEN, unwrap, unwrapRow } from "@/lib/db";
import { day, id, text } from "@/lib/forms";
import { refresh } from "@/lib/refresh";

/** Adds one thing to do, and returns its id so it can be taken back. */
export async function addTodo(
  spaceKey: string,
  tripId: string,
  input: string,
  due: string | null = null,
  /** The id it gets, made on the phone: see `sendOnce`. */
  as?: string,
): Promise<string | null> {
  const title = input.trim().slice(0, 160);
  if (!title) return null;
  const trip = await getTrip(spaceKey, tripId);
  const made = await db(spaceKey)
    .from("todos")
    .insert({
      ...(as && { id: id.parse(as) }),
      title,
      due_date: day.nullable().parse(due),
      trip_id: trip.id,
      space_id: trip.space_id,
    })
    .select("id")
    .single();
  const isThere = as !== undefined && made.error?.code === TAKEN;
  const added = isThere ? as : unwrapRow(made).id;
  refresh();
  return added;
}

const todoChanges = z
  .object({
    title: text(160),
    person_id: id.nullable(),
    due_date: day.nullable(),
  })
  .partial();
export type TodoChanges = z.input<typeof todoChanges>;

/** Changes only what is given. */
export async function changeTodo(
  spaceKey: string,
  todoId: string,
  changes: TodoChanges,
) {
  // It throws when somebody has deleted the to-do meanwhile.
  unwrapRow(
    await db(spaceKey)
      .from("todos")
      .update(todoChanges.parse(changes))
      .eq("id", id.parse(todoId))
      .select("id")
      .single(),
  );
  refresh();
}

/** Saves the note, with what someone else wrote in it since it was opened. */
export async function noteTodo(
  spaceKey: string,
  todoId: string,
  input: string,
  before: string,
): Promise<string> {
  const [mine, was] = [input, before].map((words) =>
    z.string().max(4000).parse(words).trim(),
  );
  const row = () => db(spaceKey).from("todos");
  for (let tries = 0; tries < 3; tries++) {
    const { notes } = unwrapRow(
      await row().select("notes").eq("id", id.parse(todoId)).single(),
    );
    const both = bothNotes(was, mine, notes?.trim() ?? "");
    // Never cut short: what was typed stays in the field instead.
    if (both.length > 2000) throw new Error("Both notes together are too long");
    const change = row()
      .update({ notes: both || null })
      .eq("id", todoId);
    // Only if it is still the note just read.
    const kept = unwrap(
      await (notes === null
        ? change.is("notes", null)
        : change.eq("notes", notes)
      ).select("id"),
    );
    if (kept.length === 0) continue;
    refresh();
    return both;
  }
  throw new Error("The note kept changing while it was being saved");
}

export async function setTodoDone(
  spaceKey: string,
  todoId: string,
  done: boolean,
) {
  unwrapRow(
    await db(spaceKey)
      .from("todos")
      .update({ done, done_at: done ? new Date().toISOString() : null })
      .eq("id", id.parse(todoId))
      .select("id")
      .single(),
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
