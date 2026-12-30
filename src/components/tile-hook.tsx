/**
 * The icons moved to ../icons/icons.tsx, which is the app's one icon set
 * (copy it to src/components/icons.tsx). Use SLOT_ICONS from there for the
 * parts of an outfit, and Hanger and Suitcase for the Outfits and Packing areas.
 *
 * Only the hook a tile hangs from stays here, because it is not a 24 by 24 icon.
 */
export function TileHook({ faded = false }: { faded?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={18}
      height={14}
      viewBox="0 0 18 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      className={faded ? "mx-auto block opacity-35" : "mx-auto block"}
    >
      <path d="M9 14V8.5a3 3 0 1 0-3-3" />
    </svg>
  );
}
