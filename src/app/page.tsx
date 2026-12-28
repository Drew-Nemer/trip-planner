import { Luggage } from "lucide-react";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { InviteLinkBox } from "@/components/invite-link-box";
import { ResumeLink } from "@/components/resume-link";
import { AccountPanel } from "@/features/accounts/account-panel";
import { createSpace } from "@/features/spaces/actions";
import { APP_NAME } from "@/lib/app";

export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-12">
      <header>
        <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-pine text-white">
          <Luggage className="size-6" />
        </span>
        <p className="eyebrow">{APP_NAME}</p>
        <h1 className="mt-2 font-display text-4xl leading-tight">
          Plan the trip.
          <br />
          Skip the busywork.
        </h1>
        <p className="mt-3 text-muted-foreground">
          Jot down what to pack and what to do in whatever order it comes to
          you. It gets sorted, timed and shared for you.
        </p>
      </header>

      {/* Who is signed in is only known once the page is asked for. */}
      <Suspense fallback={<ResumeLink />}>
        <AccountPanel>
          <ResumeLink />
        </AccountPanel>
      </Suspense>

      <section className="card p-5">
        <h2 className="font-display text-xl">Start planning</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          No account needed. You get a private link to share with whoever is
          coming along.
        </p>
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
            />
          </Field>
          <Field label="Travelling with" hint="optional">
            <input name="partner_name" className="input" maxLength={40} />
          </Field>
        </ActionForm>
      </section>

      <InviteLinkBox />
    </main>
  );
}
