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

/** `where` is the trip the ticks are for, when it is not the way there. */
export function countLabel(packed: number, total: number, where = ""): string {
  const end = `packed${where && ` ${where}`}`;
  if (total <= 0) return "Nothing to pack yet";
  if (packed >= total) return `All ${total} ${end}`;
  return `${packed} of ${total} ${end}`;
}

export function bagLabel(
  packed: number,
  total: number,
  name = "Your bag",
): string {
  if (total <= 0) return `${name}, nothing in it yet`;
  if (packed >= total) return `${name}, all ${total} packed`;
  return `${name}, ${packed} of ${total} packed`;
}

export function thingLabel(name: string, forLook?: string): string {
  return joined([name, "still to pack", forLook && `for ${forLook}`]);
}

/** A hanger shows a word or two; this is the whole of it. */
export function hangerLabel(name: string, letter?: string): string {
  return joined([name, letter && `choice ${letter}`]);
}

export function choiceLabel(
  letter: string,
  name: string,
  toPack?: number,
): string {
  if (toPack === undefined) return joined([letter, name]);
  return joined([letter, lookLabel(name, toPack)]);
}

export function lookLabel(name: string, toPack: number): string {
  return joined([name, toPack > 0 ? `${toPack} to pack` : "all packed"]);
}
