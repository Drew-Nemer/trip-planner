import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { startSpace, startSpaceWith } from "@/features/spaces/actions";
import { getAccount, googleSignInOn } from "./queries";

/**
 * The start page's way in for someone new. Nothing is filled in here: one
 * tap makes their household, and the first-time steps ask the rest. Someone
 * signed in with trips already is done, so for them only the rarer thing is
 * left, a household of its own with somebody else.
 */
export async function StartPlanning() {
  const [account, google] = await Promise.all([getAccount(), googleSignInOn()]);

  if (account && account.spaces.length > 0) {
    return (
      <details className="card p-5">
        <summary className="cursor-pointer font-medium">
          Plan with someone else
        </summary>
        <p className="mt-2 mb-4 text-sm text-muted-foreground">
          Keeps trips with a friend or family apart from the ones above, with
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
      </details>
    );
  }

  // With Google above it, this is the second way in; otherwise the only one.
  const second = google && !account;
  return (
    <section>
      <ActionButton
        action={startSpace}
        className={`btn w-full ${second ? "btn-quiet" : "btn-primary"}`}
      >
        {second ? "Start without an account" : "Start planning"}
      </ActionButton>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {account
          ? "Your trips are saved to your Google account."
          : "A private link opens your trips. No sign-up."}
      </p>
    </section>
  );
}
