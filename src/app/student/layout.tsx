import type { ReactNode } from "react";
import { StudentShell } from "@/components/student/StudentShell";

/** Keep the student navigation and shell mounted while student routes change. */
export default function StudentLayout({ children }: { children: ReactNode }) {
  return <StudentShell mode="authenticated">{children}</StudentShell>;
}
