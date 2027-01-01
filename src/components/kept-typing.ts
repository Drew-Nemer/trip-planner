/**
 * What someone typed and has not saved yet, kept on this phone while they
 * type. A new version, a page loaded afresh, or an app the phone closed to
 * make room loses nothing then. It is never sent anywhere, and it goes once
 * it is saved. Signing out clears every name that starts with `typed-`.
 */
const PREFIX = "typed-";
/** After this it is more of a surprise than a help. */
const LASTS_MS = 3 * 24 * 60 * 60 * 1000;

export type Kept = {
  text: string;
  /** What was saved when the typing began. */
  was: string;
  /** When it was last typed in. */
  at: number;
  /** They know it waits: they put it away, or a notice has said so. */
  told: boolean;
};

/** Each household's own, so that one never sees what was typed in another. */
export function nameOf(part: string): string {
  const [, spaceKey = ""] = /^\/s\/([^/]+)/.exec(location.pathname) ?? [];
  return `${PREFIX}${spaceKey}-${part}`;
}

/** What a name holds, or null for something too old or not ours to read. */
function read(name: string): Kept | null {
  try {
    const { text, was, at, told } = JSON.parse(
      localStorage.getItem(name) ?? "null",
    );
    if (typeof text !== "string" || !(Date.now() - at < LASTS_MS)) return null;
    return { text, was: String(was ?? ""), at, told: told === true };
  } catch {
    return null;
  }
}

function write(name: string, kept: Kept) {
  try {
    localStorage.setItem(name, JSON.stringify(kept));
  } catch {
    // Full, or refused in a private window. It then lasts as long as the page.
  }
}

function forget(name: string) {
  try {
    localStorage.removeItem(name);
  } catch {
    // Nothing is stored here, so there is nothing to forget.
  }
}

/** The names that start like this one. */
function namesFrom(start: string): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, at) =>
      localStorage.key(at),
    ).filter((name) => name?.startsWith(start) ?? false) as string[];
  } catch {
    return [];
  }
}

let isSwept = false;
/** Clears away what nobody came back for, once for each page load. */
function sweep() {
  if (isSwept) return;
  isSwept = true;
  for (const name of namesFrom(PREFIX)) {
    if (!read(name)) localStorage.removeItem(name);
  }
}

export function readTyped(part: string): Kept | null {
  return read(nameOf(part));
}

/** Keeps what is typed. The same as what was saved is nothing to keep. */
export function keepTyped(
  part: string,
  text: string,
  { was = "", told = false } = {},
) {
  if (text.trim() === was.trim()) return dropTyped(part);
  sweep();
  write(nameOf(part), { text, was, at: Date.now(), told });
}

export function dropTyped(part: string) {
  forget(nameOf(part));
}

/**
 * Finds what was being typed in a panel when its page went, the last one
 * first. `offer` says whether it could be offered again, and then it counts
 * as told, so that nobody hears of it twice.
 */
export function offerTyped(
  start: string,
  offer: (part: string, kept: Kept) => boolean,
) {
  const own = nameOf("");
  const waiting = namesFrom(own + start)
    .map((name) => ({ name, kept: read(name) }))
    .filter((one): one is { name: string; kept: Kept } =>
      Boolean(one.kept && !one.kept.told),
    )
    .sort((a, b) => b.kept.at - a.kept.at);
  for (const { name, kept } of waiting) {
    if (!offer(name.slice(own.length), kept)) continue;
    write(name, { ...kept, told: true });
    return;
  }
}

/** Sent words go under a name of their own: the line may hold the next ones. */
const sentName = (part: string) => nameOf(`sent ${part}`);
/** What this page still waits to hear about. */
const onTheirWay = new Set<string>();
let lastSent = 0;

/**
 * Holds words from the moment they are sent. `drop` lets them go once they
 * are saved, or back in their line. `leave` is for when neither is so: they
 * wait for `takeSent`, as they do when the app is closed before the answer.
 */
export function holdSent(part: string, text: string) {
  const name = `${sentName(part)} ${Date.now()}-${lastSent++}`;
  onTheirWay.add(name);
  // Some things are added without a word.
  if (text) write(name, { text, was: "", at: Date.now(), told: false });
  return {
    leave: () => void onTheirWay.delete(name),
    drop: () => forget(name),
  };
}

/**
 * Finds the first words sent from here that nobody knows to be saved. They
 * stay held while `bringBack` has no place for them and returns null.
 */
export function takeSent<Back>(
  part: string,
  bringBack: (text: string) => Back | null,
): Back | null {
  const own = sentName(part);
  const [first] = namesFrom(own)
    .filter((name) => name.slice(0, name.lastIndexOf(" ")) === own)
    .filter((name) => !onTheirWay.has(name))
    .map((name) => ({ name, kept: read(name) }))
    .filter((one): one is { name: string; kept: Kept } => one.kept !== null)
    .sort((a, b) => a.kept.at - b.kept.at);
  const back = first ? bringBack(first.kept.text) : null;
  if (first && back) forget(first.name);
  return back;
}
