import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/action-button";
import { routes } from "@/lib/routes";
import { continueWithGoogle, signOut } from "./actions";
import { getAccount, googleSignInOn } from "./queries";
import { SignInNotice } from "./sign-in-notice";

/**
 * The start page's way back in. Signed in, it lists the spaces saved to the
 * account. Otherwise it shows `children` (the link remembered on this
 * device) and, once Google sign-in is set up, the button to sign in.
 */
export async function AccountPanel({ children }: { children: ReactNode }) {
  const account = await getAccount();

  if (account) {
    return (
      <section>
        <h2 className="font-display text-xl">Your trips</h2>
        {account.spaces.length === 0 ? (
          <>
            <p className="mt-2 font-medium">No saved trips yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Trips you save to this account show up here. Paste your invite
              link below and choose “Save to my Google account”, or start
              planning below.
            </p>
          </>
        ) : (
          <ul className="mt-3 space-y-2">
            {account.spaces.map((space) => (
              <li key={space.access_key}>
                <Link
                  href={routes.space(space.access_key)}
                  className="card flex items-center justify-between gap-3 p-4 font-medium hover:border-pine/40"
                >
                  {space.name}
                  <ArrowRight className="size-5 shrink-0 text-pine" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span>
            Signed in as{" "}
            <span className="as-typed break-all">{account.email}</span>
          </span>
          <ActionButton
            action={signOut}
            className="cursor-pointer font-medium underline underline-offset-2"
          >
            Sign out
          </ActionButton>
        </p>
      </section>
    );
  }

  const google = await googleSignInOn();
  return (
    <>
      {children}
      {google && (
        <section>
          <ActionButton
            action={continueWithGoogle}
            className="btn btn-primary w-full"
          >
            Continue with Google
          </ActionButton>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            No name or password to fill in. Your trips are there on any device.
          </p>
          <SignInNotice />
        </section>
      )}
    </>
  );
}
