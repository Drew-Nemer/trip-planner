"use client";

import "./globals.css";
import { PageTrouble } from "@/features/support/page-trouble";

/** For a fault in the outermost layout, so it has to bring its own page. */
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <title>This page didn’t load</title>
        <PageTrouble {...props} />
      </body>
    </html>
  );
}
