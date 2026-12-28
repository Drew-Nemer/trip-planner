// Checks the sending side end to end without a phone: a stand-in push
// service on this machine receives what the server sends, reads it the way
// a browser would (RFC 8291), and checks the server's signed pass (RFC 8292).
//
//   node check.mjs        (makes its own keys and certificate; needs openssl)

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import https from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateVAPIDKeys } from "web-push";

const folder = mkdtempSync(join(tmpdir(), "reminder-check-"));
const certificate = join(folder, "cert.pem");
execFileSync(
  "openssl",
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=localhost",
    "-addext",
    "subjectAltName=DNS:localhost",
    "-keyout",
    join(folder, "key.pem"),
    "-out",
    certificate,
  ],
  { stdio: "ignore" },
);

// --- the stand-in push service ---------------------------------------------

/** What arrived, by path. */
const received = new Map();
const service = https.createServer(
  {
    key: readFileSync(join(folder, "key.pem")),
    cert: readFileSync(certificate),
  },
  (request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      received.set(request.url, {
        headers: request.headers,
        body: Buffer.concat(chunks),
      });
      // Apple answers 201 to a push it accepts and 403 to a pass it rejects.
      const refused = request.url.includes("refuse");
      response
        .writeHead(refused ? 403 : 201)
        .end(refused ? '{"reason":"BadJwtToken"}' : "");
    });
  },
);
await new Promise((resolve) => service.listen(0, resolve));
const host = `localhost:${service.address().port}`;

// --- a stand-in phone -------------------------------------------------------

const phone = crypto.createECDH("prime256v1");
phone.generateKeys();
const authSecret = crypto.randomBytes(16);
const subscriptionAt = (path) => ({
  endpoint: `https://${host}${path}`,
  keys: {
    p256dh: phone.getPublicKey("base64url"),
    auth: authSecret.toString("base64url"),
  },
});

/** Reads an encrypted push the way a browser does (RFC 8291, aes128gcm). */
function decrypt(body) {
  const salt = body.subarray(0, 16);
  const idLength = body[20];
  const serverKey = body.subarray(21, 21 + idLength);
  const sealed = body.subarray(21 + idLength);
  const shared = phone.computeSecret(serverKey);
  const info = Buffer.concat([
    Buffer.from("WebPush: info\0"),
    phone.getPublicKey(),
    serverKey,
  ]);
  const input = Buffer.from(
    crypto.hkdfSync("sha256", shared, authSecret, info, 32),
  );
  const derive = (label, length) =>
    Buffer.from(
      crypto.hkdfSync(
        "sha256",
        input,
        salt,
        Buffer.from(`Content-Encoding: ${label}\0`),
        length,
      ),
    );
  const opener = crypto.createDecipheriv(
    "aes-128-gcm",
    derive("aes128gcm", 16),
    derive("nonce", 12),
  );
  opener.setAuthTag(sealed.subarray(sealed.length - 16));
  const plain = Buffer.concat([
    opener.update(sealed.subarray(0, sealed.length - 16)),
    opener.final(),
  ]);
  // The last record ends with a 0x02 marker, then optional padding.
  return plain.subarray(0, plain.lastIndexOf(2)).toString("utf8");
}

/** The claims inside the server's signed pass, after checking its signature. */
function readPass(authorization, publicKey) {
  const [, token, key] = /^vapid t=([^,]+), ?k=(.+)$/.exec(authorization);
  assert.equal(key, publicKey, "the pass names the server's public key");
  const [header, claims, signature] = token.split(".");
  const point = Buffer.from(publicKey, "base64url");
  const verifyKey = crypto.createPublicKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    },
    format: "jwk",
  });
  const good = crypto.verify(
    "sha256",
    Buffer.from(`${header}.${claims}`),
    { key: verifyKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"),
  );
  assert.ok(good, "the pass is signed with the server's private key");
  return JSON.parse(Buffer.from(claims, "base64url"));
}

// --- run the real function against them -------------------------------------

const keys = generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = keys.publicKey;
process.env.VAPID_PRIVATE_KEY = keys.privateKey;
process.env.PUSH_HOSTS_FOR_CHECKS = host;
// Trust the stand-in's certificate for this run only.
https.globalAgent.options.ca = readFileSync(certificate);

const { default: push } = await import("./api/push.js");
const { default: setup } = await import("./api/setup.js");
const ask = (body) =>
  push.fetch(
    new Request("https://reminders.example/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

let passed = 0;
async function check(name, run) {
  await run();
  passed += 1;
  console.log(`ok  ${name}`);
}

try {
  await check(
    "the page is given the public key and never the private one",
    async () => {
      const text = await (await setup.fetch()).text();
      assert.equal(JSON.parse(text).publicKey, keys.publicKey);
      assert.ok(!text.includes(keys.privateKey));
    },
  );

  await check(
    "a notification sent at once reaches the push service, readable only by the phone",
    async () => {
      const response = await ask({
        subscription: subscriptionAt("/push/now"),
        round: "hello",
        id: "hello-1",
        timeZone: "America/New_York",
      });
      const answer = await response.json();
      assert.equal(response.status, 200);
      assert.deepEqual([answer.accepted, answer.status], [true, 201]);
      const { headers, body } = received.get("/push/now");
      assert.equal(headers["content-encoding"], "aes128gcm");
      assert.equal(headers.ttl, "600");
      assert.equal(headers.urgency, "high");
      const message = JSON.parse(decrypt(body));
      assert.equal(message.web_push, 8030);
      assert.equal(message.notification.title, "App notification: first try");
      assert.equal(
        message.notification.navigate,
        "https://reminders.example/test/",
      );
      assert.equal(message.notification.data.id, "hello-1");
      assert.ok(
        !body.toString("latin1").includes("App notification"),
        "the text is not sent in the clear",
      );
    },
  );

  await check(
    "the server's pass is signed, names this site, and is short-lived",
    async () => {
      const claims = readPass(
        received.get("/push/now").headers.authorization,
        keys.publicKey,
      );
      assert.equal(claims.aud, `https://${host}`);
      assert.equal(claims.sub, "https://reminders.example");
      const hoursLeft = (claims.exp - Date.now() / 1000) / 3600;
      assert.ok(
        hoursLeft > 0 && hoursLeft <= 24,
        "Apple refuses a pass that lasts over a day",
      );
    },
  );

  await check(
    "a refusal from the push service is passed back in words",
    async () => {
      const response = await ask({
        subscription: subscriptionAt("/push/refuse"),
        round: "hello",
        id: "hello-2",
      });
      const answer = await response.json();
      assert.equal(response.status, 502);
      assert.deepEqual([answer.accepted, answer.status], [false, 403]);
      assert.match(answer.reason, /BadJwtToken/);
    },
  );

  await check(
    "a notification with a wait is answered at once and sent when it is due",
    async () => {
      const asked = Date.now();
      const response = await ask({
        subscription: subscriptionAt("/push/later"),
        round: "locked",
        id: "locked-1",
        waitSeconds: 2,
      });
      const answer = await response.json();
      assert.equal(response.status, 202);
      assert.ok(
        Date.now() - asked < 500,
        "the answer does not wait for the send",
      );
      assert.ok(!received.has("/push/later"), "nothing is sent early");
      await new Promise((resolve) => setTimeout(resolve, 2600));
      const sent = received.get("/push/later");
      assert.ok(sent, "it is sent once the wait is over");
      const message = JSON.parse(decrypt(sent.body));
      assert.equal(message.notification.data.due, Date.parse(answer.due));
      assert.equal(
        message.notification.title,
        "App notification: phone locked",
      );
    },
  );

  await check(
    "an address that is not a push service is refused before anything is sent",
    async () => {
      const response = await ask({
        subscription: {
          ...subscriptionAt("/x"),
          endpoint: "https://example.com/x",
        },
        round: "locked",
        id: "locked-2",
      });
      assert.equal(response.status, 400);
    },
  );

  await check("only POST is accepted", async () => {
    const response = await push.fetch(
      new Request("https://reminders.example/api/push"),
    );
    assert.equal(response.status, 405);
  });

  console.log(`\n${passed} checks passed.`);
} finally {
  service.close();
  rmSync(folder, { recursive: true, force: true });
}
