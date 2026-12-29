import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The button around a `StandingTile`: wide enough for a name of two words. */
export const TILE_BUTTON =
  "press flex h-full w-24 cursor-pointer flex-col items-center rounded-2xl px-1 pt-1 pb-1.5 text-center hover:bg-accent";

/**
 * A thing of the household as its picture, standing on one line with the
 * others, with its name under it. What the picture shows is not said again.
 */
export function StandingTile({
  picture,
  name,
  detail,
  faded = false,
}: {
  picture: ReactNode;
  name: string;
  /** What the picture can't show, such as whose it is. */
  detail?: string | null;
  /** For what is not there yet, or switched off. */
  faded?: boolean;
}) {
  return (
    <>
      <span
        className={cn(
          "flex h-20 items-end justify-center drop-shadow-[0_5px_4px_rgb(34_58_74/0.28)]",
          faded && "opacity-45 grayscale",
        )}
      >
        {picture}
      </span>
      <span className="as-typed mt-2 line-clamp-2 w-full text-[13px] leading-4 font-bold break-words">
        {/* "Carry-on" moves to the next line whole; only a word too long for
            a line of its own is split. */}
        {name.split(" ").map((word, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: words can repeat, and they never change places
          <Fragment key={at}>
            {at > 0 && " "}
            <span className="inline-block max-w-full">{word}</span>
          </Fragment>
        ))}
      </span>
      {detail && (
        <span className="as-typed w-full truncate text-xs leading-4 text-muted-foreground">
          {detail}
        </span>
      )}
    </>
  );
}
