import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Features from "@/components/Features";
import HowItWorks from "@/components/HowItWorks";
import About from "@/components/About";
import FAQ from "@/components/FAQ";
import Action from "@/components/Action";
import Footer from "@/components/Footer";
import LandingMotion from "@/components/LandingMotion";
import "./landing.css";
export const metadata: Metadata = {
  title: "WATsForFree — Free food. Free merch. Your campus.",
  description:
    "Discover free food, campus giveaways, merchandise, and events at the University of Waterloo and Wilfrid Laurier University. Good finds. Zero spend.",
  alternates: { canonical: "https://www.watsforfree.ca/" },
  openGraph: {
    title: "Free food. Free merch. Your campus.",
    description:
      "Discover the good stuff at Waterloo and Laurier. Good finds. Zero spend.",
    url: "https://www.watsforfree.ca/",
    siteName: "WATsForFree",
    type: "website",
    images: [
      { url: "https://www.watsforfree.ca/logo.png", alt: "WATsForFree" },
    ],
  },
  twitter: {
    card: "summary",
    title: "WATsForFree",
    description: "Free food. Free merch. Your campus.",
  },
};
export default function Home() {
  return (
    <div className="landing-page">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content">
        <section id="hero" className="landing-hero">
          <Hero />
          <div className="campus-strip site-container">
            <span>GOOD FINDS, ON BOTH SIDES OF UNIVERSITY AVE.</span>
            <div>
              <strong>
                UNIVERSITY OF <b>WATERLOO</b>
              </strong>
              <span className="campus-strip-plus">+</span>
              <strong>
                Wilfrid Laurier <b>University</b>
              </strong>
            </div>
          </div>
        </section>
        <section id="features" className="landing-features" data-reveal>
          <Features />
        </section>
        <section id="how-it-works" className="landing-how" data-reveal>
          <HowItWorks />
        </section>
        <section id="about" className="landing-community" data-reveal>
          <About />
        </section>
        <section id="faq" className="landing-faq" data-reveal>
          <FAQ />
        </section>
        <section id="action" className="landing-cta" data-reveal>
          <Action />
        </section>
      </main>
      <Footer />
      <LandingMotion />
    </div>
  );
}
