import "server-only";
import type { Todo } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

/** Open tasks first, the ones due soonest at the top. */
export async function listTodos(
  spaceKey: string,
  tripId: string,
): Promise<Todo[]> {
  return unwrap(
    await db(spaceKey)
      .from("todos")
      .select("*")
      .eq("trip_id", tripId)
      .order("done")
      .order("due_date", { nullsFirst: false })
      .order("created_at"),
  );
}
