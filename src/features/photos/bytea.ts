/** Bytes the way Postgres writes them, and back. */
export const toBytea = (bytes: Uint8Array): string =>
  `\\x${Buffer.from(bytes).toString("hex")}`;
export const fromBytea = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(Buffer.from(text.slice(2), "hex"));
