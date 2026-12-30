import { type Around, findDates, findTimes } from "./dates";
import {
  blank,
  findAddress,
  findConfirmation,
  findPhone,
  nameAboveAddress,
  tidy,
} from "./details";
import type { Reading, ReadPlan } from "./read";

// ── Buses ─────────────────────────────────────────────────────────────────

export const BUS =
  /\b(?:greyhound|flixbus|megabus|peter pan|trailways|translines|(?:bus|coach) (?:e-?)?tickets?|motor ?coach|(?:coach|bus) (?:lines?|company|usa)|(?:dartmouth|concord|premier) coach)\b/i;

/** Not a town, although it stands after a time. */
const LABEL =
  /^(?:depart|arriv|leav|total|price|seat|ticket|passenger|duration|adult|child|return|outbound|bus|coach|fare)/i;
const LEAVES = /\b(?:depart\w*|leav\w*)[^\d\n]{0,40}\n?[^\d\n]{0,40}$/i;
const GETS_IN = /\barriv\w*[^\d\n]{0,40}\n?[^\d\n]{0,40}$/i;
/** "Boston South Station to Stowe", on a line of its own. */
const ROUTE =
  /^(?:[A-Za-z ]{1,12}: ?)?([A-Z][A-Za-z .,'()/-]{2,50}?) +(?:to|→|➔|–|-) +([A-Z][A-Za-z .,'()/-]{2,50})$/gm;

/** "Burlington (Burlington International Airport)" and "Boston, MA" by town. */
const townOf = (place: string) => place.replace(/\s*[(,].*$/, "").trim();

/**
 * A bus leaves from one stop and gets to another, each written beside or
 * below its time. Two stops make a journey; the way back is the next two.
 */
export function readBus(text: string, around: Around): Reading {
  const dates = findDates(text, around);
  const confirmation = findConfirmation(text);
  const times = findTimes(text);
  const stops = times.flatMap((time, at) => {
    const until = times[at + 1]?.index ?? time.end + 200;
    const after = text.slice(time.end, until);
    const place = /^[\s·|-]*([A-Z][^\n:]{2,80})(?:\n|$)/.exec(after)?.[1];
    return place && !LABEL.test(place) && findDates(place, around).length === 0
      ? [{ ...time, place: place.trim(), address: findAddress(after) }]
      : [];
  });
  const about = {
    ...blank,
    category: "travel" as const,
    confirmation,
    phone: findPhone(text),
    entry: "Bus ticket",
  };
  const dayAt = (index: number) =>
    dates.findLast((date) => date.end <= index)?.value ??
    dates[0]?.value ??
    null;
  const plans: ReadPlan[] = [];
  for (let at = 0; at + 1 < stops.length; at += 2) {
    const [from, to] = [stops[at], stops[at + 1]];
    plans.push(
      tidy({
        ...about,
        title: `Bus to ${townOf(to.place)}`,
        day: dayAt(from.index),
        start_time: from.value,
        end_time: to.value > from.value ? to.value : null,
        location: from.address ?? from.place,
        notes: `${from.place} to ${to.place}`,
      }),
    );
  }
  if (plans.length > 0) return { source: "a bus line", plans };

  // Other lines say "Departs 2:40 PM" and name the two towns elsewhere.
  const isAfter = (label: RegExp) => (time: { index: number }) =>
    label.test(text.slice(Math.max(0, time.index - 80), time.index));
  const leaving = times.filter(isAfter(LEAVES));
  const routes = [...text.matchAll(ROUTE)];
  for (const [at, from] of leaving.entries()) {
    const next = leaving[at + 1]?.index ?? text.length;
    const to = times.find(
      (time) =>
        time.index > from.index && time.index < next && isAfter(GETS_IN)(time),
    );
    const [, start, end] = routes[at] ?? [];
    plans.push(
      tidy({
        ...about,
        title: end ? `Bus to ${townOf(end)}` : "Bus",
        day: dayAt(from.index),
        start_time: from.value,
        end_time: to && to.value > from.value ? to.value : null,
        location: start ?? null,
        notes: start && end ? `${start} to ${end}` : null,
      }),
    );
  }
  if (plans.length > 0) return { source: "a bus line", plans };
  if (dates.length === 0) return { source: "a bus line", plans };
  const time = times.find((found) => found.index >= dates[0].index);
  return {
    source: "a bus line",
    plans: [
      tidy({
        ...about,
        title: "Bus",
        day: dates[0].value,
        start_time: time?.value ?? null,
        location: findAddress(text),
      }),
    ],
  };
}

// ── Rental cars ───────────────────────────────────────────────────────────

const PICK_UP = /\bpick[\s-]?up\b/i;
const RETURN = /\b(?:return|drop[\s-]?off)\b/i;

export const isCar = (text: string) =>
  PICK_UP.test(text) &&
  RETURN.test(text) &&
  /\b(?:vehicle|rental car|car rental|car (?:class|type|group))\b/i.test(text);

/** The counter's name and its address, as far as they start the text. */
function placeIn(text: string): string | null {
  const name =
    nameAboveAddress(text) ?? /^\s*([A-Z][^\n:]{3,80})/.exec(text)?.[1] ?? null;
  const parts = [
    name && !/\b(?:your|vehicle|time|date)\b/i.test(name) ? name : null,
    findAddress(text),
  ].filter((part, at, all) => part && all.indexOf(part) === at);
  return parts.join(", ") || null;
}

/** Fetching the car and bringing it back are two things to be on time for. */
export function readCar(text: string, around: Around): Reading {
  const confirmation = findConfirmation(text);
  const phone = findPhone(text);
  const car =
    /\b(?:vehicle|car) ?(?:class|type|group)?[ :]*[:\n]\s*([A-Z][^\n]{3,60})/i.exec(
      text,
    )?.[1] ?? null;
  const labels = [
    ...text.matchAll(/\b(?:(pick[\s-]?up)|return|drop[\s-]?off)\b/gi),
  ];
  const parts = labels.map((label, at) => {
    const start = label.index + label[0].length;
    const end = Math.min(labels[at + 1]?.index ?? Infinity, start + 300);
    return { isPickUp: label[1] !== undefined, text: text.slice(start, end) };
  });
  const read = (isPickUp: boolean): ReadPlan | null => {
    const mine = parts.filter((part) => part.isPickUp === isPickUp);
    const at = mine.findIndex(
      (part) => findDates(part.text, around).length > 0,
    );
    if (at < 0) return null;
    const when = mine[at].text;
    const date = findDates(when, around)[0];
    const time = findTimes(when).find((found) => found.index >= date.end);
    // Below the day and the hour, or under a heading of its own.
    const place =
      placeIn(when.slice(time?.end ?? date.end)) ??
      mine
        .map((part) => placeIn(part.text.replace(/^\s*location\b:?/i, "")))
        .find(Boolean) ??
      null;
    return tidy({
      ...blank,
      title: isPickUp ? "Pick up the rental car" : "Return the rental car",
      category: "travel",
      day: date.value,
      start_time: time?.value ?? null,
      location: place,
      confirmation,
      phone,
      notes: isPickUp ? car : null,
    });
  };
  return {
    source: "a car rental",
    plans: [read(true), read(false)].filter((plan) => plan !== null),
  };
}
