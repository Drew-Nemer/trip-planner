/** A stretch of a note. With `href`, a web address or a phone number. */
export type NotePiece = { at: number; text: string; href: string | null };

/** "https://example.com/hire", also without the first part: "www.example.com". */
const WEB = String.raw`(?:https?:\/\/|www\.)[^\s<>"“”]+`;
/** "(802) 555-0100", "802-555-0100", "1-800-555-0100", "+1 802 555 0100". */
const PHONE = String.raw`(?<![\d-])(?:\+?1[-. ]?)?(?:\(\d{3}\) ?|\d{3}[-. ])\d{3}[-. ]\d{4}(?![\d-])`;
const LINK = new RegExp(`${WEB}|${PHONE}`, "gi");
/** What closes the sentence around an address isn't part of it. */
const AFTER = /[.,;:!?'’)\]]+$/;

/** Takes a note apart at what can be opened or called. */
export function notePieces(note: string): NotePiece[] {
  const pieces: NotePiece[] = [];
  let done = 0;
  const add = (until: number, href: string | null) => {
    if (until > done) {
      pieces.push({ at: done, text: note.slice(done, until), href });
    }
    done = until;
  };
  for (const { 0: found, index } of note.matchAll(LINK)) {
    const isWeb = /^(?:http|www)/i.test(found);
    const text = isWeb ? found.replace(AFTER, "") : found;
    add(index, null);
    add(
      index + text.length,
      isWeb
        ? text.replace(/^www\./i, "https://www.")
        : `tel:${text.replace(/[^\d+]/g, "")}`,
    );
  }
  add(note.length, null);
  return pieces;
}
