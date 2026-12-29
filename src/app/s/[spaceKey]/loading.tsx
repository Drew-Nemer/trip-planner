export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))]">
      <div className="glass -mx-2.5 mb-5 h-14 rounded-[1.25rem]" />
      <div className="h-28 animate-pulse rounded-2xl bg-line/70" />
    </main>
  );
}
