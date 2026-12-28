"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <h1 className="font-display text-3xl">Something went wrong</h1>
      <p className="text-muted-foreground">
        Your trip is safe. This is usually a brief connection problem.
      </p>
      <button
        type="button"
        className="btn btn-primary self-start"
        onClick={reset}
      >
        Try again
      </button>
    </main>
  );
}
