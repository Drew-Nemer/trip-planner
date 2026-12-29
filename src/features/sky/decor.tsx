import Image from "next/image";
import type { Night } from "./nights";

/*
 * What stands in the sky. All of it is decoration: hidden from screen
 * readers, never behind words, and it does not move.
 */

/** A cloud. Give it a place and a width. */
export function Cloud({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 44"
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
    >
      <path
        d="M12 42a12 12 0 0 1 2-24 20 20 0 0 1 36-8 16 16 0 0 1 27 7 13 13 0 0 1 24 5 10.500 10.500 0 0 1 5 20z"
        fill="#fff"
      />
      <path
        d="M12 42a12 12 0 0 1-6-6c20 4 84 4 107-1a10 10 0 0 1-7 7z"
        fill="#dfe8ee"
      />
    </svg>
  );
}

/** The sun with its glow, around the point it is placed at. */
export function Sun({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute grid size-34 -translate-1/2 place-items-center rounded-full bg-[radial-gradient(closest-side,rgb(255_243_207/0.95),rgb(255_243_207/0.45)_45%,transparent)] ${className}`}
    >
      <span className="size-9.5 rounded-full bg-[#fff6d8]" />
    </span>
  );
}

/** Scattered, but the same every time, so the server and the phone agree. */
const STARS = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 61 + 13) % 100,
  y: (i * 37 + 7) % 100,
  r: 0.6 + ((i * 7) % 10) / 11,
  opacity: 0.45 + ((i * 3) % 6) / 11,
}));

/** Stars over the stretch it is placed on. */
export function Stars({
  className = "",
  few,
}: {
  className?: string;
  /** Only a handful, for a short row; the number says which ones. */
  few?: number;
}) {
  const shown =
    few === undefined
      ? STARS
      : STARS.filter((_, index) => index % 5 === few % 5);
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
    >
      {shown.map((star) => (
        <circle
          key={star.x}
          cx={`${star.x}%`}
          cy={`${star.y}%`}
          r={star.r}
          fill="#fff"
          opacity={star.opacity}
        />
      ))}
    </svg>
  );
}

/**
 * The place they sleep in, at night. The pictures differ in height, so they
 * stand on the bottom edge of the box and a tall skyline rises out of it.
 * What is drawn under it takes over from its last color: `#4c54a3` for the
 * phone's picture, `#545fa9` for the wide one.
 */
export function NightLand({
  night,
  low = false,
  className = "",
}: {
  night: Night;
  /** Its towers fade into the dusk, for a day with nothing to rise behind. */
  low?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute flex h-66 items-end md:h-[max(16.5rem,20.3vw)] ${low ? "*:[mask-image:linear-gradient(transparent_38%,#000_72%)]" : ""} ${className}`}
    >
      <Image
        src={night.phone}
        alt=""
        unoptimized
        className="h-auto max-h-80 w-full object-cover object-bottom md:hidden"
      />
      <Image
        src={night.desk}
        alt=""
        unoptimized
        className="hidden h-auto min-h-full w-full object-cover object-bottom md:block"
      />
    </div>
  );
}
