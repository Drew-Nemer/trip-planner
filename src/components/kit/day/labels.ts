// What each piece of the day screen is called out loud. The pieces are mostly
// pictures, so these sentences are all a screen reader gets.

const joined = (parts: (string | false | undefined)[]) =>
  parts.filter(Boolean).join(", ");

export function stopLabel({
  name,
  time,
  maybe,
  done,
  toPack = 0,
}: {
  name: string;
  time?: string;
  maybe?: boolean;
  done?: boolean;
  toPack?: number;
}): string {
  return joined([
    name,
    time,
    maybe && "not decided yet",
    done ? "done" : toPack > 0 && `${toPack} still to pack`,
  ]);
}

export function pieceLabel(name: string, packed?: boolean): string {
  return joined([
    name,
    packed === true && "packed",
    packed === false && "still to pack",
  ]);
}

export function bagLabel(packed: number, total: number): string {
  if (total <= 0) return "Your bag, nothing in it yet";
  if (packed >= total) return `Your bag, all ${total} packed`;
  return `Your bag, ${packed} of ${total} packed`;
}
