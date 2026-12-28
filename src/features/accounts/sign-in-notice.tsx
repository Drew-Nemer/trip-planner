"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SIGN_IN_FAILED } from "./sign-in";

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
