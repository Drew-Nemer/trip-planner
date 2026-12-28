export type InspoLink = { href: string; label: string };

/**
 * Reads pasted inspiration links, one per line or separated by spaces. Only
 * web links are kept, and each is labelled by its site: "tiktok.com".
 */
export function parseInspo(text: string | null): InspoLink[] {
  if (!text) return [];
  return text.split(/\s+/).flatMap((token) => {
    if (!token.includes(".")) return [];
    try {
      const url = new URL(
        /^https?:\/\//i.test(token) ? token : `https://${token}`,
      );
      if (url.protocol !== "https:" && url.protocol !== "http:") return [];
      return [{ href: url.href, label: url.hostname.replace(/^www\./, "") }];
    } catch {
      return [];
    }
  });
}
