import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";

export type CourseReview = { id: string; name: string | null; rating: number; message: string; reply: string | null };

const SHOWN = 6;

/** Google reads the same reviews that are on the page, never more. */
function reviewMarkup(reviews: CourseReview[], average: number) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: `${COURSES[LEVEL_1_ID].name}, ${COURSES[LEVEL_1_ID].level}`,
    description: "Learn the harmonium from the very beginning, and sing your first kirtans.",
    provider: { "@type": "Organization", name: "Just Prem", sameAs: "https://justpremstore.shop" },
    aggregateRating: { "@type": "AggregateRating", ratingValue: average, reviewCount: reviews.length, bestRating: 5 },
    review: reviews
      .filter((review) => review.name)
      .map((review) => ({
        "@type": "Review",
        author: { "@type": "Person", name: review.name },
        reviewBody: review.message,
        reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5 },
      })),
  };
}

function Words({ review }: { review: CourseReview }) {
  return (
    <figure className="border-t border-charcoal/15 pt-5">
      <p role="img" aria-label={`${review.rating} out of 5`} className="tracking-[0.15em] text-[#a8623a]">
        {"★".repeat(review.rating)}
        <span className="text-charcoal/25">{"★".repeat(5 - review.rating)}</span>
      </p>
      <blockquote className="mt-2 whitespace-pre-line break-words text-base leading-7 text-charcoal/85">{review.message}</blockquote>
      <figcaption className="mt-3 text-sm text-charcoal/70">{review.name ?? "A student"}</figcaption>
      {review.reply && <p className="mt-3 border-l-2 border-[#d9b29c] pl-4 text-sm leading-6 text-charcoal/75">Just Prem: {review.reply}</p>}
    </figure>
  );
}

export function CourseReviews({ reviews }: { reviews: CourseReview[] }) {
  const average = reviews.length ? Number((reviews.reduce((sum, { rating }) => sum + rating, 0) / reviews.length).toFixed(1)) : 0;
  return (
    <section id="reviews">
      <h2 className="font-serif text-3xl text-charcoal sm:text-4xl">Words from the family</h2>
      {reviews.length ? (
        <>
          <p className="mt-3 text-base text-charcoal/75">
            {average} out of 5, from {reviews.length} {reviews.length === 1 ? "student" : "students"} of this course
          </p>
          <div className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {reviews.slice(0, SHOWN).map((review) => <Words key={review.id} review={review} />)}
          </div>
          {reviews.length > SHOWN && (
            <details className="mt-8">
              <summary className="min-h-11 cursor-pointer text-base font-medium text-charcoal underline underline-offset-4">Read all {reviews.length}</summary>
              <div className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2">
                {reviews.slice(SHOWN).map((review) => <Words key={review.id} review={review} />)}
              </div>
            </details>
          )}
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewMarkup(reviews, average)).replace(/</g, "\\u003c") }} />
        </>
      ) : (
        <p className="mt-4 max-w-2xl text-base leading-7 text-charcoal/75">This is where our students share how it feels to learn and sing with us. The first words will be here soon.</p>
      )}
      <p className="mt-6 max-w-2xl text-sm leading-6 text-charcoal/65">
        Only students who have this course can write here. Are you one of us? Finish your first module, then open{" "}
        <a href="/student/progress#review" className="underline underline-offset-4">My Progress</a> and tell us how it was.
      </p>
    </section>
  );
}
