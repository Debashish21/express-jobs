import { HeroSearch } from "@/components/home/HeroSearch";
import { CareerSentenceBuilder } from "@/components/home/CareerSentenceBuilder";
import { PickedSection } from "@/components/home/PickedSection";
import { FeaturesSection } from "@/components/home/FeaturesSection";
import { FeaturedJobsSection } from "@/components/home/FeaturedJobsSection";
import { AskAiSection } from "@/components/home/AskAiSection";
import { CitySearchSection } from "@/components/home/CitySearchSection";

// Story order: find your role, why you need to stand out, what only we do, the newest roles, using it from your AI app, search by city.
// Dark sky bands bookend the page (hero, footer); the features band is a soft wash of the same sky.
export default function HomePage() {
  return (
    <>
      <HeroSearch />
      <CareerSentenceBuilder />
      <PickedSection />
      <FeaturesSection />
      <FeaturedJobsSection />
      <AskAiSection />
      <CitySearchSection />
    </>
  );
}
