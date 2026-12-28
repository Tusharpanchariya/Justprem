import { redirect } from "next/navigation";
// NOTEBOOK-PAUSED: import { JournalPage } from "@/components/student/Journal";

/** Old links lead to My Courses while the notebook is switched off. */
export default function Page() {
  redirect("/student");
  // NOTEBOOK-PAUSED: return <JournalPage ask={false} />;
}
