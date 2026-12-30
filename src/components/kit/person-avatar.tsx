import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const SIZE = {
  sm: "size-6 text-[11px]",
  md: "size-8 text-sm",
  lg: "size-11 text-base",
} as const;

/**
 * Who something belongs to, as a round face. The face itself is drawn by
 * the figure code and passed in as `children`. Until a person has one, the
 * frame shows their initial on their own color.
 *
 * On a row it stands in for the words "Maya's", so it carries the name for
 * screen readers. Where there is room, a tag with the name reads faster.
 */
export function PersonAvatar({
  name,
  tint = "tint-stone-500",
  size = "md",
  children,
  className,
}: {
  name: string;
  /** The person's color as a `tint-…` class. */
  tint?: string;
  size?: keyof typeof SIZE;
  /** The drawn face, once the avatar editor provides one. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Avatar
      role="img"
      aria-label={name}
      className={cn(SIZE[size], tint, className)}
    >
      {children ?? (
        <AvatarFallback
          aria-hidden
          className="icon-tile text-[length:inherit] font-bold"
        >
          {name.trim().charAt(0).toUpperCase() || "?"}
        </AvatarFallback>
      )}
    </Avatar>
  );
}
