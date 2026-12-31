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

const PAGES_WITHIN = ["one day", "all bags", "one bag", "one look"];
const ANOTHER_PAGE = "another page";

type Address = Pick<URL, "origin" | "pathname" | "search">;

/** Which screen an address of the app is. */
export function screenOf({
  pathname,
  search,
}: Omit<Address, "origin">): string {
  const page = PAGES.find(([address]) => address.test(pathname))?.[1];
  // Some pages are more than one screen, and their address says which.
  const query = new URLSearchParams(search);
  const { days, bag, look } = Object.fromEntries(query);
  if (page === "path" && days === "1") return "one day";
  if (page === "packing" && bag) return bag === "all" ? "all bags" : "one bag";
  if (page === "outfits" && look) return "one look";
  return page ?? ANOTHER_PAGE;
}

const A_PLAN = "a plan";

/** What a control is called, by how its label begins or ends. */
const LABELS: [RegExp, string][] = [
  // What takes something back comes first: it is a sign of a wrong tap.
  [/^Undo\b/, "undo"],
  [/^(Put back|Bring back|Put .* back)\b/, "put back"],
  [/^(Close|Not now|Put this message away|Cancel|Keep editing)\b/, "close"],
  [/^(Back\b|All (bags|looks|outfits|trips)$)/, "back"],
  [/^(Done|Save|Next|OK)\b/, "done"],
  // The frame.
  [/More of this trip, and other trips$/, "trip menu"],
  [/^View\b/, "view"],
  [/^Showing .*Show something else$/, "view"],
  [/^More\b/, "more"],
  [/^(Closer|Further|Zoom)\b|^Show (more|fewer) days/, "zoom"],
  [/^(Help( and how-tos)?|Tour|Show me)$/, "help"],
  [/^Profile\b/, "profile"],
  [/^The (day|look|outfit|month|bag) (before|after)\b/, "arrow"],
  [/^Later: .*to check$/, "things to check"],
  [/^(Earlier|Later|Previous|The next|Next)\b/, "arrow"],
  [/^Show .*’s (looks|outfits|days)$/, "the other person"],
  // Adding.
  [/^Add to day: the way\b/, "add the way"],
  [/^(Plan|Look|Outfit|To pack|To-do)$/, "what to add"],
  [/^(Meal|Activity|Travel|Stay)$/, "the kind of plan"],
  [/^Add a plan\b/, "add a plan"],
  [/^Add (all|these)\b/, "add all"],
  [/^(Add a photo|Photo|Change the photo)\b/, "photo"],
  [/^(Ready-made lists|Suggestions)\b/, "ready lists"],
  [/^Read a screenshot\b/, "read a screenshot"],
  [/^Paste\b/, "paste"],
  [/^Where( is .*)?\?$|^Where: |^Another place$|^No place yet$/, "the place"],
  [/^Is it at .* Tap to set it$|^Add places$/, "the place"],
  [/^Add$/, "add"],
  [/^Add\b/, "add something"],
  // On a plan.
  [/Change the (day or )?time$|^Change .* time/, "change the time"],
  [
    /^\w+day, (no time yet|morning|afternoon|evening|night)$/,
    "change the time",
  ],
  [/^(Starts?|Ends?|Leaves?|Arrives?|Check-?(in|out)|From|Until) \d/, "a time"],
  [/^(No time|No end|Set a time)$/, "a time"],
  [/change the name$/, "change the name"],
  [/^Move\b/, "move"],
  [/^Make it a maybe\b/, "make it a maybe"],
  [/^(Got (them|it)|Have it ready)\b/, "got them"],
  [/^(It’s fine|No need)\b/, "it is fine"],
  [/Open the booking$/, "a booking"],
  [/\bDirections$|^Directions\b/, "directions"],
  [/ in Maps$/, "open in maps"],
  [/^(Call|Website|Booking number)\b/, "call or copy"],
  [/^(Pick this|Skipped it|I did go|Reschedule)$/, "what became of it"],
  // On looks.
  [/^(Choose|Change|See|Pick) .*\b(look|outfit)\b/, "a look on a plan"],
  [/^\+ ?(Look|Outfit)$/, "a look on a plan"],
  [/^(Choose|Show) what .*\bwears?\b|^Dress for\b/, "a look on a plan"],
  [/, wearing .*\. Drag along the path/, "a figure on the path"],
  [/^(Put on|Wear)\b/, "put on"],
  [/^Take .*\boff\b/, "take off"],
  [/^(Locked\. )?(Lock|Unlock) this (look|outfit)$/, "lock"],
  [/, (still to pack|packed)\. Change it$/, "a part of the figure"],
  [/^Change what is on the\b|^(Hair|Makeup): /, "a part of the figure"],
  // On packing.
  [/^Pack all\b/, "pack all"],
  [/^(Pack|Bring)\b/, "pack a thing"],
  [/Take (it|them) out$/, "take out"],
  [/Choose another bag$/, "choose a bag"],
  [/^Not .* this time$/, "not this time"],
  [/, (\d+ of|all) \d+ packed$|^Open .*\bbag\b|\. Open it$/, "a bag"],
  [/(still to pack|to pack|packed)(, .*)?$/, "a thing to pack"],
  [/^Pack up\b/, "pack up"],
  [/ is clear(, .* there)?$/, "a place is clear"],
  // On to-dos, pets and leaving.
  [/ (done|ready|ready to go)$/, "a tick"],
  // On the profile and a new trip.
  [
    /^(Household name|Sharing|Reminders|Location|Past trips|Feedback|Testing)\b/,
    "a setting",
  ],
  [/^Pick the days\b/, "pick the days"],
  [/^Start$/, "start"],
  // What changes or removes something, whatever it is.
  [/^(Delete|Remove|Leave out|Leave it home|Not coming)\b/, "delete"],
  [/^(Edit|Change|Rename|About|Name and details)\b/, "change something"],
  [/^(Copy|Send|Share)\b/, "send or copy"],
  [
    /^(Trip settings|To-dos|Pets|Invite someone|Things to check)\b/,
    "menu line",
  ],
  // A plan's own name comes last: it could hold any of the words above.
  [/(^|, )\d{1,2}(:\d\d)? [AP]M( |$)/, A_PLAN],
];

/** Panels by what they are called, the same way. */
const PANELS: [RegExp, string][] = [
  [/^Add$/, "adding"],
  [/^Add (a bag|a pet|a person|a stop)$|^Where to\?$/, "adding something"],
  [/^(What to bring|Ready-made lists|Things to pack)\b/, "what to bring"],
  [/^Pick (a look|an outfit)\b/, "a look on a plan"],
  [/^Move\b/, "move"],
  [/^Things to check$/, "things to check"],
  [/^Running late$/, "running late"],
  [/^View\b/, "view"],
  [/^Trip settings$/, "trip settings"],
  [/^(Help|How-tos)\b/, "help"],
  [
    /^(Household name|Sharing|Reminders|Location|Past trips|Feedback)\b/,
    "a setting",
  ],
  [/^Change\b/, "changing something"],
  [/^Edit\b/, "changing something"],
  [/^About\b/, "about something"],
  [/^Close without saving\?$/, "close without saving"],
  [/^Which bag\b/, "which bag"],
];

const ANOTHER_PANEL = "another panel";
const leadsTo = (screen: string) => `to ${screen}`;

/** What says by its place in the page what it is, whatever its label. */
const BY_MARK: [string, string][] = [
  ["[data-open-plan]", A_PLAN],
  ["[data-open-booking]", "a booking"],
  [".plan-panel h2 button", "change the name"],
  // The lines of the editing side say what they are by their icons.
  [".plan-panel li button:has(.lucide-clock)", "change the time"],
  [".plan-panel li button:has(.lucide-map-pin)", "the place"],
  [".plan-panel li button:has(.lucide-ticket)", "a booking"],
  [".plan-panel li button:has(.lucide-shirt)", "a look on a plan"],
  [".plan-panel li button:has(.lucide-sticky-note)", "the note"],
  [".plan-panel li button:has(.lucide-users)", "who is going"],
  ["[data-todo] button", "a to do"],
  ["[aria-label='Who’s going'] button", "who is going"],
  ["[aria-label='Kind'] button", "the kind of plan"],
  ["[aria-label='Day'] button", "a day"],
];

/** The bar at the foot or the top, where the number on a tab says nothing. */
const BAR = "nav[aria-label='Trip areas']";
/** What tells more of a link than where it leads. */
const SAYS_ENOUGH = ["back", "close", "zoom", "arrow", "the other person"];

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
  [
    "input[type=radio], [role=slider], [role=spinbutton], [aria-pressed]",
    "a choice",
  ],
];
const ANOTHER = "another button";

/** What no pattern knows, by where it stands: only a name is on it. */
const A_LINE = "a line of the plan";
const A_THING = "a thing to pack";

/** What a finger landed on that does nothing. */
const NOTHING: [string, string][] = [
  ["h1, h2, h3", "a heading"],
  ["img, svg, picture, canvas", "a picture"],
  ["p, span, time, strong, em, li, dt, dd", "words"],
];
const BACKGROUND = "the background";
/** Beside an open panel or menu, which closes it. */
export const BESIDE = "beside the panel";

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
  A_LINE,
  A_THING,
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
  const known = control.closest(BAR) ? undefined : thingFor(labelOf(control));
  if (
    control instanceof HTMLAnchorElement &&
    control.origin === here.origin &&
    !(known && SAYS_ENOUGH.includes(known))
  ) {
    return { what: leadsTo(screenOf(control)), does: true };
  }
  const kind = KINDS.find(([selector]) => control.matches(selector));
  // What stands in a field is typed, so its label is not even looked at.
  if (kind?.[1] === A_FIELD) return { what: A_FIELD, does: true };
  if (known || kind) return { what: known ?? kind?.[1] ?? ANOTHER, does: true };
  if (control.closest(".plan-panel")) return { what: A_LINE, does: true };
  const isPacking = here.pathname.endsWith("/packing");
  return { what: isPacking ? A_THING : ANOTHER, does: true };
}

/** What a panel is called. */
export function panelOf(panel: Element): string {
  if (panel.classList.contains("plan-panel")) return A_PLAN;
  const heading = panel.getAttribute("aria-labelledby");
  const label = heading ? document.getElementById(heading) : panel;
  return (label && wordFor(PANELS, labelOf(label))) ?? ANOTHER_PANEL;
}
