import type { AuctionState } from "@/lib/auction";
import { ROLE_SHORT, balance } from "@/lib/auction-rules";
import { PLAYER_ROLE_PLURALS } from "@/lib/tournament-options";

// How many of each player type a team has: "Bat 3 · Bowl 1/3". Short of the minimum shows in red.
export default function RoleBalance({ s, teamId, className = "" }: { s: AuctionState; teamId: string; className?: string }) {
  return (
    <span className={`flex flex-wrap gap-x-2 ${className}`}>
      {balance(s, teamId).map(({ role, have, min }) => (
        <span key={role} title={`${PLAYER_ROLE_PLURALS[role]}: ${have}${min ? `, needs at least ${min}` : ""}`} className={have < min ? "font-bold text-danger" : ""}>
          {ROLE_SHORT[role]} <span className="tabular-nums">{have}{min ? `/${min}` : ""}</span>
        </span>
      ))}
    </span>
  );
}
