import type { Tournament } from "@/lib/tournaments";

// Registrations open / closed, or Completed once the last day has passed.
export default function StatusBadge({ t, className = "" }: { t: Pick<Tournament, "finished" | "canRegister">; className?: string }) {
  const [label, cls, dot] = t.finished
    ? ["Completed", "bg-neutral-200 text-neutral-700", "bg-neutral-500"]
    : t.canRegister
      ? ["Registrations open", "bg-green-600 text-white", "bg-white animate-pulse"]
      : ["Registrations closed", "bg-neutral-800 text-white", "bg-neutral-400"];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${cls} ${className}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
