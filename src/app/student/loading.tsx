import { PortalLoadingSkeleton } from "@/components/student/PortalUI";

export default function StudentLoading() {
  return (
    <div data-jp-theme="light" className="jp-student-portal min-h-screen bg-[var(--jp-bg)] p-6 sm:p-10">
      <div className="mx-auto max-w-6xl">
        <PortalLoadingSkeleton rows={4} />
      </div>
    </div>
  );
}
