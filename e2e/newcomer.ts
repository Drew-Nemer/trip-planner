import { expect, type Locator, type Page } from "@playwright/test";

/** The days of a four-day trip next month, so it is always still to come. */
export function nextMonth() {
  const today = new Date();
  const day = (date: number) =>
    new Date(today.getFullYear(), today.getMonth() + 1, date);
  const long = new Intl.DateTimeFormat("en-US", { dateStyle: "full" });
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
  return {
    first: long.format(day(10)),
    last: long.format(day(13)),
    /** As it stands in an address: "2027-01-11". */
    second: day(11).toLocaleDateString("sv"),
    secondWeekday: weekday.format(day(11)),
  };
}

/**
 * How Safari's engine tells that a page asked its own server for something and
 * was left before the answer came. Playwright hands it on as an error. The same
 * words about any other address stay a fault.
 */
const LEFT_BEFORE_THE_ANSWER =
  /^\/localhost:\d+\/\S* due to access control checks\.$/;

/**
 * Someone who has never seen the app. They find things by the words and
 * names on the screen, never by how the page is built, and count their taps:
 * a first evening that slowly gets longer is a fault too.
 */
export class Newcomer {
  taps = 0;
  /** What broke behind the screen, where a newcomer wouldn't notice it. */
  readonly faults: string[] = [];

  constructor(readonly page: Page) {
    page.on("pageerror", ({ message }) => {
      if (!LEFT_BEFORE_THE_ANSWER.test(message)) this.faults.push(message);
    });
    page.on("response", (answer) => {
      if (answer.status() >= 500)
        this.faults.push(`${answer.status()} from ${answer.url()}`);
    });
  }

  async tap(target: string | Locator) {
    const button =
      typeof target === "string"
        ? this.page
            .getByRole("button", { name: target, exact: true })
            .or(this.page.getByRole("link", { name: target, exact: true }))
        : target;
    await button.click();
    this.taps += 1;
  }

  /** What is typed goes where the cursor already is, or after one tap. */
  async type(field: Locator, words: string) {
    const ready = await field.evaluate((it) => it === document.activeElement);
    if (!ready) await this.tap(field);
    await field.pressSequentially(words);
  }

  /** From the start page to an empty trip, answering only what is needed. */
  async startTrip(place: string) {
    await this.page.goto("/");
    await this.tap("Start planning");
    await this.tap("Skip");
    await expect(
      this.page.getByRole("heading", { name: "What usually comes along?" }),
    ).toBeVisible();
    await this.tap("Skip");
    await this.nameTrip(place);
  }

  /** "Where to?", with the days still open when they press Start. */
  async nameTrip(place: string) {
    const days = nextMonth();
    await this.type(this.page.getByLabel("Where", { exact: true }), place);
    await this.tap("Start");
    await this.tap("The month after");
    await this.tap(days.first);
    await this.tap(days.last);
    await this.tap("Start");
    await this.page.waitForURL(/\/t\/[^/]+/);
  }

  /** The panel behind the plus at the top. */
  get addPanel() {
    return this.page.getByRole("dialog", { name: "Add", exact: true });
  }

  async openAddPanel() {
    await this.tap(
      this.page
        .locator("header")
        .getByRole("button", { name: "Add", exact: true }),
    );
    await expect(this.addPanel).toBeVisible();
  }
}
