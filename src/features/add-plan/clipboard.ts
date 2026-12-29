/**
 * What was copied: words, or a picture such as a screenshot. Words come first,
 * because many apps put a picture of them along. The browser asks her first,
 * once, and it throws when she says no.
 */
export async function fromClipboard(): Promise<string | Blob | null> {
  // An older browser hands over words only.
  if (!navigator.clipboard.read) return navigator.clipboard.readText();
  const items = await navigator.clipboard.read();
  const find = async (isKind: (type: string) => boolean) => {
    for (const item of items) {
      const kind = item.types.find(isKind);
      if (kind) return item.getType(kind);
    }
    return null;
  };
  const words = await (await find((type) => type === "text/plain"))?.text();
  if (words?.trim()) return words;
  return (
    (await find((type) => type.startsWith("image/"))) ??
    (await (await find((type) => type === "text/uri-list"))?.text()) ??
    null
  );
}
