/**
 * What a change was for has been deleted. The words of an error stay on the
 * server, and only its `digest` reaches the phone, so this goes there.
 */
export const GONE = "GONE";

/** Whether a save failed because what it was for isn't there any more. */
export const isGone = (error: unknown) =>
  error instanceof Error && "digest" in error && error.digest === GONE;
