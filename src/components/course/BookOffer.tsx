"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCoursePrice } from "@/hooks/useLivePrices";
import { useCart } from "@/lib/context/CartContext";
import { BOOK_ID, COURSES, formatEUR } from "@/lib/coursePricing";

/** The front page of the book, as in its PDF. It also stands beside the book in the cart and at checkout. */
const COVER = "/book-covers/handbook-woman.webp";

/** The Level One book for people without the course. It opens only the book, not the lessons. */
export function BookOffer({ className = "" }: { className?: string }) {
  const router = useRouter();
  const { addItem, setIsCartOpen } = useCart();
  const { priceEUR } = useCoursePrice(BOOK_ID);

  const buy = () => {
    const { id, orderName, slug } = COURSES[BOOK_ID];
    addItem({ id, name: orderName, slug, priceEUR, image: COVER });
    setIsCartOpen(false);
    router.push("/checkout");
  };

  return (
    <section id="book" aria-labelledby="book-title" className={`border-l-[3px] border-[#B98559] flex flex-col gap-6 pl-5 sm:flex-row sm:items-center sm:gap-8 sm:pl-7 ${className}`}>
      <Image src={COVER} alt="Just Play Sing Prem · Level One" width={800} height={1120} sizes="208px" className="h-auto w-44 shrink-0 shadow-lg sm:w-52" />
      <div>
        <h2 id="book-title" className="font-serif text-2xl sm:text-3xl">Just Play Sing Prem · Level One</h2>
        <p className="mt-3 max-w-xl text-base leading-7">
          Eleven kirtans and your first chords, page by page. A digital book to keep beside your harmonium.
        </p>
        <p className="mt-2 text-base font-medium">{formatEUR(priceEUR)} · Included with the Awakening course</p>
        <button type="button" onClick={buy} className="mt-4 inline-flex min-h-11 cursor-pointer items-center bg-[#35492F] px-6 text-base font-medium text-white transition-colors hover:bg-[#202E1D]">
          Get the book
        </button>
      </div>
    </section>
  );
}
