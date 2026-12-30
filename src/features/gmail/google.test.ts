import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { beginCheck, consentAddress, readCheck } = await import("./google");

describe("a check of Gmail", () => {
  const check = beginCheck(
    "key",
    "trip",
    "https://app.example/auth/gmail/callback",
  );

  it("asks Google for read-only mail, for this one check", () => {
    const asked = new URL(consentAddress("client-id", check)).searchParams;
    expect(asked.get("scope")).toBe(
      "https://www.googleapis.com/auth/gmail.readonly",
    );
    expect(asked.get("access_type")).toBe("online");
    expect(asked.get("response_type")).toBe("code");
    expect(asked.get("redirect_uri")).toBe(check.returnTo);
  });

  it("sends Google a proof of the secret it keeps, never the secret", () => {
    const address = consentAddress("client-id", check);
    const asked = new URL(address).searchParams;
    expect(address).not.toContain(check.verifier);
    expect(asked.get("code_challenge")).toBe(
      createHash("sha256").update(check.verifier).digest("base64url"),
    );
    expect(asked.get("state")).toBe(check.state);
  });

  it("never sends the trip's private address to Google", () => {
    const address = consentAddress("client-id", check);
    expect(address).not.toContain("key");
    expect(address).not.toContain("trip");
  });

  it("is different every time", () => {
    const again = beginCheck("key", "trip", check.returnTo);
    expect(again.state).not.toBe(check.state);
    expect(again.verifier).not.toBe(check.verifier);
  });

  it("comes back whole from its cookie", () => {
    expect(readCheck(JSON.stringify(check))).toEqual(check);
    const fromBookings = beginCheck("key", "trip", check.returnTo, {
      page: "bookings",
    });
    expect(readCheck(JSON.stringify(fromBookings))?.page).toBe("bookings");
  });

  it("is refused when its cookie is missing, broken or partial", () => {
    expect(readCheck(undefined)).toBeNull();
    expect(readCheck("not json")).toBeNull();
    expect(readCheck(JSON.stringify({ ...check, state: "" }))).toBeNull();
    expect(readCheck(JSON.stringify({ state: "only" }))).toBeNull();
  });
});
