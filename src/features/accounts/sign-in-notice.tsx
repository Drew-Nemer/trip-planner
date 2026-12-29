"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SIGN_IN_FAILED, SIGNED_OUT } from "./sign-in";

function Notice() {
  if (!useSearchParams().has(SIGN_IN_FAILED)) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-clay">
      Signing in didn’t finish, so nothing changed. Your invite link works as
      before, and you can try again.
    </p>
  );
}

/** Says so when someone comes back from Google without having signed in. */
export function SignInNotice() {
  return (
    // The address is only known once the page is asked for.
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}

function SignedOut() {
  if (!useSearchParams().has(SIGNED_OUT)) return null;
  return (
    <output className="card block p-4">
      <span className="block font-semibold">You’re signed out</span>
      <span className="block text-sm text-muted-foreground">
        Your trips are safe. Sign in again to see them here, or open your
        private link.
      </span>
    </output>
  );
}

/** Greets someone who has just signed out, above everything else. */
export function SignedOutNotice() {
  return (
    <Suspense fallback={null}>
      <SignedOut />
    </Suspense>
  );
}
