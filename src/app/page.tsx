import { HeroSearch } from "@/components/home/HeroSearch";
import { CareerSentenceBuilder } from "@/components/home/CareerSentenceBuilder";
import { PickedSection } from "@/components/home/PickedSection";
import { FeaturesSection } from "@/components/home/FeaturesSection";
import { FeaturedJobsSection } from "@/components/home/FeaturedJobsSection";
import { AskAiSection } from "@/components/home/AskAiSection";
import { CitySearchSection } from "@/components/home/CitySearchSection";
import { computeHiringPatterns } from "@/lib/hiring-patterns";
import { homeExamples } from "@/lib/home/examples";
import { cityCards, hiringCompanies, openings } from "@/lib/home/sections";
import { buildSentenceData } from "@/lib/home/sentence";
import { listJobs } from "@/lib/jobs/source";

// Jobs change once a day; rebuilding at most every 5 minutes keeps the page fast and never a day behind.
export const revalidate = 300;

// Story order: find your role, why you need to stand out, what only we do, the newest roles, using it from your AI app, search by city.
// Dark sky bands bookend the page (hero, footer); the features band is a soft wash of the same sky.
export default async function HomePage() {
  const jobs = await listJobs();
  const examples = await homeExamples(jobs);

  // Each section gets only what it shows; the full list of jobs never goes to the browser.
  return (
    <>
      <HeroSearch openCount={jobs.length} companies={hiringCompanies(jobs)} />
      <CareerSentenceBuilder data={buildSentenceData(jobs)} />
      <PickedSection />
      <FeaturesSection examples={examples} patterns={computeHiringPatterns(jobs)} />
      <FeaturedJobsSection openings={openings(jobs)} />
      <AskAiSection examples={examples.askAi} />
      <CitySearchSection cities={cityCards(jobs)} />
    </>
  );
}
