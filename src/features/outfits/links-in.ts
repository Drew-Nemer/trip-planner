export type FoundLink = { href: string; label: string };

/**
 * What counts as a link among other words: one that begins like one, an
 * address with something after the site's name, or a site by itself.
 */
const LINK =
  /^(https?:\/\/|www\.|([a-z0-9-]+\.)+[a-z]{2,}\/|([a-z0-9-]+\.)+(com|net|org|co|tv)$)/i;

/**
 * The web links in a note, such as an idea for a look pasted from TikTok,
 * each labelled by its site: "tiktok.com".
 */
export function linksIn(text: string | null): FoundLink[] {
  if (!text) return [];
  return text.split(/\s+/).flatMap((word) => {
    const link = word.replace(/[.,;:!?)]+$/, "");
    if (!LINK.test(link)) return [];
    try {
      const url = new URL(
        /^https?:\/\//i.test(link) ? link : `https://${link}`,
      );
      return [{ href: url.href, label: url.hostname.replace(/^www\./, "") }];
    } catch {
      return [];
    }
  });
}
