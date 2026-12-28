"use client";

// `retry` fetches the page again. The older `reset` only redraws the failure.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <h1 className="font-display text-3xl">Something went wrong</h1>
      <p className="text-muted-foreground">
        Your trip is safe. This is usually a brief connection problem.
      </p>
      <button
        type="button"
        className="btn btn-primary self-start"
        onClick={retry}
      >
        Try again
      </button>
    </main>
  );
}
