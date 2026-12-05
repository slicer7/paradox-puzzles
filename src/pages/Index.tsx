import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { ProductGrid } from "@/components/ProductGrid";
import { BundleOffer } from "@/components/BundleOffer";
import { InsideLook } from "@/components/InsideLook";
import { HowItWorks } from "@/components/HowItWorks";
import { HomeReviews } from "@/components/HomeReviews";
import { About } from "@/components/About";
import { GuaranteeBand } from "@/components/GuaranteeBand";
import { FAQ } from "@/components/FAQ";
import { Footer } from "@/components/Footer";

const Index = () => {
  const location = useLocation();

  // Support /#section links coming from other pages
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1);
      // Products load async, so give the page a moment to lay out first
      const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 150);
      return () => clearTimeout(t);
    }
  }, [location.hash]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <Hero />
      <ProductGrid />
      <BundleOffer />
      <InsideLook />
      <HowItWorks />
      <HomeReviews />
      <About />
      <GuaranteeBand />
      <FAQ />
      <Footer />
    </div>
  );
};

export default Index;
