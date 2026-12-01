import type { Tournament } from "@/lib/tournaments";

// Registrations open / closed, or Completed once the last day has passed.
export default function StatusBadge({ t, className = "" }: { t: Pick<Tournament, "finished" | "canRegister">; className?: string }) {
  const [label, cls] = t.finished
    ? ["Completed", "bg-neutral-200 text-neutral-700"]
    : t.canRegister
      ? ["Registrations open", "bg-green-600 text-white"]
      : ["Registrations closed", "bg-neutral-800 text-white"];
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${cls} ${className}`}>{label}</span>;
}
