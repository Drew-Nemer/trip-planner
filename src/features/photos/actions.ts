"use server";

import { refresh } from "next/cache";
import { db, unwrap } from "@/lib/db";
import { type ActionResult, id } from "@/lib/forms";
import { type PhotoKind, photoKind } from "./kinds";
import { keepPhoto } from "./store";

/** Adds a plan's photo, or puts a new one in its place. */
export async function savePhoto(
  spaceKey: string,
  planId: string,
  form: FormData,
  kind: PhotoKind = "photo",
): Promise<ActionResult> {
  const file = form.get("photo");
  if (!(file instanceof File)) {
    return { ok: false, error: "Choose a photo first." };
  }
  const result = await keepPhoto(
    spaceKey,
    id.parse(planId),
    new Uint8Array(await file.arrayBuffer()),
    "added",
    photoKind.parse(kind),
  );
  if (result.ok) refresh();
  return result;
}

/** Takes a plan's photo off, or puts it back. It is kept for a day. */
export async function showPhoto(
  spaceKey: string,
  planId: string,
  show: boolean,
  kind: PhotoKind = "photo",
) {
  unwrap(
    await db(spaceKey)
      .from("plan_photos")
      .update({ left_at: show ? null : new Date().toISOString() })
      .eq("activity_id", id.parse(planId))
      .eq("kind", photoKind.parse(kind)),
  );
  refresh();
}
