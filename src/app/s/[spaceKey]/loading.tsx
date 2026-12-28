export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 animate-pulse space-y-4 px-5 py-8">
      <div className="h-4 w-24 rounded bg-line" />
      <div className="h-9 w-2/3 rounded bg-line" />
      <div className="h-28 rounded-2xl bg-line/70" />
      <div className="h-28 rounded-2xl bg-line/70" />
    </main>
  );
}
