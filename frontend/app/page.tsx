import { LandingApp } from "@/components/LandingApp";
import { LandingFeatures } from "@/components/LandingFeatures";
import { LandingFooter } from "@/components/LandingFooter";
import { LandingHero } from "@/components/LandingHero";
import { LandingUseCases } from "@/components/LandingUseCases";
import { LandingVideo } from "@/components/LandingVideo";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <LandingHero />
      <LandingVideo />
      <LandingFeatures />
      <LandingUseCases />
      <LandingApp />
      <LandingFooter />
    </div>
  );
}
