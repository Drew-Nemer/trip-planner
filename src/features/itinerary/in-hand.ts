/** "Passports are", "Lift ticket is", and "Boarding pass is" too. */
export const isMany = (entry: string) => /[^s]s$/i.test(entry.trim());

/** What to tap once a ticket or a pass is in hand. */
export const gotWords = (entry: string): string =>
  isMany(entry) ? "Got them" : "Got it";
