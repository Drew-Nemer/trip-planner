import { Luggage } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { InviteLinkBox } from "@/components/invite-link-box";
import { ResumeLink } from "@/components/resume-link";
import { AccountPanel } from "@/features/accounts/account-panel";
import { SignedOutNotice } from "@/features/accounts/sign-in-notice";
import { StartPlanning } from "@/features/accounts/start-planning";
import { APP_NAME } from "@/lib/app";

export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-12">
      <SignedOutNotice />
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

      <Suspense fallback={<div className="card h-80" aria-hidden />}>
        <StartPlanning />
      </Suspense>

      <InviteLinkBox />

      <footer className="flex justify-center gap-5 text-sm text-muted-foreground">
        <Link href="/about" className="min-h-11 content-center">
          About
        </Link>
        <Link href="/privacy" className="min-h-11 content-center">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
