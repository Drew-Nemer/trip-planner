// Calendar files for the reminder test: one alert to add by hand, and a
// small calendar to subscribe to. Both carry an alarm, which is what makes
// the iPhone's own Calendar show an alert with no signal.

/** The rounds of the test: the state the phone is in when the reminder is due. */
export const ROUNDS = {
  hello: "first try",
  locked: "phone locked",
  airplane: "airplane mode",
  dnd: "Do Not Disturb",
  silent: "silent mode",
};

/** Minutes after subscribing at which the test calendar's alerts are due. */
export const FEED_MINUTES = [5, 30, 90];
/** After this long the test calendar is empty, so a forgotten one goes quiet. */
export const FEED_HOURS = 6;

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
export function clock(date, timeZone, seconds = false) {
  const options = {
    hour: "numeric",
    minute: "2-digit",
    ...(seconds && { second: "2-digit" }),
  };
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

function calendar(name, events, extra = []) {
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

/** A calendar file with one alert, to add to the phone's calendar by hand. */
export function alertFile({ at, round, timeZone, now }) {
  const title = `Calendar alert: ${ROUNDS[round]}`;
  return calendar("Reminder test", [
    alertEvent({
      uid: `alert-${round}-${at.getTime()}`,
      start: at,
      title,
      note: `Due at ${clock(at, timeZone, true)}. Part of the trip planner's reminder test. Safe to delete.`,
      now,
    }),
  ]);
}

/**
 * The calendar to subscribe to. Every alert's title says when this copy was
 * made, so the alert itself shows how old the phone's copy of the calendar
 * was when it went off.
 */
export function feedFile({ from, timeZone, now }) {
  const tooOld = now.getTime() - from.getTime() > FEED_HOURS * 60 * MINUTE;
  const events = tooOld
    ? []
    : FEED_MINUTES.map((minutes, index) =>
        alertEvent({
          uid: `feed-${from.getTime()}-${index + 1}`,
          start: new Date(from.getTime() + minutes * MINUTE),
          title: `Feed alert ${index + 1} of ${FEED_MINUTES.length}, copy from ${clock(now, timeZone)}`,
          note: "Part of the trip planner's reminder test. Remove this calendar when the test is done.",
          now,
        }),
      );
  return calendar("Reminder test calendar", events, [
    // Ask for a fresh copy often, to see how often the phone really fetches one.
    "REFRESH-INTERVAL;VALUE=DURATION:PT5M",
    "X-PUBLISHED-TTL:PT5M",
  ]);
}
