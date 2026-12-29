import type { UserRole } from "@/lib/auth";
import { logout } from "../login/actions";
import StaffNav from "./StaffNav";

// Top bar on every staff page: section links, who is signed in, and sign out.
// Tournament users and designers get a cut-down bar with only their own pages.
export default function StaffBar({ user, variant = "staff" }: { user: string; variant?: UserRole }) {
  return <StaffNav user={user} logout={logout} variant={variant} />;
}
