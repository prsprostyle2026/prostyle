import type { AuctionState } from "@/lib/auction";

type Check = { ok: boolean; text: string };

// What to sort out before the auction starts. Only a guide: nothing here stops it.
export default function ReadyCheck({ s, pendingPlayers }: { s: AuctionState; pendingPlayers: number }) {
  const { minSquad } = s.settings;
  const [teams, players] = [s.teams.length, s.players.length];
  const need = teams * minSquad;
  const noPhone = s.teams.filter((t) => !t.ownerPhone);
  const cantStart = s.players.filter((p) => p.status !== "sold" && s.teams.length > 0 && s.teams.every((t) => p.basePrice > t.maxBid));
  const names = (list: { name: string }[]) => list.slice(0, 4).map((x) => x.name).join(", ") + (list.length > 4 ? ` and ${list.length - 4} more` : "");
  const checks: Check[] = [
    teams >= 2 ? { ok: true, text: `${teams} teams added.` } : { ok: false, text: "Add at least two teams, under Auction setup." },
    players >= need
      ? { ok: true, text: `${players} confirmed players, enough for ${teams} teams of at least ${minSquad}.` }
      : { ok: false, text: `${players} confirmed players, but ${teams} teams of at least ${minSquad} need ${need}. Confirm more players, or lower "Fewest players" under Auction setup.` },
    pendingPlayers === 0
      ? { ok: true, text: "No registrations are waiting to be confirmed." }
      : { ok: false, text: `${pendingPlayers} ${pendingPlayers === 1 ? "registration is" : "registrations are"} still pending. Those players aren't in the auction until they're confirmed.` },
    ...(cantStart.length ? [{ ok: false, text: `No team can afford the base price of ${names(cantStart)}. Lower the base price or raise the purse.` }] : []),
    ...(s.ownerBids && noPhone.length ? [{ ok: false, text: `No owner mobile number for ${names(noPhone)}, to send the bidding link to.` }] : []),
  ];
  const todo = checks.filter((c) => !c.ok).length;
  return (
    <section aria-label="Ready check" className="mt-6 rounded-2xl border border-foreground/10 p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-bold">{todo ? `Before you start: ${todo} ${todo === 1 ? "thing" : "things"} to check` : "Ready to start"}</h2>
      <ul className="mt-2 space-y-1.5 text-sm">
        {checks.map((c) => (
          <li key={c.text} className="flex gap-2">
            <span aria-hidden="true" className={`font-black ${c.ok ? "text-green-700 dark:text-green-400" : "text-danger"}`}>{c.ok ? "✓" : "!"}</span>
            <span className={c.ok ? "text-foreground/70" : "font-semibold"}>{c.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-foreground/60">
        On the day: sign in again shortly before you start (a sign-in lasts 12 hours), keep the laptop plugged in, and open the big screen on the projector.
      </p>
    </section>
  );
}
