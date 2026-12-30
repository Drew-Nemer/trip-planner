"use client";

import { ActionButton } from "@/components/action-button";
import { useKnownSpaces } from "@/components/resume-link";
import { continueWithGoogle } from "./actions";
import { GoogleG } from "./google-g";
import { useSignInFailed } from "./sign-in-notice";

/**
 * Signing in on the start page. It brings along what this device started
 * without an account, so a first sign-in opens those trips and not an empty
 * household beside them. Trips opened by an invite are not theirs to bring.
 *
 * It has two places, and `again` is the first of all: there it stands only
 * when signing in did not finish, and then nowhere else.
 */
export function GoogleWay({ again = false }: { again?: boolean }) {
  const own = useKnownSpaces().filter(({ invited }) => !invited);
  if (useSignInFailed() !== again) return null;
  return (
    <ActionButton
      action={() => continueWithGoogle(own.map(({ key }) => key))}
      className=""
    >
      <GoogleG />
      {again ? "Try again" : "Continue with Google"}
    </ActionButton>
  );
}
