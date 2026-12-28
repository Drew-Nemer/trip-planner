"use client";

import { type CSSProperties, type ReactNode, useRef, useState } from "react";

/** How long a finger rests on a thing, in milliseconds, and how still. */
const HOLD = 380;
const STILL = 10;

/**
 * Rest a finger on a thing and let go, or right-click it, to change it. It is
 * a shortcut: a tap on the same thing's name in the list does it too.
 */
export function HoldToEdit({
  onEdit,
  className,
  style,
  children,
}: {
  onEdit: () => void;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const justHeld = useRef(false);
  const [pressed, setPressed] = useState(false);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only listens around the button inside it
    <span
      className={className}
      style={style}
      data-thing
      data-pressed={pressed || undefined}
      onPointerDownCapture={(event) => {
        setPressed(true);
        press.current =
          event.pointerType === "mouse"
            ? null
            : { x: event.clientX, y: event.clientY, at: event.timeStamp };
      }}
      onPointerMoveCapture={({ clientX, clientY }) => {
        const from = press.current;
        if (from && Math.hypot(clientX - from.x, clientY - from.y) > STILL) {
          press.current = null;
        }
      }}
      onPointerCancelCapture={() => {
        setPressed(false);
        press.current = null;
      }}
      onPointerUpCapture={(event) => {
        setPressed(false);
        const from = press.current;
        press.current = null;
        if (!from || event.timeStamp - from.at < HOLD) return;
        // The click that ends a hold is not a tap.
        justHeld.current = true;
        setTimeout(() => {
          justHeld.current = false;
          onEdit();
        }, 60);
      }}
      onClickCapture={(event) => {
        if (!justHeld.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        // A finger held down also asks for the menu; that one waits for the
        // finger to lift.
        if (!press.current) onEdit();
      }}
    >
      {children}
    </span>
  );
}
