import { redirect } from "next/navigation";
// ASK-PAUSED: import { JournalPage } from "@/components/student/Journal";

/** Old links lead to My Courses while Ask & Share is switched off. */
export default function Page() {
  redirect("/student");
  // ASK-PAUSED: return <JournalPage ask={true} />;
}
