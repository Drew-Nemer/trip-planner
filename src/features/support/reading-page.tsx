import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** A page that is only words, such as "About": one column, one way back. */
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
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(1rem+var(--safe-top))] pb-16">
      <Link
        href="/"
        className="-ml-1 inline-flex min-h-11 items-center gap-1.5 font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden /> Start page
      </Link>
      <h1 className="mt-3 font-display text-4xl">{title}</h1>
      <p className="mt-2 text-lg text-pretty text-muted-foreground">{lead}</p>
      <div className="mt-8 space-y-8">{children}</div>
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
      <h2 className="font-display text-2xl">{title}</h2>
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
