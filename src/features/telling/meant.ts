/**
 * What one thing she said means, before it is held against the trip. The
 * words are still hers: "dinner" may turn out to be two dinners. Both readers,
 * the one with rules and the one with a model, say no more than this, so what
 * is allowed is written down once.
 */
export type Meaning =
  /** A plan, as a line she could have typed: "Fri dinner 7pm". */
  | {
      do: "plan";
      line: string;
      /** The day said before it, for a line that names none. */
      near?: string;
      /** That day is what she said, and not only the one she was at. */
      isDaySaid?: boolean;
      /** What else was said about it, where that is not in the line. */
      note?: string;
      /** False where she said that it isn't yet. */
      isBooked?: boolean;
      /** Somewhere to stay, whatever its name says. */
      isStay?: boolean;
      /** When they leave it on the last day: "11:00". */
      out?: string;
      /** "Then we walk around": after the plan that was told before it. */
      isNext?: boolean;
    }
  /** Another time, another name, or another bag: "spa" to "Sunday at 2". */
  | {
      do: "change";
      what: string;
      to: string;
      /** When it ends now, or when they leave a stay: "11:00". */
      ends?: string;
      /** It is only called something else: "rename the spa to massage". */
      isName?: boolean;
    }
  /** It is booked now, with the time if that was said too, or not yet. */
  | { do: "book"; what: string; to?: string; isNotYet?: boolean }
  /** Off the plan, or not coming along. */
  | { do: "drop"; what: string }
  /** To pack, or in the bag already. */
  | { do: "pack"; things: string; bag?: string; isPacked?: boolean }
  /** Taken out again, or not in the bag yet. */
  | { do: "unpack"; things: string }
  /** Stays at home. */
  | { do: "leave"; things: string }
  /** Bought: a souvenir, once they are there, or before it is bought. */
  | { do: "get"; things: string; isToCome?: boolean }
  | { do: "todo"; line: string }
  /**
   * Worn: "the black dress and heels" to "dinner", for whoever was named. What
   * is `off` comes off for it, or just comes off.
   */
  | {
      do: "wear";
      things?: string;
      off?: string;
      plan?: string;
      whom?: string;
    }
  /** A piece that looks different: "the black dress", now "red velvet". */
  | { do: "restyle"; what: string; as: string }
  /** "We checked in", "we've arrived at the spa". */
  | { do: "reach"; step: Reached; what?: string };

/** What can be reached: a stay on its first or last day, or anything else. */
export type Reached = "check-in" | "check-out" | "here";

export type Meant = {
  /** Her own words for it. */
  said: string;
  /** Nothing when it was not understood; more than one is a question. */
  may: Meaning[];
  /** It was asked, not told. */
  isQuestion?: boolean;
};
