import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { readTold } from "./by-rules";
import { deedsFor } from "./deeds";
import { headingAbove, rowsOf } from "./rows";
import { groupsFor, inTheirGroups } from "./sort-things";
import { facts } from "./test-trip";
import { workOut } from "./work-out";

vi.mock("server-only", () => ({}));

const all = facts();
const heardIn = (said: string) =>
  workOut(readTold(said, all.around), all).heard;

/** A model that answers so, without anybody being asked. */
const answering = (answer: unknown) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(answer) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    }),
  });

describe("what the app doesn't know by its name", () => {
  it("is asked about by its name alone", async () => {
    const model = answering({
      things: [{ name: "Zorbtron", group: "electronics" }],
    });
    const heard = await inTheirGroups(
      heardIn("pack my zorbtron and a flat iron"),
      model,
    );
    const [call] = model.doGenerateCalls;
    const [asked] = call.prompt.filter(({ role }) => role === "user");
    expect(JSON.stringify(asked.content)).toContain("Zorbtron");
    expect(JSON.stringify(call.prompt)).not.toMatch(/flat iron|toothpaste/i);
    expect(call.providerOptions?.gateway).toMatchObject({
      only: ["token-pass"],
      zeroDataRetention: true,
      disallowPromptTraining: true,
    });
    const { deeds } = deedsFor(
      heard.map(({ may }) => may[0]),
      "out",
    );
    expect(deeds).toMatchObject([
      { do: "pack", groups: { Zorbtron: "electronics" } },
    ]);
  });

  it("keeps her words, and takes no group that isn't there", async () => {
    const groups = await groupsFor(
      ["Zorbtron", "Glimmer stick", "Blorp"],
      answering({
        things: [
          { name: "zorbtron", group: "beauty" },
          { name: "Glimmer stick", group: "magic" },
          { name: "Blorp", group: "other" },
          { name: "Lipstick", group: "beauty" },
        ],
      }),
    );
    expect([...groups]).toEqual([["zorbtron", "beauty"]]);
  });

  it("stays under Other when nobody answers", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const heard = heardIn("pack my zorbtron");
    const broken = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new Error("no credit left for: zorbtron");
      },
    });
    expect(await inTheirGroups(heard, null)).toBe(heard);
    expect(await inTheirGroups(heard, broken)).toBe(heard);
    expect(await inTheirGroups(heard, answering("nonsense"))).toBe(heard);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("zorbtron");
  });
});

describe("the list she looks over", () => {
  it("has plans first, and things under plain headings", () => {
    const rows = rowsOf(
      heardIn(
        "Pack a flat iron, makeup remover, jeans and a hair dryer. Lunch on Sunday at 1. I'm going to buy a cuckoo clock",
      ),
    );
    const shown = rows.map((row, at) => [
      headingAbove(rows, at),
      row.may[0].do === "pack" ? row.may[0].name : row.may[0].do,
    ]);
    expect(shown).toEqual([
      [null, "plan"],
      ["Clothing", "Jeans"],
      ["Hair", "Flat iron"],
      [null, "Hair dryer"],
      ["Makeup", "Makeup remover"],
      ["To take home", "Cuckoo clock"],
    ]);
  });
});
