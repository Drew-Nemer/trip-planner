/** What is open, in words: outfits, beds or some of both. */
export function openWords(open: string[]): string {
  const looks = open.filter((name) => name.startsWith("look ")).length;
  if (looks === 0)
    return open.length === 1 ? "night to book" : "nights to book";
  if (looks < open.length) return "to choose";
  return looks === 1 ? "outfit to choose" : "outfits to choose";
}
