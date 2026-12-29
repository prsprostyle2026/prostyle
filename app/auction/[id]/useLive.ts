"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { AuctionState } from "@/lib/auction";

// The auction as it is now: asks the server again every `ms`, and uses `initial` when the page itself has
// newer figures (after one of the auctioneer's own actions). "closed" means it isn't shared any more.
export function useLive(initial: AuctionState, url: string, ms: number) {
  const [polled, setPolled] = useState(initial);
  const [status, setStatus] = useState<"ok" | "offline" | "closed">("ok");
  const [offset, setOffset] = useState<number | null>(null); // server clock minus this device's clock
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    let stop = false;
    let busy = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (busy) return;
      busy = true;
      if (!document.hidden) {
        try {
          const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
          const next = res.ok ? ((await res.json()) as AuctionState) : null;
          if (stop) return;
          if (next) {
            setPolled((old) => (next.now >= old.now ? next : old));
            setOffset(next.now - Date.now());
          }
          setStatus(next ? "ok" : res.status === 404 ? "closed" : "offline");
        } catch {
          if (!stop) setStatus("offline");
        }
      }
      busy = false;
      if (!stop) timer = setTimeout(tick, ms);
    };
    // A phone that was locked catches up as soon as it's opened.
    const wake = () => {
      if (document.hidden || busy) return;
      clearTimeout(timer);
      tick();
    };
    tick();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [url, ms, asked]);

  return { s: initial.now > polled.now ? initial : polled, status, offset, reload: () => setAsked((n) => n + 1) };
}

// Seconds left on the bid clock, or null when there isn't one running.
export function useSecondsLeft(s: AuctionState, offset: number | null) {
  const [t, setT] = useState<number | null>(null);
  const running = s.currentId !== null && s.settings.timer > 0 && s.timerFrom !== null && offset !== null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setT(Date.now()), 200);
    return () => clearInterval(id);
  }, [running]);
  if (!running || t === null) return null;
  return Math.min(s.settings.timer, Math.max(0, s.settings.timer - (t + offset - s.timerFrom!) / 1000));
}

// Keeps the screen from dimming or locking while the page is open. Browsers without it carry on as usual.
export function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const hold = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (gone) lock.release().catch(() => {});
      } catch {
        // Not supported, or low battery.
      }
    };
    hold();
    document.addEventListener("visibilitychange", hold); // it's let go whenever the page is hidden
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      lock?.release().catch(() => {});
    };
  }, []);
}

// Keyboard shortcuts for the auctioneer. Ignored while typing, with a team view open, or with Ctrl/Alt held.
export function useKeys(onKey: (key: string) => void) {
  const handle = useEffectEvent(onKey);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select") || document.querySelector("[role=dialog]")) return;
      handle(e.key.toLowerCase());
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
}
