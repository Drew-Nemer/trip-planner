import { describe, expect, it } from "vitest";
import { bookingLink } from "./links";

// Made-up emails in the shapes confirmations come in; no real sender's.
const email = (...links: string[]) =>
  `<html><body><table><tr><td>${links.join("</td><td>")}</td></tr></table></body></html>`;

describe("the link to a booking, out of an email", () => {
  it("is the link that says it shows the reservation", () => {
    const html = email(
      '<a href="https://tables.example/help">Help</a>',
      '<a href="https://tables.example/book/view?rid=7">View reservation</a>',
      '<a href="https://tables.example/unsubscribe">Unsubscribe</a>',
    );
    expect(bookingLink(html)).toBe("https://tables.example/book/view?rid=7");
  });

  it("reads the address as a browser would", () => {
    const html = email(
      '<a href="https://tables.example/view?rid=7&amp;conf=31&#38;lang=en">Manage booking</a>',
    );
    expect(bookingLink(html)).toBe(
      "https://tables.example/view?rid=7&conf=31&lang=en",
    );
  });

  it("copes with how real emails are written", () => {
    expect(
      bookingLink(
        `<A class="btn" target=_blank\n  HREF='https://rail.example/trip/ABC123' style="x">\n<span><b>View&nbsp;your</b> trip</span>\n</A>`,
      ),
    ).toBe("https://rail.example/trip/ABC123");
    expect(
      bookingLink("<a href=https://stay.example/r/9>Manage my stay</a>"),
    ).toBe("https://stay.example/r/9");
  });

  it("reads a button that is a picture by the picture's words", () => {
    const html = email(
      '<a href="https://stay.example/manage/9"><img src="https://stay.example/b.png" alt="Manage your booking" width="200"></a>',
    );
    expect(bookingLink(html)).toBe("https://stay.example/manage/9");
  });

  it("takes a link to change or cancel, which opens the booking", () => {
    const html = email(
      '<a href="https://tables.example/modify/7">Modify or cancel</a>',
    );
    expect(bookingLink(html)).toBe("https://tables.example/modify/7");
  });

  it("never takes a link that only cancels", () => {
    const html = email(
      '<a href="https://tables.example/cancel/7">Cancel reservation</a>',
      '<a href="https://tables.example/cancel/7">Cancel</a>',
    );
    expect(bookingLink(html)).toBeNull();
  });

  it("prefers the booking itself to checking in or tickets", () => {
    const html = email(
      '<a href="https://air.example/checkin">Check in</a>',
      '<a href="https://air.example/trip/XY12">Manage trip</a>',
    );
    expect(bookingLink(html)).toBe("https://air.example/trip/XY12");
  });

  it("falls back to checking in or the tickets", () => {
    expect(
      bookingLink(email('<a href="https://air.example/checkin">Check in</a>')),
    ).toBe("https://air.example/checkin");
    expect(
      bookingLink(
        email('<a href="https://lifts.example/t/5">Get your tickets</a>'),
      ),
    ).toBe("https://lifts.example/t/5");
  });

  it("is not the web copy of the email, nor a page about the sender", () => {
    const html = email(
      '<a href="https://tables.example/web/123">View in browser</a>',
      '<a href="https://tables.example/web/123">View this email online</a>',
      '<a href="https://tables.example/privacy">Privacy</a>',
      '<a href="https://tables.example/app">Get the app</a>',
      '<a href="https://tables.example/menu">View menu</a>',
    );
    expect(bookingLink(html)).toBeNull();
  });

  it("takes a button or a short line, not a paragraph that is a link", () => {
    const html = email(
      `<a href="https://tables.example/terms">${"We look forward to seeing you. ".repeat(6)}You can view the rules for your reservation here.</a>`,
    );
    expect(bookingLink(html)).toBeNull();
  });

  it("only takes a safe web address", () => {
    const html = email(
      '<a href="http://tables.example/view/7">View reservation</a>',
      '<a href="javascript:alert(1)">View reservation</a>',
      '<a href="mailto:host@tables.example">Manage booking</a>',
      '<a href="/view/7">View booking</a>',
      '<a href="https://">View booking</a>',
    );
    expect(bookingLink(html)).toBeNull();
  });

  it("skips an address too long for a plan to hold", () => {
    const long = `https://click.example/?qs=${"a".repeat(500)}`;
    const html = email(
      `<a href="${long}">View reservation</a>`,
      '<a href="https://tables.example/view/7">View reservation</a>',
    );
    expect(bookingLink(html)).toBe("https://tables.example/view/7");
  });

  it("is nothing for plain text or an email without such a link", () => {
    expect(
      bookingLink("View reservation: https://tables.example/7"),
    ).toBeNull();
    expect(bookingLink("")).toBeNull();
    expect(bookingLink(email("<b>See you soon</b>"))).toBeNull();
  });
});
