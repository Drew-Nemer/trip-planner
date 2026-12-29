import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One question to a screen. The way past it is always the same word in the
 * same place, so nobody has to look for how to get on with it.
 */
export function StepFrame({
  title,
  about,
  skip,
  back,
  at,
  of,
  children,
}: {
  title: ReactNode;
  about?: ReactNode;
  /** Where "Skip" leads. */
  skip: string;
  /** Where the arrow leads, on every step but the first. */
  back?: string;
  /** This step's place among them, from 1. */
  at?: number;
  of?: number;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-[calc(0.75rem+var(--safe-top,0px))] pb-4">
      <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center">
        {back ? (
          <Link
            href={back}
            aria-label="Back"
            className="press -ml-2.5 grid size-11 place-items-center rounded-full hover:bg-secondary"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        ) : (
          <span />
        )}
        {at && of ? (
          <span
            role="img"
            aria-label={`Step ${at} of ${of}`}
            className="flex gap-1.5"
          >
            {Array.from({ length: of }, (_, index) => index + 1).map((step) => (
              <span
                key={step}
                className={cn(
                  "h-1.5 rounded-full transition-[width]",
                  step === at ? "w-6 bg-foreground" : "w-1.5",
                  step < at && "bg-brand",
                  step > at && "bg-foreground/20",
                )}
              />
            ))}
          </span>
        ) : (
          <span />
        )}
        <Link href={skip} className="tool -mr-2.5 justify-self-end">
          Skip
        </Link>
      </div>
      <h1 className="mt-4 font-display text-4xl leading-[1.05] text-balance wrap-anywhere">
        {title}
      </h1>
      {about && (
        <p className="mt-2 text-muted-foreground text-pretty">{about}</p>
      )}
      <div className="mt-6">{children}</div>
    </main>
  );
}
