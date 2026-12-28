import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <h1 className="font-display text-3xl">That link doesn’t open anything</h1>
      <p className="text-muted-foreground">
        It may be missing a few characters, or the trip was deleted. Ask whoever
        shared it to send the link again.
      </p>
      <Link href="/" className="btn btn-quiet self-start">
        Go to the start page
      </Link>
    </main>
  );
}
