"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countedPath, type HitEvent } from "@/lib/visit-options";

// Counts visits, pages opened, and taps on "Get a quote", WhatsApp and phone links. No cookies, and nothing
// that identifies the visitor. Staff see the totals at /reports/visitors.
let lastPath = "";

function send(event: HitEvent) {
  const path = countedPath(window.location.pathname);
  if (path) navigator.sendBeacon?.("/hit", JSON.stringify({ event, path }));
}

// The first page of this page load counts as a visit, unless it's a reload or came from our own site.
function isArrival() {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === "navigate" && !document.referrer.startsWith(window.location.origin);
}

export default function VisitCounter() {
  const pathname = usePathname();

  useEffect(() => {
    if (lastPath === pathname) return;
    if (!lastPath && isArrival()) send("visit");
    lastPath = pathname;
    send("view");
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.("a")?.getAttribute("href") ?? "";
      if (href.startsWith("https://wa.me/")) send("whatsapp");
      else if (href.startsWith("tel:")) send("call");
      else if (href.endsWith("#enquire")) send("quote");
    };
    // Before the link is followed, so the page is still the one it was tapped on.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
