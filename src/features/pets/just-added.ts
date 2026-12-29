let added: string | null = null;

/** Remembers which pet this screen has just added, or that it is named now. */
export function rememberAdded(petId: string | null) {
  added = petId;
}

/** Whether a pet that has just appeared was added on this screen. */
export function isJustAdded(petId: string) {
  return added === petId;
}
