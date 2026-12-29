"use client";

import type { ReactNode } from "react";

/**
 * A row that can be wider than the screen. The wheel of a plain mouse only
 * turns up and down, so here it moves the row along.
 */
export function SidewaysRow({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={className}
      onWheel={({ currentTarget, deltaX, deltaY }) => {
        if (Math.abs(deltaY) > Math.abs(deltaX)) {
          currentTarget.scrollLeft += deltaY;
        }
      }}
    >
      {children}
    </div>
  );
}
