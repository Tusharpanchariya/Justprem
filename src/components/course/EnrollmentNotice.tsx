/** Shown over the page, below the menu bar, when an enrolment cannot start. */
export function EnrollmentNotice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div role="alert" className="fixed inset-x-4 top-24 z-30 mx-auto flex max-w-2xl items-center justify-between gap-4 border border-[#ad684d]/40 bg-[#fbf5ee] px-4 py-2 text-sm text-charcoal shadow-lg">
      <span>{message}</span>
      <button type="button" onClick={onDismiss} className="min-h-11 shrink-0 cursor-pointer text-[#8e5239] underline">Dismiss</button>
    </div>
  );
}
