/**
 * Where the list lies on the page: in the middle, clear of the bars, no wider
 * than reads well. It steps aside for a panel beside it, as the day list does:
 * `--aside` is set where that panel is styled.
 */
export const TODO_COLUMN =
  "relative left-[var(--aside,0px)] mx-auto w-full max-w-[44.5rem] px-5 pt-[calc(var(--frame-top)+1.25rem)] pb-[calc(var(--frame-bottom)+4.25rem)] transition-[left] duration-200 motion-reduce:transition-none md:pb-10";
