import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EXAMPLE,
  LONGEST_WAIT_SECONDS,
  pushMessage,
  readPushRequest,
} from "./push-request.js";

const subscription = {
  endpoint: "https://web.push.apple.com/QGuRX0-example",
  keys: {
    p256dh:
      "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
    auth: "tBHItJI5svbpez7KI4CCXg",
  },
};
const request = { subscription, id: "test-abc123", waitSeconds: 20 };

describe("readPushRequest", () => {
  it("accepts a request from an iPhone", () => {
    expect(readPushRequest(request)).toEqual({ ok: true, value: request });
  });

  it("sends at once when no wait is given", () => {
    const { waitSeconds: _, ...atOnce } = request;
    expect(readPushRequest(atOnce).value.waitSeconds).toBe(0);
  });

  it("drops anything extra a subscription carries", () => {
    const { value } = readPushRequest({
      ...request,
      subscription: { ...subscription, expirationTime: null, extra: "x" },
    });
    expect(value.subscription).toEqual(subscription);
  });

  it.each([
    ["another site", "https://example.com/push"],
    ["a look-alike host", "https://web.push.apple.com.example.com/x"],
    ["a host that only ends the same", "https://notpush.apple.com/x"],
    ["plain http", "http://web.push.apple.com/x"],
    ["this server's own network", "http://localhost:3000/x"],
    ["not an address", "web.push.apple.com"],
  ])("refuses to send to %s", (_name, endpoint) => {
    const body = { ...request, subscription: { ...subscription, endpoint } };
    expect(readPushRequest(body).ok).toBe(false);
  });

  it("allows a named extra host for checks on a laptop", () => {
    const local = {
      ...subscription,
      endpoint: "https://localhost:4444/push/1",
    };
    const body = { ...request, subscription: local };
    expect(readPushRequest(body).ok).toBe(false);
    expect(readPushRequest(body, { alsoAllowed: ["localhost:4444"] }).ok).toBe(
      true,
    );
  });

  it.each([
    ["no body", null],
    [
      "missing keys",
      { ...request, subscription: { endpoint: subscription.endpoint } },
    ],
    [
      "keys that are not web-safe base64",
      {
        ...request,
        subscription: { ...subscription, keys: { p256dh: "a b", auth: "c" } },
      },
    ],
    ["an id with odd characters", { ...request, id: "x/../y" }],
    ["too long a wait", { ...request, waitSeconds: LONGEST_WAIT_SECONDS + 1 }],
    ["a wait backwards", { ...request, waitSeconds: -1 }],
    ["a wait that is not a number", { ...request, waitSeconds: "soon" }],
  ])("refuses %s", (_name, body) => {
    expect(readPushRequest(body).ok).toBe(false);
  });
});

describe("pushMessage", () => {
  const message = JSON.parse(
    pushMessage({ id: "test-abc123", origin: "https://example.test" }),
  );

  it("is written in the standard form a phone can show by itself", () => {
    expect(message.web_push).toBe(8030);
    expect(message.notification).toMatchObject(EXAMPLE);
  });

  it("says what to do and when in the title alone", () => {
    expect(EXAMPLE.title).toMatch(/^Leave by \d+:\d\d [AP]M for /);
  });

  it("says the same words the page tells people to look for", () => {
    const page = readFileSync(
      new URL("../public/app.js", import.meta.url),
      "utf8",
    );
    expect(page).toContain(EXAMPLE.title);
    expect(page).toContain(EXAMPLE.body);
  });

  it("opens the page with its id when tapped, so the page knows it was seen", () => {
    expect(message.notification.navigate).toBe(
      "https://example.test/test/?tapped=test-abc123",
    );
  });

  it("is also handed to the background script, which notes its arrival", () => {
    expect(message.mutable).toBe(true);
    expect(message.notification.data).toEqual({ id: "test-abc123" });
  });

  it("fits well inside the 4 KB a push may carry", () => {
    expect(JSON.stringify(message).length).toBeLessThan(1000);
  });
});
