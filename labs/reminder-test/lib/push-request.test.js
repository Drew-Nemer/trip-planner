import { describe, expect, it } from "vitest";
import {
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
const now = Date.parse("2026-12-28T21:40:00Z");
const request = {
  subscription,
  round: "locked",
  id: "locked-abc123",
  due: now + 180_000,
  timeZone: "America/New_York",
};
const read = (body, options) => readPushRequest(body, { now, ...options });

describe("readPushRequest", () => {
  it("accepts a request from an iPhone", () => {
    expect(read(request)).toEqual({
      ok: true,
      value: { ...request, due: new Date(request.due), waitMs: 180_000 },
    });
  });

  it("sends at once when no time is given", () => {
    const { due: _, ...atOnce } = request;
    expect(read(atOnce).value.waitMs).toBe(0);
  });

  it("drops anything extra a subscription carries", () => {
    const { value } = read({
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
    expect(read(body).ok).toBe(false);
  });

  it("allows a named extra host for checks on a laptop", () => {
    const local = {
      ...subscription,
      endpoint: "https://localhost:4444/push/1",
    };
    const body = { ...request, subscription: local };
    expect(read(body).ok).toBe(false);
    expect(read(body, { alsoAllowed: ["localhost:4444"] }).ok).toBe(true);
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
    ["an unknown round", { ...request, round: "toString" }],
    ["an id with odd characters", { ...request, id: "x/../y" }],
    [
      "a time too far ahead",
      { ...request, due: now + LONGEST_WAIT_SECONDS * 1000 + 1 },
    ],
    ["a time already past", { ...request, due: now - 1 }],
    ["a time that is not a number", { ...request, due: "soon" }],
  ])("refuses %s", (_name, body) => {
    expect(read(body).ok).toBe(false);
  });
});

describe("pushMessage", () => {
  const due = new Date("2026-12-28T21:43:00Z");
  const message = JSON.parse(
    pushMessage({
      id: "locked-abc123",
      round: "locked",
      due,
      timeZone: "America/New_York",
      origin: "https://example.test",
    }),
  );

  it("is written in the standard form a phone can show by itself", () => {
    expect(message.web_push).toBe(8030);
    expect(message.notification.title).toBe("App notification: phone locked");
    expect(message.notification.navigate).toBe("https://example.test/test/");
  });

  it("says when it was due, so a late one is obvious", () => {
    expect(message.notification.body).toContain("Due at 4:43 PM.");
  });

  it("is also handed to the background script, which logs its arrival", () => {
    expect(message.mutable).toBe(true);
    expect(message.notification.data).toEqual({
      id: "locked-abc123",
      due: due.getTime(),
    });
  });

  it("fits well inside the 4 KB a push may carry", () => {
    expect(JSON.stringify(message).length).toBeLessThan(1000);
  });
});
