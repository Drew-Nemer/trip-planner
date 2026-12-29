"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { type ActionResult, id } from "@/lib/forms";
import { type LinkedPicture, pictureFrom } from "./from-link";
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

/**
 * The picture a pasted link points to, sent to the phone, which makes it
 * small and then adds it like any other photo. Only for a plan of the
 * household's own, so the app fetches nothing for anyone else.
 */
export async function fetchPicture(
  spaceKey: string,
  planId: string,
  link: string,
): Promise<LinkedPicture> {
  unwrapRow(
    await db(spaceKey)
      .from("activities")
      .select("id")
      .eq("id", id.parse(planId))
      .single(),
  );
  return pictureFrom(z.string().max(4000).parse(link));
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
