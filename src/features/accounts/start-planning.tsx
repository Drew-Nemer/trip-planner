import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { createSpace } from "@/features/spaces/actions";
import { getAccount } from "./queries";

function NewSpaceForm({ name }: { name?: string | null }) {
  return (
    <ActionForm
      action={createSpace}
      submitLabel="Create our space"
      className="space-y-4"
    >
      <Field label="Your first name">
        <input
          name="your_name"
          className="input"
          required
          maxLength={40}
          autoComplete="given-name"
          defaultValue={name ?? undefined}
        />
      </Field>
      <Field label="Travelling with" hint="optional">
        <input name="partner_name" className="input" maxLength={40} />
      </Field>
    </ActionForm>
  );
}

/**
 * The start page's form for a new household. Someone signed in with trips
 * already has nothing to fill in, so for them it is folded away.
 */
export async function StartPlanning() {
  const account = await getAccount();

  if (account && account.spaces.length > 0) {
    return (
      <details className="card p-5">
        <summary className="cursor-pointer font-medium">
          Plan with someone else
        </summary>
        <p className="mt-2 mb-4 text-sm text-muted-foreground">
          Makes a new space with its own trips and its own private link. The
          ones above stay as they are.
        </p>
        <NewSpaceForm name={account.name} />
      </details>
    );
  }

  return (
    <section className="card p-5">
      <h2 className="font-display text-xl">Start planning</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        {account
          ? "It is saved to your Google account, and you get a private link to share with whoever is coming along."
          : "No account needed. You get a private link to share with whoever is coming along."}
      </p>
      <NewSpaceForm name={account?.name} />
    </section>
  );
}
