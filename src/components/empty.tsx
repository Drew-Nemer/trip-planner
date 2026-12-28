import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * What a list or screen shows while it has nothing in it. One pattern
 * everywhere: the area's icon, "No plans yet" (never "nothing" or "none"),
 * a line on what goes here, and the one action that adds the first.
 * Where the add box is right there, say so in the line and leave `action` out.
 */
export function Empty({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  /** "No plans yet": no, the things, yet. */
  title: string;
  /** One line on what goes here or how to add it. */
  children?: ReactNode;
  /** The single way to add the first one: a button or a link. */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-5 py-7 text-center">
      <Icon className="size-7 text-muted-foreground" aria-hidden />
      <p className="font-semibold">{title}</p>
      {children && (
        <p className="max-w-xs text-sm text-balance text-muted-foreground">
          {children}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
