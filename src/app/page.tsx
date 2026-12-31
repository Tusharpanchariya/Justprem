import { HomeCollection } from "@/components/home/HomeCollection";
import { OnDemandProducts } from "@/components/home/OnDemandProducts";
import { PracticeStudioSection } from "@/components/home/PracticeStudioSection";
import { AboutCollectionSection } from "@/components/home/AboutCollectionSection";
import { ReviewFeedback } from "@/components/home/ReviewFeedback";
import { RetreatsSection } from "@/components/home/RetreatsSection";
import { Hero } from "@/components/home/Hero";
import { PRACTICE_STUDIO_ENABLED } from "@/lib/features";

export default function Home() {
  return (
    <>
      <Hero />
      <HomeCollection />
      <OnDemandProducts />
      {PRACTICE_STUDIO_ENABLED && <PracticeStudioSection />}
      <RetreatsSection />
      <ReviewFeedback />
      <AboutCollectionSection />
    </>
  );
}
