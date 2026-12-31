import Image from "next/image";
import { getRetreats, hasEarlyPrice, isOver, retreatImage, retreatLink, type Retreat } from "@/lib/retreats";

const LABELS = { open: "Open for booking", full: "Fully booked", coming_soon: "Dates to come" } as const;
const euro = (amount: number) => `€${Number(amount).toLocaleString("en-GB")}`;
const day = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Price({ retreat }: { retreat: Retreat }) {
  if (retreat.price_eur === null || retreat.status !== "open") return null;
  if (!hasEarlyPrice(retreat)) return <p className="text-sm text-charcoal/80">{euro(retreat.price_eur)}</p>;
  return (
    <p className="text-sm text-charcoal/80">
      {euro(retreat.early_price_eur!)} until {day(retreat.early_until!)}, then {euro(retreat.price_eur)}
    </p>
  );
}

/** The same retreats as on justprem.in. Booking happens there. Without a retreat the section is not shown. */
export async function RetreatsSection() {
  const retreats = (await getRetreats()).filter((retreat) => !isOver(retreat));
  if (!retreats.length) return null;
  return (
    <section id="retreats" className="scroll-mt-20 bg-ivory px-6 py-16 md:px-12 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 max-w-md">
          <h2 className="mb-4 font-serif text-[clamp(2rem,4vw,3rem)] leading-tight text-charcoal">Retreats</h2>
          <p className="text-sm leading-relaxed text-charcoal/70">Kirtan, meditation and time together in sacred places. You see the details and book on justprem.in.</p>
        </div>
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          {retreats.map((retreat) => {
            const image = retreatImage(retreat);
            return (
              <a key={retreat.id} href={retreatLink(retreat)} className="group flex flex-col">
                <div className="relative mb-5 aspect-[3/2] overflow-hidden rounded-sm bg-sandstone/20">
                  {image && <Image src={image} alt={retreat.place ?? ""} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-1000 group-hover:scale-105" />}
                </div>
                <p className="mb-1 text-xs uppercase tracking-widest text-charcoal/70">{LABELS[retreat.status]}</p>
                <h3 className="mb-1 font-serif text-2xl leading-snug text-charcoal">{retreat.title}</h3>
                <p className="mb-2 text-sm text-charcoal/70">
                  {retreat.place}
                  {retreat.starts_on && retreat.ends_on && `, ${day(retreat.starts_on)} to ${day(retreat.ends_on)}`}
                </p>
                {retreat.summary && <p className="mb-2 max-w-md text-sm leading-relaxed text-charcoal/80">{retreat.summary}</p>}
                <Price retreat={retreat} />
                <span className="mt-4 text-sm text-charcoal underline underline-offset-4">{retreat.status === "open" ? "See the retreat and book" : "Read more"}</span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
