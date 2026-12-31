"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/context/CartContext";
import { COURSES } from "@/lib/coursePricing";
import { getCoursePrice } from "@/lib/livePrices";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

/** Enrol button: straight on to payment. The account is made afterwards, with the email of the payment. */
export function useCourseEnrollment(courseId: string, { fromAddress = true } = {}) {
  const router = useRouter();
  const { addItem, setIsCartOpen } = useCart();
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");

  const enroll = useCallback(async (inInstallments = false) => {
    if (checking) return;
    setChecking(true);
    setNotice("");

    try {
      const response = await fetch(`/api/courses/${courseId}/enroll-intent`, { method: "POST", cache: "no-store" });
      const data = (await response.json()) as {
        authorized?: boolean;
        alreadyEnrolled?: boolean;
        error?: string;
      };

      if (data.alreadyEnrolled) {
        router.push("/student");
        return;
      }
      if (!response.ok || !data.authorized) {
        setNotice(data.error || "Unable to verify enrollment eligibility.");
        return;
      }

      const course = COURSES[courseId];
      addItem({
        id: course.id,
        name: course.orderName,
        slug: course.slug,
        priceEUR: getCoursePrice(course.id).priceEUR,
        image: getHarmoniumImageUrl("mainpage.JPG"),
      });
      setIsCartOpen(false);
      router.push(inInstallments ? "/checkout?plan=installments" : "/checkout");
    } catch {
      setNotice("There is no connection. Please try again.");
    } finally {
      setChecking(false);
    }
  }, [addItem, checking, courseId, router, setIsCartOpen]);

  // A link with ?enroll=1, or back from sign-in: carry on to payment without another tap.
  useEffect(() => {
    if (!fromAddress) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("enroll") !== "1") return;
    params.delete("enroll");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    queueMicrotask(() => void enroll());
  }, [enroll, fromAddress]);

  return { enroll, checking, notice, clearNotice: () => setNotice("") };
}
