import { frost } from "@/components/kit/day";
import { ProfileLayout } from "@/features/profile/profile-layout";
import { OutlineMark } from "@/features/support/underway";
import { cn } from "@/lib/utils";

/** The profile while it loads: the same places, still empty. */
export default function Loading() {
  return (
    <ProfileLayout
      strip={
        <header
          className={cn(
            frost("strip"),
            "fixed inset-x-2.5 top-[calc(0.625rem+var(--safe-top))] z-20 flex min-h-14 items-center rounded-[1.25rem] pl-13.5 md:inset-x-3 md:top-[calc(0.75rem+var(--safe-top))] md:min-h-15 md:rounded-[1.375rem] md:pl-14.5",
          )}
        >
          <h1 className="font-display text-2xl leading-7">Profile</h1>
        </header>
      }
      people={
        <div className="h-[calc(36dvh+2.25rem)] sm:h-[calc(46dvh+2.25rem)] lg:h-dvh" />
      }
    >
      <OutlineMark />
      <div className="animate-pulse space-y-5 py-5">
        {["bags", "pets"].map((part) => (
          <div key={part} className="flex gap-4">
            <span className="size-20 rounded-2xl bg-line" />
            <span className="size-20 rounded-2xl bg-line/70" />
          </div>
        ))}
        <div className="h-4 w-2/5 rounded bg-line" />
        <div className="h-4 w-1/3 rounded bg-line/70" />
      </div>
    </ProfileLayout>
  );
}
