import { LandingFeatures } from "@/components/LandingFeatures";
import { LandingHero } from "@/components/LandingHero";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <LandingHero />
      <LandingFeatures />
    </div>
  );
}
