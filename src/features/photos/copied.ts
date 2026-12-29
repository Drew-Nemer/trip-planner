/** What was copied: a picture, a link, or neither. */
export type Copied = { picture: Blob } | { link: string } | null;

/**
 * What to do with copied words. A link may come with a sentence around it,
 * the way a phone shares it. Some sites hand over the whole picture as text.
 */
export async function fromText(text: string): Promise<Copied> {
  const words = text.trim();
  if (/^data:image\/(jpeg|png|webp|gif|avif);base64,/.test(words)) {
    return { picture: await (await fetch(words)).blob() };
  }
  const link = /https?:\/\/[^\s<>"]+/i.exec(words)?.[0];
  if (link) return { link };
  // "site.com/photo.jpg", copied without its beginning.
  return /^[\w-]+(\.[\w-]+)+\/\S+$/.test(words)
    ? { link: `https://${words}` }
    : null;
}

/** The first picture among pasted or dropped files. */
export const pictureIn = (files: Iterable<File>): File | undefined =>
  [...files].find(({ type }) => type.startsWith("image/"));

/**
 * What is on the clipboard, a picture before a link. The browser asks her
 * first; it throws when she says no, or when it doesn't offer this at all.
 */
export async function readCopied(): Promise<Copied> {
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const kind = item.types.find((type) => type.startsWith("image/"));
    if (kind) return { picture: await item.getType(kind) };
  }
  for (const item of items) {
    const kind = item.types.find((type) =>
      ["text/uri-list", "text/plain"].includes(type),
    );
    if (kind) return fromText(await (await item.getType(kind)).text());
  }
  return null;
}
