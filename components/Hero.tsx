import Link from "next/link";
import { ArrowRight, ArrowDown, MapPin } from "lucide-react";
import ProductPreview from "@/components/ProductPreview";
export default function Hero() {
  return (
    <div className="hero-content site-container">
      <div className="hero-copy">
        <div className="hero-eyebrow">
          <span />
          YOUR CAMPUS. A LITTLE MORE FREE.
        </div>
        <h1>
          Free food.
          <br />
          Free merch.
          <br />
          <em>Your campus.</em>
        </h1>
        <p>
          The good stuff is closer than you think. Discover free food, campus
          giveaways, and things worth stepping out for at Waterloo and Laurier.
        </p>
        <div className="hero-actions">
          <Link href="/signup" className="site-button button-gold button-large">
            Find Free Stuff
            <ArrowRight size={18} />
          </Link>
          <a href="#how-it-works" className="hero-secondary">
            See how it works
            <ArrowDown size={16} />
          </a>
        </div>
        <div className="hero-footnote">
          <MapPin size={15} />
          <span>Made for UWaterloo & Wilfrid Laurier students</span>
        </div>
      </div>
      <ProductPreview />
    </div>
  );
}
