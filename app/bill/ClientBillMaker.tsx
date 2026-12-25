"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { InitialDoc } from "./BillMaker";

// The bill maker uses today's date and browser-only APIs (print, file upload),
// so render it only in the browser.
const BillMaker = dynamic(() => import("./BillMaker"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-foreground/60">Loading…</p>,
});

// Next.js keeps a page's state when you navigate away (cacheComponents), so the form must be reset by key:
// - new bill: blank after each save; an unsaved draft is kept.
// - edit/convert: reloaded from the saved document each time it is opened.
export default function ClientBillMaker({ initial }: { initial?: InitialDoc }) {
  const { bfcacheId } = useRouter();
  const [savedCount, setSavedCount] = useState(0);
  return (
    <BillMaker
      key={initial ? bfcacheId : savedCount}
      initial={initial}
      onSavedAndLeft={() => setSavedCount((n) => n + 1)}
    />
  );
}
