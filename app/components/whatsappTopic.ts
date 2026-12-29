"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";

// What the visitor is looking at, e.g. "Design 07", so the floating WhatsApp button can mention it.
let topic: string | null = null;
const listeners = new Set<() => void>();

function setTopic(next: string | null) {
  if (topic === next) return;
  topic = next;
  listeners.forEach((l) => l());
}

export const useWhatsAppTopic = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => topic,
    () => null,
  );

// Sets the topic while `ref` fills a good part of the screen.
export function useTopicWhileVisible(ref: RefObject<Element | null>, what: string) {
  useEffect(() => {
    if (!ref.current) return;
    const seen = new IntersectionObserver(([e]) => setTopic(e.isIntersecting ? what : null), { rootMargin: "-35% 0px -35% 0px" });
    seen.observe(ref.current);
    return () => {
      seen.disconnect();
      setTopic(null);
    };
  }, [ref, what]);
}

// Sets the topic for a whole page.
export function WhatsAppTopic({ what }: { what: string }) {
  useEffect(() => {
    setTopic(what);
    return () => setTopic(null);
  }, [what]);
  return null;
}
