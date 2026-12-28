import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Sheet } from "@/components/sheet";

/**
 * The one button that adds, at the end of the title strip. It says what it
 * adds on this page, "+ Plan" or "+ Outfit", and opens the panel for it.
 */
export function AddButton({
  adds,
  title,
  children,
}: {
  /** One word, for a small screen: "Plan", "Outfit". */
  adds: string;
  /** The panel's title, and the button's own words on a wide screen. */
  title: string;
  children: ReactNode;
}) {
  return (
    <Sheet
      title={title}
      triggerLabel={title}
      triggerClassName="strip-tool strip-add"
      trigger={
        <>
          <Plus className="size-4.5" strokeWidth={2.6} aria-hidden />
          <span className="xl:hidden">{adds}</span>
          <span className="max-xl:hidden">{title}</span>
        </>
      }
    >
      {children}
    </Sheet>
  );
}
