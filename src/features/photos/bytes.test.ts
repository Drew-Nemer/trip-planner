import { describe, expect, it } from "vitest";
import { fromBytea, toBytea } from "./bytea";
import { pictureType } from "./bytes";

const bytes = (...parts: (string | number)[]) =>
  Uint8Array.from(
    parts.flatMap((part) =>
      typeof part === "number"
        ? part
        : [...part].map((letter) => letter.charCodeAt(0)),
    ),
  );

describe("pictureType", () => {
  it("knows the three kinds that are kept by how they begin", () => {
    expect(pictureType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(pictureType(bytes(0x89, "PNG\r\n", 0x1a, "\n"))).toBe("image/png");
    expect(pictureType(bytes("RIFF", 1, 2, 3, 4, "WEBPVP8 "))).toBe(
      "image/webp",
    );
  });

  it("refuses everything else, whatever it is called", () => {
    expect(pictureType(bytes("<svg onload='alert(1)'>"))).toBeNull();
    expect(pictureType(bytes("<!doctype html>"))).toBeNull();
    expect(pictureType(bytes("GIF89a"))).toBeNull();
    expect(pictureType(bytes("RIFF", 1, 2, 3, 4, "WAVE"))).toBeNull();
    expect(pictureType(bytes())).toBeNull();
  });
});

describe("toBytea", () => {
  it("comes back the same", () => {
    const some = bytes(0, 1, 127, 128, 255);
    expect(toBytea(some)).toBe("\\x00017f80ff");
    expect(fromBytea(toBytea(some))).toEqual(some);
  });
});
