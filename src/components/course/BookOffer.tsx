"use client";

import { useRouter } from "next/navigation";
import { useCoursePrice } from "@/hooks/useLivePrices";
import { useCart } from "@/lib/context/CartContext";
import { BOOK_ID, COURSES, formatEUR } from "@/lib/coursePricing";

/** The Level One book for people without the course. It opens only the book, not the lessons. */
export function BookOffer({ className = "" }: { className?: string }) {
  const router = useRouter();
  const { addItem, setIsCartOpen } = useCart();
  const { priceEUR } = useCoursePrice(BOOK_ID);

  const buy = () => {
    const { id, orderName, slug } = COURSES[BOOK_ID];
    addItem({ id, name: orderName, slug, priceEUR, image: "/course_images/justprem-kirtan.png" });
    setIsCartOpen(false);
    router.push("/checkout");
  };

  return (
    <section id="book" aria-labelledby="book-title" className={`border-l-[3px] border-[#B98559] pl-5 sm:pl-7 ${className}`}>
      <h2 id="book-title" className="font-serif text-2xl sm:text-3xl">Just Play Sing Prem · Level One</h2>
      <p className="mt-3 max-w-xl text-base leading-7">
        Eleven kirtans and your first chords, page by page. A digital book to read online in your JustPrem account, beside your harmonium.
      </p>
      <p className="mt-2 text-base font-medium">{formatEUR(priceEUR)} · Included with the Awakening course</p>
      <button type="button" onClick={buy} className="mt-4 inline-flex min-h-11 cursor-pointer items-center bg-[#31594D] px-6 text-base font-medium text-white transition-colors hover:bg-[#243A33]">
        Get the book
      </button>
    </section>
  );
}
