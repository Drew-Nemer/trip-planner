/** The few things the email readers need to know about HTML. */

const NAMED: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  bull: "•",
  rarr: "→",
  reg: "®",
  trade: "™",
  copy: "©",
  // Marks that take no room, which senders pad their previews with.
  zwnj: "",
  zwj: "",
  shy: "",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  agrave: "à",
  ccedil: "ç",
  ntilde: "ñ",
  ouml: "ö",
  uuml: "ü",
};

/** Text as a browser would show it: `&amp;` as `&`, `&#38;` as `&`. */
export function decoded(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    const lower = String(name).toLowerCase();
    if (lower.startsWith("#")) {
      const code = lower.startsWith("#x")
        ? Number.parseInt(lower.slice(2), 16)
        : Number.parseInt(lower.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    const shown = NAMED[lower];
    if (shown === undefined) return whole;
    // "&Eacute;" is a capital É.
    return /^[A-Z][a-z]/.test(name) ? shown.toUpperCase() : shown;
  });
}

/** What an HTML tag says for one of its attributes, or nothing. */
export const attribute = (tag: string, name: string) => {
  const found = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    "i",
  ).exec(tag);
  return found ? decoded(found[1] ?? found[2] ?? found[3] ?? "").trim() : "";
};

/** A full https address, no longer than what is asked for, or null. */
export function safeAddress(address: string, longest: number): string | null {
  if (address.length > longest || /\s/.test(address)) return null;
  try {
    const parsed = new URL(address);
    return parsed.protocol === "https:" && parsed.hostname ? address : null;
  } catch {
    return null;
  }
}
