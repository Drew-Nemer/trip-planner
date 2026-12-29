import { describe, expect, it } from "vitest";
import { isPushService } from "./push-service";

describe("isPushService", () => {
  it.each([
    "https://web.push.apple.com/QGbq",
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://wns2-by3p.notify.windows.com/w/?token=abc",
  ])("sends to %s", (endpoint) => expect(isPushService(endpoint)).toBe(true));

  it.each([
    "http://web.push.apple.com/QGbq",
    "https://web.push.apple.com.example.com/",
    "https://evilpush.apple.com.example/",
    "https://notpush.apple.com/",
    "https://web.push.apple.com:8443/",
    "https://user@web.push.apple.com/",
    "https://127.0.0.1/",
    "not an address",
  ])("refuses %s", (endpoint) => expect(isPushService(endpoint)).toBe(false));
});
