"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SIGN_IN_FAILED, SIGNED_OUT } from "./sign-in";

function Notice() {
  const asked = useSearchParams();
  if (asked.has(SIGNED_OUT)) {
    return (
      <output className="mt-2 block text-center text-sm font-medium">
        You’re signed out on this device. Your trips are still saved.
      </output>
    );
  }
  if (!asked.has(SIGN_IN_FAILED)) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-clay">
      Signing in didn’t finish, so nothing changed. Your invite link works as
      before, and you can try again.
    </p>
  );
}

/** Says how signing in or out went, when that is what led here. */
export function SignInNotice() {
  return (
    // The address is only known once the page is asked for.
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}
