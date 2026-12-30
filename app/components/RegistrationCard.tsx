import type { ReactNode } from "react";
import { telHref } from "@/lib/contact";
import { REG_STATUS_LABELS } from "@/lib/tournament-options";
import type { Registration, Tournament } from "@/lib/tournaments";
import { EditRegistration } from "./EditRegistration";

// One player's registration: photo, contact, cricket profile, payment and documents.
// Staff and tournament logins pass the confirm/reject form as children.
// `inTeam`: shown inside its corporate team's card, so the team and payment aren't repeated.
export default function RegistrationCard({ r, t, n, inTeam = false, children }: { r: Registration; t: Tournament; n: number; inTeam?: boolean; children?: ReactNode }) {
  const badge = { pending: "bg-accent text-accent-foreground", confirmed: "bg-green-600 text-white", rejected: "bg-foreground/10 text-foreground/70" }[r.status];
  return (
    <li className="rounded-2xl border border-foreground/10 bg-background p-4 shadow-sm">
      <div className="flex flex-wrap items-start gap-4">
        <a href={r.photoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Open photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
          <img src={r.photoUrl} alt={`Photo of ${r.playerName}`} loading="lazy" className="h-20 w-20 rounded-lg object-cover ring-1 ring-foreground/10" />
        </a>
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <p className="text-base font-bold">
            {r.regNo !== null ? (
              <span className="mr-1.5 inline-block rounded-md bg-foreground px-1.5 py-0.5 align-middle text-xs font-black tabular-nums text-background" title="Registration number">
                #{r.regNo}
              </span>
            ) : (
              <span className="text-foreground/40">{n}. </span>
            )}
            {r.playerName}
            {r.isCaptain && <span className="ml-2 inline-block rounded-full bg-gold-soft px-2.5 py-0.5 align-middle text-xs font-bold text-gold-dark">Captain</span>}
            {!inTeam && <span className={`ml-2 inline-block rounded-full px-2.5 py-0.5 align-middle text-xs font-bold ${badge}`}>{REG_STATUS_LABELS[r.status]}</span>}
          </p>
          {r.teamId && (
            <p className="text-foreground/80">
              {!inTeam && <><span className="font-semibold">{r.teamName}</span> <span className="text-foreground/60">({r.companyName})</span><span className="text-foreground/40"> · </span></>}
              <span className="text-foreground/60">Employee ID:</span> <span className="select-all font-mono font-semibold">{r.employeeId}</span>
            </p>
          )}
          <p className="flex flex-wrap gap-x-3 gap-y-1">
            {r.phone ? (
              <>
                <a href={telHref(r.phone)} className="font-semibold text-accent-ink hover:underline">{r.phone}</a>
                <a href={`https://wa.me/91${r.phone}`} target="_blank" rel="noopener noreferrer" className="text-accent-ink hover:underline">WhatsApp</a>
              </>
            ) : (
              <span className="text-foreground/60">No mobile number</span>
            )}
            {r.email && <a href={`mailto:${r.email}`} className="break-all text-accent-ink hover:underline">{r.email}</a>}
          </p>
          {r.playerRole && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="rounded bg-gold-soft px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-gold-dark">{r.playerRole}</span>
              {r.battingStyle && <span>{r.battingStyle}</span>}
              {r.bowlingStyle && <><span className="text-foreground/40">·</span><span>{r.bowlingStyle}</span></>}
              {r.age !== null && <><span className="text-foreground/40">·</span><span>Age {r.age}</span></>}
              {r.city && <><span className="text-foreground/40">·</span><span>{r.city}</span></>}
            </p>
          )}
          {(r.previousTeam || r.jerseySize) && (
            <p className="text-foreground/80">
              {r.previousTeam && <><span className="text-foreground/60">Team:</span> {r.previousTeam}</>}
              {r.previousTeam && r.jerseySize && <span className="text-foreground/40"> · </span>}
              {r.jerseySize && (
                <>
                  <span className="text-foreground/60">Jersey:</span> {r.jerseySize}
                  {(r.jerseyName || r.jerseyNumber) && ` (${[r.jerseyName, r.jerseyNumber].filter(Boolean).join(" #")})`}
                </>
              )}
            </p>
          )}
          {r.achievements && <p className="whitespace-pre-line rounded-md bg-foreground/3 px-2 py-1 text-foreground/80">{r.achievements}</p>}
          <p>
            {!r.teamId && (
              <>
                <span className="text-foreground/60">UTR:</span> <span className="select-all font-mono font-semibold">{r.paymentRef || "—"}</span>
                <span className="text-foreground/40"> · </span>
              </>
            )}
            {r.paymentProofUrl && (
              <>
                <a href={r.paymentProofUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink hover:underline">
                  View payment screenshot{r.paymentProofIsPdf ? " (PDF)" : ""}
                </a>
                <span className="text-foreground/40"> · </span>
              </>
            )}
            {r.aadhaarUrl ? (
              <a href={r.aadhaarUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink hover:underline">
                View Aadhaar{r.aadhaarIsPdf ? " (PDF)" : ""}
              </a>
            ) : (
              <span className="text-foreground/60">No Aadhaar card</span>
            )}
            {r.companyIdCardUrl && (
              <>
                <span className="text-foreground/40"> · </span>
                <a href={r.companyIdCardUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink hover:underline">
                  View company ID{r.companyIdCardIsPdf ? " (PDF)" : ""}
                </a>
              </>
            )}
          </p>
          {!inTeam && (
          <p className="text-xs text-foreground/60">
            Registered {r.createdAt}
            {r.updatedBy && ` · ${REG_STATUS_LABELS[r.status]} by ${r.updatedBy}, ${r.updatedAt}`}
          </p>
          )}
          {!inTeam && r.statusNote && <p className="text-xs"><span className="text-foreground/60">Note:</span> {r.statusNote}</p>}
        </div>
      </div>
      <EditRegistration r={r} paid={t.entryFee > 0} jersey={t.jerseyEnabled} />
      {children}
    </li>
  );
}
