import { AudienceSection } from "./_components/audience-section";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";

/**
 * Homepage. Stage 1 renders the brand foundation; Stage 2 adds the search form
 * (into the Hero `search` slot), categories and featured courses from the database.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <AudienceSection />
      <HowItWorks />
    </>
  );
}
