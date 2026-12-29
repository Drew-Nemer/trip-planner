import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { ResumeLinks } from "@/components/resume-link";
import { Sheet } from "@/components/sheet";
import { startSpaceWith } from "@/features/spaces/actions";
import { routes } from "@/lib/routes";
import { continueWithGoogle, signOut } from "./actions";
import { GoogleG } from "./google-g";
import { InviteLine } from "./invite-line";
import { type Account, getAccount, googleSignInOn } from "./queries";
import { SignInNotice } from "./sign-in-notice";
import styles from "./start.module.css";
import { StartPlanning } from "./start-planning";

/**
 * The ways into the app, the likeliest first, which gets the black button:
 * the trips opened on this device, or else signing in with Google, or
 * without it a fresh start. Nothing is filled in here: one tap makes a
 * household, and the first-time steps ask the rest.
 */
export async function StartWays() {
  const [account, google] = await Promise.all([getAccount(), googleSignInOn()]);
  if (account) return <SignedIn account={account} />;
  return (
    <>
      <SignInNotice />
      <div className={styles.ways}>
        <ResumeLinks />
        {google && (
          <ActionButton action={continueWithGoogle} className="">
            <GoogleG />
            Continue with Google
          </ActionButton>
        )}
        <StartPlanning>
          {google ? "Start without an account" : "Start planning"}
        </StartPlanning>
        <InviteLine />
      </div>
    </>
  );
}

/** Their saved trips. Without any yet, the same fresh start as everyone. */
function SignedIn({ account }: { account: Account }) {
  return (
    <>
      <div className={styles.ways}>
        {account.spaces.map((space) => (
          <Link key={space.access_key} href={routes.space(space.access_key)}>
            <span className="as-typed truncate">{space.name}</span>
          </Link>
        ))}
        {/* What this device opened without the account isn't lost either. */}
        <ResumeLinks except={account.spaces.map((space) => space.access_key)} />
        {account.spaces.length === 0 ? (
          <StartPlanning>Start planning</StartPlanning>
        ) : (
          <Sheet
            title="Plan with someone else"
            triggerLabel="Plan with someone else"
            triggerClassName=""
            trigger="Plan with someone else"
          >
            <p className="mb-4 text-muted-foreground">
              Keeps trips with a friend or family apart from your own, with
              their own private link.
            </p>
            <ActionForm
              action={startSpaceWith}
              submitLabel="Start"
              className="space-y-4"
            >
              <Field label="Who with?">
                <input
                  name="name"
                  className="input"
                  required
                  maxLength={40}
                  placeholder="Their first name"
                  autoComplete="off"
                />
              </Field>
            </ActionForm>
          </Sheet>
        )}
        <InviteLine />
      </div>
      <p className={styles.small}>
        <span className="content-center">
          Signed in as{" "}
          <span className="as-typed break-all">{account.email}</span>
        </span>
        <ActionButton
          action={signOut}
          className="min-h-11 cursor-pointer font-bold underline underline-offset-4"
        >
          Sign out
        </ActionButton>
      </p>
    </>
  );
}
