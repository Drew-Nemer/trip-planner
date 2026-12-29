import { describe, expect, it } from "vitest";
import {
  landingIn,
  ownSpaces,
  pendingSave,
  readOwnSpaces,
  readPendingSave,
  signInFailedAt,
} from "./sign-in";

// A made-up key, the same shape as a real one.
const KEY = "AbCdEfGhIjKlMnOpQrStUvWxYz0_1-45";
const OTHER = "zYxWvUtSrQpOnMlKjIhGfEdCbA9_8-76";
const HOME = `/s/${KEY}`;

describe("where signing in lands", () => {
  it("is the household's own page when nowhere was asked for", () => {
    expect(landingIn(KEY)).toBe(HOME);
    expect(landingIn(KEY, "")).toBe(HOME);
  });

  it("is the page the person started from, section included", () => {
    expect(landingIn(KEY, `${HOME}/profile#sharing`)).toBe(
      `${HOME}/profile#sharing`,
    );
  });

  it("can be a section of the household's own page", () => {
    expect(landingIn(KEY, `${HOME}#people`)).toBe(`${HOME}#people`);
  });

  it("never leaves the household that is being saved", () => {
    expect(landingIn(KEY, `/s/${OTHER}/profile`)).toBe(HOME);
    expect(landingIn(KEY, `${HOME}extra/profile`)).toBe(HOME);
    expect(landingIn(KEY, `${HOME}/../../elsewhere`)).toBe(HOME);
    expect(landingIn(KEY, "/")).toBe(HOME);
  });

  it("never leaves the app", () => {
    expect(landingIn(KEY, `https://elsewhere.example${HOME}/profile`)).toBe(
      HOME,
    );
    expect(landingIn(KEY, `//elsewhere.example${HOME}`)).toBe(HOME);
    expect(landingIn(KEY, `${HOME}/\\elsewhere.example`)).toBe(HOME);
    expect(landingIn(KEY, `${HOME}/profile\n#sharing`)).toBe(HOME);
  });

  it("drops an address that carries its own question mark", () => {
    expect(landingIn(KEY, `${HOME}/profile?next=elsewhere`)).toBe(HOME);
  });

  it("drops anything that is not text", () => {
    expect(landingIn(KEY, 7)).toBe(HOME);
    expect(landingIn(KEY, { href: `${HOME}/profile` })).toBe(HOME);
    expect(landingIn(KEY, null)).toBe(HOME);
  });
});

describe("what is remembered while someone is away signing in", () => {
  it("comes back as the household and the place to land", () => {
    const cookie = pendingSave(KEY, `${HOME}/profile#sharing`);
    expect(readPendingSave(cookie)).toEqual({
      spaceKey: KEY,
      back: `${HOME}/profile#sharing`,
    });
  });

  it("lands on the household's page when no place was given", () => {
    expect(readPendingSave(pendingSave(KEY))).toEqual({
      spaceKey: KEY,
      back: HOME,
    });
  });

  it("still reads a cookie that holds the key alone", () => {
    // The first version stored just the key, and one may be in flight.
    expect(readPendingSave(KEY)).toEqual({ spaceKey: KEY, back: HOME });
  });

  it("reads a key alone even when it is all digits", () => {
    const digits = "12345678901234567890123456789012";
    expect(readPendingSave(digits)).toEqual({
      spaceKey: digits,
      back: `/s/${digits}`,
    });
  });

  it("does not trust a place that was changed on the way", () => {
    const changed = JSON.stringify({
      spaceKey: KEY,
      back: "https://elsewhere.example/",
    });
    expect(readPendingSave(changed)).toEqual({ spaceKey: KEY, back: HOME });
  });

  it("is nothing when the cookie is missing or makes no sense", () => {
    expect(readPendingSave(undefined)).toBeNull();
    expect(readPendingSave("")).toBeNull();
    expect(readPendingSave("{not json")).toBeNull();
    expect(readPendingSave(JSON.stringify({ spaceKey: "short" }))).toBeNull();
    expect(readPendingSave(JSON.stringify({ back: HOME }))).toBeNull();
    expect(readPendingSave(JSON.stringify([KEY]))).toBeNull();
    expect(readPendingSave("null")).toBeNull();
  });
});

describe("the address to show that signing in did not finish", () => {
  it("adds the notice to a plain address", () => {
    expect(signInFailedAt("/")).toBe("/?sign-in=failed");
    expect(signInFailedAt(HOME)).toBe(`${HOME}?sign-in=failed`);
  });

  it("keeps the section last, where a browser expects it", () => {
    expect(signInFailedAt(`${HOME}/profile#sharing`)).toBe(
      `${HOME}/profile?sign-in=failed#sharing`,
    );
  });
});

describe("this device's own households, kept while signing in", () => {
  it("come back as they were", () => {
    expect(readOwnSpaces(ownSpaces([KEY, OTHER]))).toEqual([KEY, OTHER]);
  });

  it("are left out when they are not keys", () => {
    expect(readOwnSpaces(ownSpaces([KEY, "no key", 7, null]))).toEqual([KEY]);
    expect(readOwnSpaces(ownSpaces("all of them"))).toEqual([]);
  });

  it("are never more than a cookie can hold", () => {
    expect(readOwnSpaces(ownSpaces(Array(200).fill(KEY)))).toHaveLength(5);
  });

  it("are nobody's when the cookie was changed or is gone", () => {
    expect(readOwnSpaces(undefined)).toEqual([]);
    expect(readOwnSpaces("{")).toEqual([]);
    expect(readOwnSpaces('{"key":1}')).toEqual([]);
  });
});
