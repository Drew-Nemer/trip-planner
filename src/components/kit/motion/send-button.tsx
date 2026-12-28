"use client";

import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./motion.module.css";

type Phase = "idle" | "flying" | "sent" | "back";

/** How long the plane takes to leave. A fast answer still waits for it. */
const FLIGHT_MS = 380;

/**
 * A send button whose paper plane takes off when it is pressed. It says
 * "Sent" with a check only once the sending really worked: if `onSend`
 * fails, or answers `false` (the share sheet was closed without sending),
 * the plane comes back and the button is ready again.
 *
 * `onSend` is called at once, inside the press, so the phone's share sheet
 * is allowed to open.
 */
export function SendButton({
  onSend,
  label = "Send",
  sendingLabel = "Sending",
  sentLabel = "Sent",
  notSentLabel = "Not sent",
  className = "btn btn-primary",
  sentClassName = "btn btn-brand",
  resetAfter = 2600,
}: {
  onSend: () => Promise<boolean | undefined> | Promise<void>;
  label?: string;
  sendingLabel?: string;
  sentLabel?: string;
  /** Read out, not shown, when the sending did not happen. */
  notSentLabel?: string;
  className?: string;
  /** The button's look once it has sent. Teal says done. */
  sentClassName?: string;
  /** Milliseconds until "Sent" turns back into the button. 0 keeps it. */
  resetAfter?: number;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const timer = useRef<number | undefined>(undefined);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  async function send() {
    if (phase === "flying") return;
    window.clearTimeout(timer.current);
    setPhase("flying");
    const flight = new Promise((done) => window.setTimeout(done, FLIGHT_MS));
    let sent = true;
    try {
      sent = (await onSend()) !== false;
    } catch {
      sent = false;
    }
    await flight;
    if (!here.current) return;
    setPhase(sent ? "sent" : "back");
    if (sent && resetAfter > 0) {
      timer.current = window.setTimeout(() => setPhase("idle"), resetAfter);
    }
  }

  const resting = phase === "idle" || phase === "back";
  return (
    <>
      <button
        type="button"
        className={phase === "sent" ? sentClassName : className}
        aria-disabled={phase === "flying"}
        onClick={send}
      >
        <span className={styles.sendIcon} aria-hidden="true">
          <Send className={cn(styles.sendPlane, "size-4")} data-state={phase} />
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn(styles.sendCheck, "size-4")}
            data-state={phase}
          >
            <path pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span className={styles.sendWords}>
          <span aria-hidden={!resting}>{label}</span>
          <span aria-hidden={phase !== "flying"}>{sendingLabel}</span>
          <span aria-hidden={phase !== "sent"}>{sentLabel}</span>
        </span>
      </button>
      <output className="sr-only">
        {phase === "sent" ? sentLabel : phase === "back" ? notSentLabel : ""}
      </output>
    </>
  );
}
