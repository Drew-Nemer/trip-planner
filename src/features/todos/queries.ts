import "server-only";
import type { Todo } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

/** The ones due soonest at the top, done or not. */
export async function listTodos(
  spaceKey: string,
  tripId: string,
): Promise<Todo[]> {
  return unwrap(
    await db(spaceKey)
      .from("todos")
      .select("*")
      .eq("trip_id", tripId)
      .order("due_date", { nullsFirst: false })
      .order("created_at"),
  );
}
