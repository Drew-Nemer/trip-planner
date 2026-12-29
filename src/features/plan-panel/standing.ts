type Look = {
  outfit: { id: string; person_id: string | null };
  pieces: readonly unknown[];
};

/**
 * Who stands in a plan's picture: everyone with something on. A look only
 * started is an outline, and only stands there while nobody is dressed.
 */
export function standing<L extends Look>(worn: L[]): L[] {
  const dressed = worn.filter(({ pieces }) => pieces.length > 0);
  return dressed.length > 0 ? dressed : worn;
}

/** The one brought forward, else whoever is using the app, else the first. */
export function inFront<L extends Look>(
  worn: L[],
  picked: string | null,
  /** Null while nobody has said who they are. */
  me: string | null,
): L | undefined {
  return (
    worn.find(({ outfit }) => outfit.id === picked) ??
    (me ? worn.find(({ outfit }) => outfit.person_id === me) : undefined) ??
    worn[0]
  );
}
