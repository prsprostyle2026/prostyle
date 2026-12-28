import type { ReactNode } from "react";
import { telHref } from "@/lib/contact";
import { REG_STATUS_LABELS } from "@/lib/tournament-options";
import type { Registration, Team, Tournament } from "@/lib/tournaments";
import { EditTeam } from "./EditRegistration";
import RegistrationCard from "./RegistrationCard";

// A corporate team: company, contact, the team's payment and its players (collapsed).
// Staff and tournament logins pass the confirm/reject form as `children`.
export default function TeamCard({ team, t, players, n, children }: { team: Team; t: Tournament; players: Registration[]; n: number; children?: ReactNode }) {
  const badge = { pending: "bg-accent text-accent-foreground", confirmed: "bg-green-600 text-white", rejected: "bg-foreground/10 text-foreground/70" }[team.status];
  const captain = players.find((p) => p.isCaptain);
  return (
    <li className="rounded-2xl border border-foreground/10 bg-background p-4 shadow-sm">
      <div className="space-y-1 text-sm">
        <p className="text-base font-bold">
          <span className="text-foreground/40">{n}.</span> {team.teamName}
          <span className="font-semibold text-foreground/60"> · {team.companyName}</span>
          <span className={`ml-2 inline-block rounded-full px-2.5 py-0.5 align-middle text-xs font-bold ${badge}`}>{REG_STATUS_LABELS[team.status]}</span>
        </p>
        <p className="flex flex-wrap gap-x-3 gap-y-1">
          <span>
            <span className="text-foreground/60">Contact:</span> <span className="font-semibold">{team.contactName}</span>
          </span>
          <a href={telHref(team.contactPhone)} className="font-semibold text-accent-ink hover:underline">{team.contactPhone}</a>
          <a href={`https://wa.me/91${team.contactPhone}`} target="_blank" rel="noopener noreferrer" className="text-accent-ink hover:underline">WhatsApp</a>
          {team.contactEmail && <a href={`mailto:${team.contactEmail}`} className="break-all text-accent-ink hover:underline">{team.contactEmail}</a>}
        </p>
        <p>
          <span className="text-foreground/60">Players:</span> <span className="font-semibold">{players.length}</span>
          {captain && <><span className="text-foreground/40"> · </span><span className="text-foreground/60">Captain:</span> {captain.playerName}</>}
          <span className="text-foreground/40"> · </span>
          <span className="text-foreground/60">UTR:</span> <span className="select-all font-mono font-semibold">{team.paymentRef || "—"}</span>
          {team.paymentProofUrl && (
            <>
              <span className="text-foreground/40"> · </span>
              <a href={team.paymentProofUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink hover:underline">
                View payment screenshot{team.paymentProofIsPdf ? " (PDF)" : ""}
              </a>
            </>
          )}
        </p>
        <p className="text-xs text-foreground/60">
          Registered {team.createdAt}
          {team.updatedBy && ` · ${REG_STATUS_LABELS[team.status]} by ${team.updatedBy}, ${team.updatedAt}`}
        </p>
        {team.statusNote && <p className="text-xs"><span className="text-foreground/60">Note:</span> {team.statusNote}</p>}
      </div>
      <EditTeam team={team} paid={t.entryFee > 0} />
      {children}
      <details className="mt-3 rounded-lg border border-foreground/10">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold">Players, documents and photos ({players.length})</summary>
        <ul className="space-y-2 border-t border-foreground/10 p-2">
          {players.map((p, i) => (
            <RegistrationCard key={p.id} r={p} t={t} n={i + 1} inTeam />
          ))}
        </ul>
      </details>
    </li>
  );
}
