import HowItWorks from "@/components/HowItWorks";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import "../landing.css";
export default function HowItWorksPage() {
  return (
    <div className="landing-page">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="landing-how standalone-how">
        <HowItWorks />
      </main>
      <Footer />
    </div>
  );
}
