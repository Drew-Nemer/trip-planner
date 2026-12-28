export default function Loading() {
  return (
    <main
      className="mx-auto w-full max-w-2xl flex-1 px-5 pt-16"
      aria-busy="true"
    >
      <div className="h-[45dvh] min-h-64 animate-pulse rounded-2xl bg-line/40" />
    </main>
  );
}
