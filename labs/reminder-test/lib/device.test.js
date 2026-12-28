import { describe, expect, it } from "vitest";
import { deviceKind } from "./device.js";

describe("deviceKind", () => {
  it.each([
    [
      "iPhone",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15",
    ],
    ["iPhone", "iOS/27.1 (24B83) dataaccessd/1.0"],
    [
      "Mac",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
    ],
    ["Mac", "macOS/27.0 (26A100) CalendarAgent/1200"],
    ["other", "curl/8.5.0"],
    ["other", null],
  ])("says %s for %s", (kind, userAgent) => {
    expect(deviceKind(userAgent)).toBe(kind);
  });
});
