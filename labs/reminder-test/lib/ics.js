// The reminder test's calendar: a small one to subscribe to, whose events
// carry an alarm. The alarm is what makes the iPhone's own Calendar show an
// alert with no signal.

/** The rounds of the test: the state the phone is in when the reminder is due. */
export const ROUNDS = {
  hello: "first try",
  locked: "phone locked",
  airplane: "airplane mode",
  dnd: "Do Not Disturb",
};

/** Minutes after subscribing at which the rounds' calendar alerts are due. */
export const ROUND_MINUTES = [4, 8, 12];
/** When one last alert is due, to see how old the phone's copy is by then. */
export const LAST_MINUTES = 60;

/** What the phone calls the test calendar. The page's instructions name it. */
export const CALENDAR_NAME = "Trip reminder test";

const MINUTE = 60_000;

/** A moment as calendar text in universal time, such as 20261228T214500Z. */
export function stamp(date) {
  return `${date.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
}

/** Escapes text for a calendar value (RFC 5545, section 3.3.11). */
function escapeText(text) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/([,;])/g, "\\$1")
    .replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes must be folded onto continuation lines. */
function fold(line) {
  const bytes = (text) => new TextEncoder().encode(text).length;
  const parts = [];
  let rest = line;
  while (bytes(rest) > 75) {
    let cut = 70;
    while (bytes(rest.slice(0, cut)) > 73) cut -= 5;
    parts.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  return [...parts, rest].join("\r\n");
}

/** A clock time as the phone's owner reads it, or universal time if the zone is unknown. */
export function clock(date, timeZone) {
  const options = { hour: "numeric", minute: "2-digit" };
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(
      date,
    );
  } catch {
    const utc = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: "UTC",
    });
    return `${utc.format(date)} UTC`;
  }
}

/** One ten-minute event whose alert goes off as it starts. */
function alertEvent({ uid, start, title, note, now }) {
  return [
    "BEGIN:VEVENT",
    `UID:${uid}@reminder-test`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + 10 * MINUTE))}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(note)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(title)}`,
    "TRIGGER:PT0S",
    "END:VALARM",
    "END:VEVENT",
  ];
}

function calendar(name, events, extra) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Trip planner//Reminder test//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    ...extra,
    ...events.flat(),
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n")
    .concat("\r\n");
}

/**
 * The calendar to subscribe to: one alert for each round, then a last one.
 * The last one's title says when this copy was made, so the alert itself
 * shows how old the phone's copy of the calendar was when it went off.
 */
export function feedFile({ from, timeZone, now }) {
  const alert = (key, minutes, title) =>
    alertEvent({
      uid: `feed-${from.getTime()}-${key}`,
      start: new Date(from.getTime() + minutes * MINUTE),
      title,
      note: "Part of the trip planner's reminder test. Remove this calendar when the test is done.",
      now,
    });
  const events = [
    ...ROUND_MINUTES.map((minutes, index) =>
      alert(index + 1, minutes, `Calendar alert ${index + 1}`),
    ),
    alert(
      "last",
      LAST_MINUTES,
      `Last calendar alert, copy from ${clock(now, timeZone)}`,
    ),
  ];
  return calendar(CALENDAR_NAME, events, [
    // Ask for a fresh copy often, to see how often the phone really fetches one.
    "REFRESH-INTERVAL;VALUE=DURATION:PT5M",
    "X-PUBLISHED-TTL:PT5M",
  ]);
}
