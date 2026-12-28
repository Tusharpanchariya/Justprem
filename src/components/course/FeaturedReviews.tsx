"use client";
import { useEffect, useState } from "react";
type Review = { id: string; name: string; rating: number; message: string; verified: boolean; place: number | null };
export function FeaturedReviews() {
  const [rows, set] = useState<Review[]>([]);
  useEffect(() => {
    fetch("/api/reviews")
      .then((r) => r.json())
      .then(({ reviews }: { reviews: Review[] }) =>
        set(
          reviews
            .filter((r) => r.verified && r.place)
            .sort((a, b) => Number(a.place) - Number(b.place))
            .slice(0, 3),
        ),
      )
      .catch(() => {});
  }, []);
  if (!rows.length) return null;
  const average = Number((rows.reduce((sum, r) => sum + r.rating, 0) / rows.length).toFixed(1));
  const schema = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: "Awakening · Level 1",
    provider: { "@type": "Organization", name: "JustPrem Academy" },
    aggregateRating: { "@type": "AggregateRating", ratingValue: average, reviewCount: rows.length },
    review: rows.map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.name },
      reviewBody: r.message,
      reviewRating: { "@type": "Rating", ratingValue: r.rating },
    })),
  };
  return (
    <section className="mt-5 space-y-3 text-sm">
      <h2>
        Awakening · Level 1 · {average} / 5 from {rows.length} featured reviews
      </h2>
      {rows.map((r) => (
        <blockquote key={r.id} className="break-words">
          {r.message}
          <footer>
            {r.name} · Verified student · {r.rating}/5
          </footer>
        </blockquote>
      ))}
      <a className="underline" href="/reviews">
        All reviews
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
    </section>
  );
}
