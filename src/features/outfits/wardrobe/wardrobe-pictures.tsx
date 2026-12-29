/** Small drawings of the ways to look at the wardrobe, for its button. */
const HANGER = "M-4 3 0 0l4 3z";

export function EveryDayPicture() {
  return (
    <svg
      viewBox="0 0 56 42"
      fill="none"
      className="size-full"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="2">
        <rect x="7" y="3" width="42" height="36" rx="3" />
        <path d="M7 15h42M7 27h42" />
      </g>
      <g fill="currentColor" stroke="currentColor" strokeLinejoin="round">
        <path d={HANGER} transform="translate(24 8)" />
        <path d={HANGER} transform="translate(38 8)" />
        <path d={HANGER} transform="translate(24 20)" />
        <path d={HANGER} transform="translate(38 32)" />
      </g>
    </svg>
  );
}

export function OneDayPicture() {
  return (
    <svg
      viewBox="0 0 56 42"
      fill="none"
      className="size-full"
      aria-hidden="true"
    >
      <rect
        x="7"
        y="3"
        width="42"
        height="36"
        rx="3"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M7 33h42" stroke="currentColor" strokeWidth="2" />
      <path
        d="M28 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM23 18h10l2 9h-3v5h-8v-5h-3z"
        fill="currentColor"
      />
    </svg>
  );
}

/** One figure, large, between two curtains. */
export function OneLookPicture() {
  return (
    <svg
      viewBox="0 0 56 42"
      fill="none"
      className="size-full"
      aria-hidden="true"
    >
      <path
        d="M10 3v36M46 3v36"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d="M28 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM22 13h12l3 14h-4v12H23V27h-4z"
        fill="currentColor"
      />
    </svg>
  );
}

/** One picture in the middle, and the edges of the ones beside it. */
export function CarouselPicture() {
  return (
    <svg
      viewBox="0 0 56 42"
      fill="none"
      className="size-full"
      aria-hidden="true"
    >
      <g
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="18" y="4" width="20" height="34" rx="5" />
        <path d="M10 9q-4 1-4 5v14q0 4 4 5M46 9q4 1 4 5v14q0 4-4 5" />
      </g>
    </svg>
  );
}
