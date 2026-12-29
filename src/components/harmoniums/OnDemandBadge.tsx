/** On the picture of a harmonium that is made after the order. The picture needs a relative parent. */
export function OnDemandBadge({ large = false }: { large?: boolean }) {
  return (
    <span
      className={`pointer-events-none absolute left-2 top-2 z-10 inline-flex items-center rounded-full bg-ivory/95 font-medium text-charcoal shadow-[0_2px_10px_rgba(14,27,16,0.18)] ring-1 ring-charcoal/10 md:left-4 md:top-4 ${
        large ? "gap-2 px-4 py-2 text-sm" : "gap-1.5 px-2.5 py-1 text-xs md:gap-2 md:px-3.5 md:py-1.5 md:text-sm"
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-saffron md:h-2 md:w-2" />
      On demand
    </span>
  );
}
