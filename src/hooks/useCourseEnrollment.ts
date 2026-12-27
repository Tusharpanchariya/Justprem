"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/context/CartContext";
import { COURSES, getCoursePrice } from "@/lib/coursePricing";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

/** Enrol button: sign in or create an account, then straight on to payment. */
export function useCourseEnrollment(courseId: string) {
  const router = useRouter();
  const { addItem, setIsCartOpen } = useCart();
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");

  const enroll = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    setNotice("");

    try {
      const response = await fetch(`/api/courses/${courseId}/enroll-intent`, { method: "POST", cache: "no-store" });
      const data = (await response.json()) as {
        authorized?: boolean;
        alreadyEnrolled?: boolean;
        loginUrl?: string;
        error?: string;
      };

      if (response.status === 401 && data.loginUrl) {
        router.push(data.loginUrl);
        return;
      }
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
      router.push("/checkout");
    } catch {
      setNotice("Could not verify your student session. Please try again.");
    } finally {
      setChecking(false);
    }
  }, [addItem, checking, courseId, router, setIsCartOpen]);

  // Back from sign-in or sign-up with ?enroll=1: carry on to payment without another tap.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("enroll") !== "1") return;
    params.delete("enroll");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    queueMicrotask(() => void enroll());
  }, [enroll]);

  return { enroll, checking, notice, clearNotice: () => setNotice("") };
}
