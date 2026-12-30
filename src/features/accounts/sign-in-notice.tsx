"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { frost } from "@/components/kit/day/frost";
import { SIGN_IN_FAILED, SIGNED_OUT } from "./sign-in";

/** Whether someone just came back from Google without having signed in. */
export const useSignInFailed = () => useSearchParams().has(SIGN_IN_FAILED);

function Notice() {
  if (!useSignInFailed()) return null;
  return (
    <p
      role="alert"
      className={`${frost("words")} mt-4 rounded-2xl px-4 py-3 text-sm font-semibold text-clay`}
    >
      Signing in didn’t finish. Everything you entered is still here.
    </p>
  );
}

/**
 * Says so when someone comes back from Google without having signed in. The
 * button that signs in belongs right below, and then reads "Try again".
 */
export function SignInNotice() {
  return (
    // The address is only known once the page is asked for.
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}

/** What a button that signs in says, until it did not finish. */
export function OrTryAgain({ children }: { children: ReactNode }) {
  return useSignInFailed() ? "Try again" : children;
}

function SignedOut() {
  if (!useSearchParams().has(SIGNED_OUT)) return null;
  return (
    <output className={`${frost("words")} mb-4 block rounded-2xl px-4 py-3`}>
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
