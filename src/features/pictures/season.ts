import { plain } from "./city-kinds";

/**
 * Whether there is snow at a place at a time of year. "lies": it is known for
 * it, in deep winter. "could": in the cold half of the year, so it is drawn
 * where the plans speak of it. "never": not then, or not there, whatever the
 * plans are called.
 */
export type Snow = "lies" | "could" | "never";

const names = (list: string) => new RegExp(`\\b(?:${list})\\b`, "i");

const SNOWY = names(
  "stowe|killington|aspen|vail|breckenridge|telluride|park city|jackson hole|whistler|banff|lake placid|zermatt|chamonix|st\\.? moritz|innsbruck|lake tahoe|mammoth lakes|big sky|sun valley|steamboat springs|vermont|new hampshire|maine|adirondacks?|colorado|utah|wyoming|idaho|alaska|anchorage|montana|minneapolis|minnesota|buffalo|burlington|montreal|(?:mont.)?tremblant|quebec|ottawa|calgary|edmonton|winnipeg|lapland|rovaniemi|tromso|helsinki|oslo|tallinn|iceland|reykjavik|hokkaido|sapporo|niseko",
);

const MILD = names(
  "florida|miami|orlando|key west|tampa|los angeles|san diego|san francisco|las vegas|phoenix|austin|houston|dallas|new orleans|savannah|charleston|hawaii|honolulu|maui|(?<!new )mexico|tulum|cancun|caribbean|puerto rico|bahamas|jamaica|aruba|lisbon|porto|seville|barcelona|athens|naples|dubai|singapore|bangkok|thailand|bali|hong kong|kuala lumpur|cape town|sydney|auckland",
);

const SOUTH = names(
  "australia|melbourne|new zealand|queenstown|wanaka|argentina|bariloche|buenos aires|chile|santiago|patagonia|peru|south africa|johannesburg|brazil|sao paulo",
);

const monthOf = (day: string) => Number(day.slice(5, 7));

export function snowAt(
  places: readonly string[],
  { from, to }: { from: string; to: string },
): Snow {
  const is = (list: RegExp) => places.some((place) => list.test(plain(place)));
  if (is(MILD)) return "never";
  // July there is January here.
  const months = [from, to].map((day) =>
    is(SOUTH) ? ((monthOf(day) + 5) % 12) + 1 : monthOf(day),
  );
  if (months.some((month) => month === 12 || month <= 3) && is(SNOWY)) {
    return "lies";
  }
  return months.some((month) => month >= 11 || month <= 4) ? "could" : "never";
}
