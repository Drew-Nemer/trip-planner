/** The profile's outline while it loads: a title, the faces, one person. */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 animate-pulse px-5 pt-[calc(1rem+var(--safe-top))] pb-16 sm:pt-[calc(1.5rem+var(--safe-top))]">
      <div className="h-9 w-24 rounded-full bg-line/70" />
      <div className="mt-4 h-4 w-32 rounded bg-line" />
      <div className="mt-2 h-10 w-40 rounded bg-line" />
      <div className="mt-9 flex gap-4">
        <div className="size-14 rounded-full bg-line/70" />
        <div className="size-14 rounded-full bg-line/70" />
      </div>
      <div className="mt-8 flex gap-4">
        <div className="h-52 w-24 rounded-2xl bg-line/70" />
        <div className="flex-1 space-y-3">
          <div className="h-7 w-1/2 rounded bg-line" />
          <div className="h-4 w-2/3 rounded bg-line/70" />
        </div>
      </div>
    </main>
  );
}
