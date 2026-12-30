/**
 * The words a tester's way through the app is told in. They are all here, and
 * nothing else is ever kept: a label on the screen can hold the name of a
 * plan, a person or a place, so it is only compared with these patterns, on
 * the phone, and the word on the right is what leaves it. What no pattern
 * knows is "another button".
 */

/** Each page of a household by its address, ids left out. */
const PAGES: [RegExp, string][] = [
  [/^\/s\/[^/]+$/, "all trips"],
  [/^\/s\/[^/]+\/new$/, "new trip"],
  [/^\/s\/[^/]+\/welcome$/, "first steps"],
  [/^\/s\/[^/]+\/join\//, "an invite"],
  [/^\/s\/[^/]+\/coming\//, "who is coming"],
  [/^\/s\/[^/]+\/copies$/, "copies"],
  [/^\/s\/[^/]+\/profile$/, "profile"],
  [/^\/s\/[^/]+\/profile\//, "a person"],
  [/^\/s\/[^/]+\/t\/[^/]+$/, "day list"],
  [/\/board$/, "path"],
  [/\/schedule$/, "calendar"],
  [/\/map$/, "map"],
  [/\/bookings$/, "bookings"],
  [/\/outfits$/, "outfits"],
  [/\/packing$/, "packing"],
  [/\/leaving$/, "leaving"],
  [/\/todos$/, "to dos"],
  [/\/pets$/, "pets"],
];

const PAGES_WITHIN = ["one day", "one bag", "one look"];
const ANOTHER_PAGE = "another page";

type Address = Pick<URL, "pathname" | "search">;

/** Which screen an address of the app is. */
export function screenOf({ pathname, search }: Address): string {
  const page = PAGES.find(([address]) => address.test(pathname))?.[1];
  // Some pages are more than one screen, and their address says which.
  const query = new URLSearchParams(search);
  const { days, bag, look } = Object.fromEntries(query);
  if (page === "path" && days === "1") return "one day";
  if (page === "packing" && bag && bag !== "all") return "one bag";
  if (page === "outfits" && look) return "one look";
  return page ?? ANOTHER_PAGE;
}

/** What a control is called, by how its label begins or ends. */
const LABELS: [RegExp, string][] = [
  // What takes something back comes first: it is a sign of a wrong tap.
  [/^Undo\b/, "undo"],
  [/^(Put back|Bring back|Put .* back)\b/, "put back"],
  [/^(Close|Not now|Put this message away|Cancel|Keep editing)\b/, "close"],
  [/^(Back|All (bags|looks|trips)$)/, "back"],
  [/^(Done|Save|Next|OK)\b/, "done"],
  // The frame.
  [/More of this trip, and other trips$/, "trip menu"],
  [/^View\b/, "view"],
  [/^Showing .*Show something else$/, "view"],
  [/^More\b/, "more"],
  [/^(Closer|Further|Zoom)\b/, "zoom"],
  [/^(Help|Tour|Show me)\b/, "help"],
  [/^Profile\b/, "profile"],
  [/^The (day|look|month|bag) (before|after)\b/, "arrow"],
  [/^(Earlier|Later|Previous|The next|Next)\b/, "arrow"],
  [/^Show .*’s (looks|days)$/, "the other person"],
  // Adding.
  [/^Add to day: the way\b/, "add the way"],
  [/^Add a plan\b/, "add a plan"],
  [/^Add all\b/, "add all"],
  [/^(Add a photo|Photo|Change the photo)\b/, "photo"],
  [/^(Ready-made lists|Suggestions)\b/, "ready lists"],
  [/^Read a screenshot\b/, "read a screenshot"],
  [/^Add$/, "add"],
  [/^Add\b/, "add something"],
  // On a plan.
  [/Change the time$/, "change the time"],
  [/^Change .* time/, "change the time"],
  [/change the name$/, "change the name"],
  [/^Move\b/, "move"],
  [/^Make it a maybe\b/, "make it a maybe"],
  [/^(Got (them|it)|Have it ready)\b/, "got them"],
  [/^(It’s fine|No need)\b/, "it is fine"],
  [/Open the booking$/, "a booking"],
  [/\bDirections$|^Directions\b/, "directions"],
  [/ in Maps$/, "open in maps"],
  [/^(Call|Website|Booking number)\b/, "call or copy"],
  [/^Pick this\b/, "pick this"],
  // On looks.
  [/^(Choose|Change|See) .*\blook\b/, "a look on a plan"],
  [/^(\+ )?Look$/, "a look on a plan"],
  [/^(Choose what to wear|Show what .* wears|Dress for)\b/, "a look on a plan"],
  [/^(Put on|Wear)\b/, "put on"],
  [/^Take .*\boff\b/, "take off"],
  [/^(Lock|Unlock) this look$/, "lock"],
  [/^Change what is on the\b/, "a part of the figure"],
  // On packing.
  [/^Pack all\b/, "pack all"],
  [/^(Pack|Bring)\b/, "pack a thing"],
  [/Take (it|them) out$/, "take out"],
  [/Choose another bag$/, "choose a bag"],
  [/^Not .* this time$/, "not this time"],
  [/(still to pack|to pack|packed)(, .*)?$/, "a thing to pack"],
  [/^Pack up\b/, "pack up"],
  // On to-dos, pets and leaving.
  [/ (done|ready|ready to go)$/, "a tick"],
  // What changes or removes something, whatever it is.
  [/^(Delete|Remove|Leave out|Leave it home|Not coming)\b/, "delete"],
  [/^(Edit|Change|Rename|About|Name and details)\b/, "change something"],
  [/^(Copy|Send|Share)\b/, "send or copy"],
  [
    /^(Trip settings|To-dos|Pets|Invite someone|Things to check)\b/,
    "menu line",
  ],
];

/** Panels by what they are called, the same way. */
const PANELS: [RegExp, string][] = [
  [/^(Add|Things to pack|A new plan)\b/, "adding"],
  [/^View\b/, "view"],
  [/^Trip settings$/, "trip settings"],
  [/^(Help|How-tos)\b/, "help"],
  [
    /^(Household name|Sharing|Reminders|Location|Past trips|Feedback)\b/,
    "a setting",
  ],
  [/^Change\b/, "changing something"],
  [/^About\b/, "about something"],
  [/^Which bag\b/, "which bag"],
];

const A_PLAN = "a plan";
const ANOTHER_PANEL = "another panel";
const leadsTo = (screen: string) => `to ${screen}`;

/** What says by its place in the page what it is, whatever its label. */
const BY_MARK: [string, string][] = [
  ["[data-open-plan]", A_PLAN],
  ["[data-open-booking]", "a booking"],
];

const A_FIELD = "a field";

/** Where no label helps: what kind of control it is. */
const KINDS: [string, string][] = [
  ["a[href]", "another link"],
  ["textarea, input:not([type=checkbox], [type=radio], [type=file])", A_FIELD],
  ["[role=switch], [role=checkbox], input[type=checkbox]", "a tick"],
  [
    "select, [role=radio], [role=option], [role^=menuitem], [role=tab]",
    "a choice",
  ],
  ["input[type=radio], [role=slider], [role=spinbutton]", "a choice"],
];
const ANOTHER = "another button";

/** What a finger landed on that does nothing. */
const NOTHING: [string, string][] = [
  ["h1, h2, h3", "a heading"],
  ["img, svg, picture, canvas", "a picture"],
  ["p, span, time, strong, em, li, dt, dd", "words"],
];
const BACKGROUND = "the background";
/** Beside an open panel, which closes it. */
const BESIDE = "beside the panel";

const CONTROLS =
  "a[href], button, input, select, textarea, summary, label, [role=button], [role=link], [role=switch], [role=checkbox], [role=radio], [role=option], [role^=menuitem], [role=tab], [role=slider], [role=spinbutton]";

const wordsOf = (pairs: [unknown, string][]) => pairs.map(([, word]) => word);
const each = (words: string[]) => [...new Set(words)];

/** Every word there is. The server knows no other. */
export const SCREENS = each([...wordsOf(PAGES), ...PAGES_WITHIN, ANOTHER_PAGE]);
export const PANEL_WORDS = each([...wordsOf(PANELS), A_PLAN, ANOTHER_PANEL]);
export const THINGS = each([
  ...wordsOf(LABELS),
  ...wordsOf(BY_MARK),
  ...wordsOf(KINDS),
  ...wordsOf(NOTHING),
  ...SCREENS.map(leadsTo),
  ANOTHER,
  BACKGROUND,
  BESIDE,
]);

const wordFor = (pairs: [RegExp, string][], label: string) =>
  pairs.find(([pattern]) => pattern.test(label))?.[1];

const labelOf = (element: Element) =>
  (
    element.getAttribute("aria-label") ??
    (element as HTMLElement).innerText ??
    ""
  )
    .replace(/\s+/g, " ")
    .trim();

/** The word for what a label says. For a control without a known one, its kind. */
export const thingFor = (label: string) => wordFor(LABELS, label);

/** What a tap on this landed on, and whether that does anything. */
export function whatIs(
  target: Element,
  here: Address,
): { what: string; does: boolean } {
  const byMark = BY_MARK.find(([mark]) => target.closest(mark));
  if (byMark) return { what: byMark[1], does: true };
  const control = target.closest(CONTROLS);
  if (!control) {
    if (target instanceof HTMLDialogElement) {
      return { what: BESIDE, does: true };
    }
    const found = NOTHING.find(([kind]) => target.closest(kind));
    // The app gives a hand to whatever can be pressed, also where it is no
    // button to the browser.
    if (/pointer|grab/.test(getComputedStyle(target).cursor)) {
      return { what: ANOTHER, does: true };
    }
    return { what: found?.[1] ?? BACKGROUND, does: false };
  }
  const known = thingFor(labelOf(control));
  // A link is best told by where it leads, unless that is back.
  if (control instanceof HTMLAnchorElement && known !== "back") {
    const isInside = control.origin === location.origin;
    if (isInside && control.pathname !== here.pathname) {
      return { what: leadsTo(screenOf(control)), does: true };
    }
  }
  const kind = KINDS.find(([selector]) => control.matches(selector));
  // What stands in a field is typed, so its label is not even looked at.
  if (kind?.[1] === A_FIELD) return { what: A_FIELD, does: true };
  return { what: known ?? kind?.[1] ?? ANOTHER, does: true };
}

/** What a panel is called. */
export function panelOf(panel: Element): string {
  if (panel.classList.contains("plan-panel")) return A_PLAN;
  const heading = panel.getAttribute("aria-labelledby");
  const label = heading ? document.getElementById(heading) : panel;
  return (label && wordFor(PANELS, labelOf(label))) ?? ANOTHER_PANEL;
}
