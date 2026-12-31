/**
 * What an Undo comes back with. `stays` says in words what it left as it is,
 * because somebody had changed it since.
 */
export type PutBack = { stays: string | null };

/** Those words, of an Undo that has some. */
export function staysIn(result: unknown): string | null {
  const isTold =
    typeof result === "object" && result !== null && "stays" in result;
  return isTold && typeof result.stays === "string" ? result.stays : null;
}
