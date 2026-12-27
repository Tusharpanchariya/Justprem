"use client";

import { usePathname } from "next/navigation";
import { CourseDashboardClient, type DashboardData } from "@/components/student/CourseDashboardClient";
import { PortalLoadingSkeleton } from "@/components/student/PortalUI";
import { cachedStudentPage } from "@/lib/student/clientDataCache";

/** The course page opens at once from data already in this tab; the server's copy then replaces it. */
export default function StudentLoading() {
  const pathname = usePathname();
  const dashboard = pathname === "/student" ? cachedStudentPage<DashboardData>(pathname) : null;
  if (dashboard) return <CourseDashboardClient initialData={dashboard} />;

  return (
    <div className="mx-auto max-w-6xl p-6 sm:p-10">
      <PortalLoadingSkeleton rows={4} />
    </div>
  );
}
