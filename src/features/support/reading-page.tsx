import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { frost } from "@/components/kit/day";
import { SceneryPicture } from "@/features/pictures/scenery-picture";

/**
 * A page that is only words, such as "About": its title on the sky, the words
 * on one frosted sheet over the mountains, and one way back.
 */
export function ReadingPage({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-[calc(0.75rem+var(--safe-top))] pb-16">
      <SceneryPicture
        scene="mountains"
        className="fixed inset-0 -z-1 h-lvh w-full"
      />
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold"
      >
        <ArrowLeft className="size-4" aria-hidden /> Start page
      </Link>
      <h1 className="title-page mt-2 text-[2.125rem]/[2.375rem]">{title}</h1>
      <p className="mt-1 font-semibold text-pretty">{lead}</p>
      <div className={`${frost("open")} mt-5 space-y-8 rounded-3xl px-5 py-6`}>
        {children}
      </div>
    </main>
  );
}

export function ReadingSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="title-page text-2xl">{title}</h2>
      <div className="mt-2 space-y-3 text-pretty">{children}</div>
    </section>
  );
}

/** A link out of the app, which opens beside it. */
export function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-4"
    >
      {children}
    </a>
  );
}
