import { Check } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { MENU_ROW } from "@/components/kit/menu-style";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

/** One line of a closet menu, with a tick by what shows now. */
export function MenuChoice({
  icon: Icon,
  count = 0,
  on,
  onSelect,
  children,
}: {
  icon?: ComponentType<{ "aria-hidden": true }>;
  /** How many pieces it holds. */
  count?: number;
  on: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenuItem className={MENU_ROW} onSelect={onSelect}>
      {Icon && <Icon aria-hidden />}
      <span className="flex-1">{children}</span>
      {on ? (
        <Check aria-label="Showing now" />
      ) : (
        <span className="text-muted-foreground tabular-nums">
          {count || ""}
        </span>
      )}
    </DropdownMenuItem>
  );
}
