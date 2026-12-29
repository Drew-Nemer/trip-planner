import { describe, expect, it } from "vitest";
import { fromText, pictureIn } from "./copied";

describe("fromText", () => {
  it("finds the link, also in a sentence or without its beginning", async () => {
    expect(await fromText(" https://a.com/b.jpg?w=1\n")).toEqual({
      link: "https://a.com/b.jpg?w=1",
    });
    expect(await fromText("The lodge! https://a.com/b.jpg via Maps")).toEqual({
      link: "https://a.com/b.jpg",
    });
    expect(await fromText("cdn.a.com/photos/b.jpg")).toEqual({
      link: "https://cdn.a.com/photos/b.jpg",
    });
  });

  it("takes a picture that was copied as text", async () => {
    const copied = await fromText("data:image/png;base64,iVBORw0KGgo=");
    expect(copied && "picture" in copied && copied.picture.size).toBe(8);
  });

  it("finds nothing in plain words", async () => {
    expect(await fromText("")).toBeNull();
    expect(await fromText("Dinner at 7.30")).toBeNull();
    expect(await fromText("data:text/html,<b>hi</b>")).toBeNull();
  });
});

describe("pictureIn", () => {
  it("picks the picture among what was pasted", () => {
    const note = new File(["a"], "a.txt", { type: "text/plain" });
    const photo = new File(["b"], "b.png", { type: "image/png" });
    expect(pictureIn([note, photo])).toBe(photo);
    expect(pictureIn([note])).toBeUndefined();
  });
});
