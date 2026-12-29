import type { LookupAddress } from "node:dns";
import { createServer, type Server } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  type Ask,
  askWith,
  openable,
  pictureFrom,
  publicLookup,
} from "./from-link";

vi.mock("server-only", () => ({}));

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const letters = (text: string) => new TextEncoder().encode(text);

/** Stands in for the internet: what each address answers. */
const web = (answers: Record<string, Awaited<ReturnType<Ask>>>) => {
  const asked: string[] = [];
  const ask: Ask = async (url) => {
    asked.push(url.href);
    const answer = answers[url.href];
    if (!answer) throw new Error("No such site");
    return answer;
  };
  return { ask, asked };
};

describe("openable", () => {
  it("opens a picture's link, and an old http one over https", () => {
    expect(openable("https://a.com/b.jpg?w=1")?.href).toBe(
      "https://a.com/b.jpg?w=1",
    );
    expect(openable("http://a.com/b.jpg")?.href).toBe("https://a.com/b.jpg");
  });

  it("refuses other kinds of link, ports and passwords", () => {
    for (const link of [
      "",
      "a picture of the lodge",
      "a.com/b.jpg",
      "file:///etc/passwd",
      "data:image/png;base64,AAAA",
      "ftp://a.com/b.jpg",
      "javascript:alert(1)",
      "https://a.com:8080/b.jpg",
      "https://me:secret@a.com/b.jpg",
    ]) {
      expect(openable(link), link).toBeNull();
    }
  });

  it("refuses an inner address, however it is written", () => {
    for (const link of [
      "https://127.0.0.1/",
      "https://2130706433/",
      "https://0x7f.1/",
      "https://0177.0.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "https://[::1]/",
      "https://[::ffff:10.0.0.1]/",
    ]) {
      expect(openable(link), link).toBeNull();
    }
  });
});

describe("pictureFrom", () => {
  it("brings back a picture, following a site that moved it", async () => {
    const { ask, asked } = web({
      "https://a.com/short": { moved: "/photos/b.jpg" },
      "https://a.com/photos/b.jpg": { moved: "https://cdn.b.com/b.jpg" },
      "https://cdn.b.com/b.jpg": { bytes: JPEG },
    });
    expect(await pictureFrom(" https://a.com/short\n", ask)).toEqual({
      ok: true,
      bytes: JPEG,
    });
    expect(asked).toHaveLength(3);
  });

  it("does not follow a site into a private network", async () => {
    for (const moved of [
      "http://169.254.169.254/latest/meta-data",
      "https://[::1]/",
      "https://10.0.0.1/a.jpg",
      "file:///etc/passwd",
      "https://a.com:22/",
    ]) {
      const { ask, asked } = web({ "https://a.com/": { moved } });
      expect(await pictureFrom("https://a.com/", ask), moved).toMatchObject({
        ok: false,
      });
      expect(asked, moved).toEqual(["https://a.com/"]);
    }
  });

  it("gives up on a site that keeps sending it on", async () => {
    const { ask, asked } = web({
      "https://a.com/": { moved: "https://a.com/" },
    });
    expect(await pictureFrom("https://a.com/", ask)).toMatchObject({
      ok: false,
    });
    expect(asked).toHaveLength(4);
  });

  it("says what is wrong in words that help", async () => {
    const { ask } = web({
      "https://a.com/page": { bytes: letters("<!doctype html><title>Inn") },
      "https://a.com/drawing.svg": { bytes: letters("<svg onload='x()'>") },
      "https://a.com/big.jpg": { tooBig: true },
      "https://a.com/gone.jpg": { status: 404 },
    });
    const said = async (link: string) => {
      const answer = await pictureFrom(link, ask);
      return answer.ok ? "a picture" : answer.error;
    };
    expect(await said("the lodge")).toMatch(/should start with https/);
    expect(await said("https://a.com/page")).toMatch(/opens a page/);
    expect(await said("https://a.com/drawing.svg")).toMatch(/not a picture/);
    expect(await said("https://a.com/big.jpg")).toMatch(/too big/);
    expect(await said("https://a.com/gone.jpg")).toMatch(/can’t be fetched/);
    expect(await said("https://nowhere.com/")).toMatch(/can’t be fetched/);
  });
});

describe("publicLookup", () => {
  const found = (...addresses: string[]): LookupAddress[] =>
    addresses.map((address) => ({
      address,
      family: address.includes(":") ? 6 : 4,
    }));
  const look = (all: boolean, ...addresses: string[]) =>
    new Promise((done) =>
      publicLookup((_, answer) => answer(null, found(...addresses)))(
        "a.com",
        { all },
        (error, address) => done(error ? "refused" : address),
      ),
    );

  it("hands over exactly the addresses it checked", async () => {
    expect(await look(false, "8.8.8.8", "8.8.4.4")).toBe("8.8.8.8");
    expect(await look(true, "8.8.8.8", "2606:4700::1")).toEqual(
      found("8.8.8.8", "2606:4700::1"),
    );
  });

  it("refuses a name with even one inner address", async () => {
    expect(await look(true, "8.8.8.8", "127.0.0.1")).toBe("refused");
    expect(await look(false, "169.254.169.254")).toBe("refused");
    expect(await look(true)).toBe("refused");
  });
});

describe("askWith", () => {
  let server: Server;
  let port = 0;
  let knocks = 0;
  beforeAll(async () => {
    server = createServer((socket) => {
      knocks += 1;
      socket.destroy();
    });
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    const address = server.address();
    port = typeof address === "object" && address ? address.port : 0;
  });
  afterAll(() => void server.close());

  it("never even knocks at a name that leads to this computer", async () => {
    const ask = askWith(
      (_, done) => done(null, [{ address: "127.0.0.1", family: 4 }]),
      { port },
    );
    await expect(
      ask(new URL("https://pictures.example/"), AbortSignal.timeout(2000)),
    ).rejects.toThrow("Not a public address");
    expect(knocks).toBe(0);
  });
});
