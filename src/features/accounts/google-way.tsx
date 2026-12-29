"use client";

import { ActionButton } from "@/components/action-button";
import { useKnownSpaces } from "@/components/resume-link";
import { continueWithGoogle } from "./actions";
import { GoogleG } from "./google-g";

/**
 * Signing in on the start page. It brings along what this device started
 * without an account, so a first sign-in opens those trips and not an empty
 * household beside them. Trips opened by an invite are not theirs to bring.
 */
export function GoogleWay() {
  const own = useKnownSpaces().filter(({ invited }) => !invited);
  return (
    <ActionButton
      action={() => continueWithGoogle(own.map(({ key }) => key))}
      className=""
    >
      <GoogleG />
      Continue with Google
    </ActionButton>
  );
}
