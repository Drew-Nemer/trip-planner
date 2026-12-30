import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TitleStrip, type Turn } from "./title-strip";

const menu = {
  spaceKey: "key",
  tripId: "trip",
  trips: [],
  hasPets: false,
  ideas: 0,
};

/** The classes of the link that is read out as `label`, or null without one. */
function linkIn(turn: Turn, label: string, title = "Maya") {
  const strip = renderToStaticMarkup(
    <TitleStrip menu={menu} title={title} below="3 outfits" turn={turn} />,
  );
  const link = strip.match(/<a[^>]*>/g)?.find((tag) => tag.includes(label));
  return link?.match(/class="([^"]*)"/)?.[1].split(" ") ?? null;
}

describe("beside the title of a page about one thing", () => {
  const turn: Turn = {
    isOne: true,
    back: { label: "Back to all outfits", href: "/looks" },
    before: { label: "The outfit before", href: "/before" },
    after: { label: "The outfit after", href: "/after" },
  };

  it("has only the way back on a phone", () => {
    expect(linkIn(turn, "Back to all outfits")).toContain("md:hidden");
    expect(linkIn(turn, "The outfit before")).toContain("max-md:hidden");
    expect(linkIn(turn, "The outfit after")).toContain("max-md:hidden");
  });

  // The two faces are the only way to the other person's looks on a phone.
  const faces = { label: "Show Sam", href: "/sam", picture: <i /> };
  const couple: Turn = { isOne: true, before: faces };

  it("keeps a picture on a phone, such as the other person", () => {
    expect(linkIn(couple, "Show Sam")).not.toContain("max-md:hidden");
  });

  it("never squeezes that picture, however long the name", () => {
    const classes = linkIn(couple, "Show Sam", "Maya-Christina Alexandra");
    expect(classes).toContain("w-13");
    expect(classes).not.toContain("max-md:w-7");
  });
});
