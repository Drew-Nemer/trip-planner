import { TripListShape } from "@/features/support/loading-shapes";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))]">
      <header className="glass -mx-2.5 mb-5 flex min-h-14 items-center rounded-[1.25rem] px-4">
        <h1 className="font-display text-2xl leading-7">Your trips</h1>
      </header>
      <TripListShape />
    </main>
  );
}
