import "server-only";
import { type db, unwrap, unwrapRow } from "@/lib/db";
import { bothNotes } from "./both-notes";
import { noteOf } from "./note-of";

/**
 * Saves the note about a look. When someone else changed it since it was
 * read, both changes stay. Returns the note as it is now.
 */
export async function saveNote(
  client: ReturnType<typeof db>,
  outfitId: string,
  mine: string,
  /** The note as it was when the typing began. */
  was: string,
): Promise<string> {
  for (let tries = 0; tries < 3; tries++) {
    const now = unwrapRow(
      await client
        .from("outfits")
        .select("notes, inspo")
        .eq("id", outfitId)
        .single(),
    );
    const note = bothNotes(was.trim(), mine.trim(), noteOf(now).trim());
    const change = client
      .from("outfits")
      .update({ notes: note || null, inspo: null })
      .eq("id", outfitId);
    // Only if it is still the note just read.
    const kept = unwrap(
      await (now.notes === null
        ? change.is("notes", null)
        : change.eq("notes", now.notes)
      ).select("id"),
    );
    if (kept.length > 0) return note;
  }
  throw new Error("The note kept changing while it was being saved");
}
