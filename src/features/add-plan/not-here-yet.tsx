import { CloudOff } from "lucide-react";

/** Stands in the panel for a list whose code couldn't be fetched. */
export function NotHereYet({ onLeave }: { onLeave: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 p-1.5">
      <p className="as-typed flex items-start gap-2 text-[15px] leading-5 font-semibold text-pretty">
        <CloudOff className="size-5 shrink-0" strokeWidth={2.2} aria-hidden />
        No signal, so this can’t be shown yet. It comes by itself once you’re
        connected.
      </p>
      <button
        type="button"
        onClick={onLeave}
        className="press min-h-11 cursor-pointer rounded-2xl bg-secondary px-4 font-bold"
      >
        Back
      </button>
    </div>
  );
}
