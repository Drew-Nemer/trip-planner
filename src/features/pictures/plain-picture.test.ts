import { globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import plainPicture from "../../../loaders/plain-picture.mjs";

it("gives a drawn picture its address and size, and no preview", () => {
  const path = "src/features/packing/room/pictures/bed.webp";
  const code = plainPicture.call({ resourcePath: path }, readFileSync(path));
  expect(code).toBe(
    'import src from "./bed.webp?file";\nexport default { src, width: 780, height: 1688 };\n',
  );
});

it("names no drawn picture in a style sheet, which needs the file itself", () => {
  const named = globSync("src/**/*.css").flatMap((path) =>
    [...readFileSync(path, "utf8").matchAll(/url\(["']?(\.[^"')]+)/g)].map(
      ([, file]) => join(dirname(path), file),
    ),
  );
  expect(named).not.toEqual([]);
  expect(
    named.filter((file) => /\/(pictures|nights)\/.*\.webp$/.test(file)),
  ).toEqual([]);
});
