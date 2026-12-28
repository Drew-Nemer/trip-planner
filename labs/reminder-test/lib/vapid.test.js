import { afterEach, describe, expect, it, vi } from "vitest";
import { makePrivateKey, settingsLink } from "../public/keys/make-key.js";
import { publicKeyFor, vapidKeys } from "./vapid.js";

afterEach(() => vi.unstubAllEnvs());

describe("the key made on the page", () => {
  it("is 32 bytes in web-safe base64, and new each time", async () => {
    const [one, two] = [await makePrivateKey(), await makePrivateKey()];
    expect(one).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(one).not.toBe(two);
  });

  it("gives a public half that checks what the private half signs", async () => {
    const d = await makePrivateKey();
    const point = Buffer.from(publicKeyFor(d), "base64url");
    expect(point.length).toBe(65);
    const jwk = {
      kty: "EC",
      crv: "P-256",
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    };
    const algorithm = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
    const load = (key, use) =>
      crypto.subtle.importKey("jwk", key, algorithm, false, [use]);
    const text = new TextEncoder().encode("a reminder");
    const signed = await crypto.subtle.sign(
      algorithm,
      await load({ ...jwk, d }, "sign"),
      text,
    );
    expect(
      await crypto.subtle.verify(
        algorithm,
        await load(jwk, "verify"),
        signed,
        text,
      ),
    ).toBe(true);
  });
});

describe("vapidKeys", () => {
  it("is null until the private key is set", () => {
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect(vapidKeys()).toBeNull();
  });

  it("needs only the private key, and forgives a pasted line end", async () => {
    const privateKey = await makePrivateKey();
    vi.stubEnv("VAPID_PRIVATE_KEY", `${privateKey}\n`);
    expect(vapidKeys()).toEqual({
      privateKey,
      publicKey: publicKeyFor(privateKey),
    });
  });
});

describe("settingsLink", () => {
  it("opens the form with the name filled in and no key in the address", () => {
    expect(settingsLink("some-team/some-app")).toBe(
      "https://vercel.com/some-team/some-app/settings/environment-variables?create=1&key=VAPID_PRIVATE_KEY&envs=production&type=secret",
    );
  });

  it.each([
    "",
    "some-team",
    "a/b/c",
    "../x",
    'a/b"onclick="',
    "a/b?x=1",
  ])("refuses %j", (place) => expect(settingsLink(place)).toBeNull());
});
