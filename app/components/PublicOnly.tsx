"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isStaffPath } from "@/lib/staff-paths";

// The live auction and the owners' bidding page fill the window, like the big screen.
const FULL_WINDOW_RE = /^\/(live|bid)\//;

// Staff pages have their own top bar (StaffBar), so the shop's marketing header and
// footer are hidden there — on a phone they would take up most of the screen.
export default function PublicOnly({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isStaffPath(pathname) || FULL_WINDOW_RE.test(pathname) ? null : children;
}
