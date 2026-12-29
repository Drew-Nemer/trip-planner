import { X } from "lucide-react";

/** The cross of Help and of a note, the same as on the app's small panels. */
export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Close"
      className="press relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-[14px] bg-foreground/6 before:absolute before:-inset-0.5 hover:bg-foreground/10"
      onClick={onClick}
    >
      <X className="size-5" strokeWidth={2.4} aria-hidden />
    </button>
  );
}
