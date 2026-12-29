"use client";

import { useEffect } from "react";

// Shown when a page breaks unexpectedly.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="flex min-h-[60vh] flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-black">Something went wrong</h1>
      <p className="max-w-md text-foreground/70">Anything already saved is safe. Check your connection and try again.</p>
      <div className="flex gap-3">
        <button type="button" onClick={() => retry()} className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">Try again</button>
        <button type="button" onClick={() => window.location.reload()} className="rounded-lg border border-foreground/20 px-5 py-2.5 text-sm font-semibold hover:bg-foreground/5">Reload the page</button>
      </div>
    </main>
  );
}
