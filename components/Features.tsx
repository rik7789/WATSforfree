"use client";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Check,
  CheckCheck,
  Clock3,
  Leaf,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
export default function Features() {
  const [diet, setDiet] = useState("All options");
  return (
    <div className="site-container section-space">
      <div className="section-intro">
        <div>
          <p className="eyebrow">LESS SEARCHING. MORE FINDING.</p>
          <h2>
            Good finds.
            <br />
            Without the group-chat scroll.
          </h2>
        </div>
        <p>
          One place to see what’s happening, find your way there, and make a
          little more of campus life.
        </p>
      </div>
      <div className="feature-grid">
        <article className="feature-panel feature-feed">
          <div className="feature-heading">
            <RefreshCw />
            <span>01 / KEEP UP</span>
          </div>
          <h3>
            A fresh feed.
            <br />A better study break.
          </h3>
          <p>
            Browse upcoming food, merch, and events together. Listings refresh
            as you browse and drop out when they end.
          </p>
          <div
            className="feature-feed-preview"
            aria-label="Example feed updates"
          >
            <div className="feature-preview-label">
              EXAMPLE FEED <span>Illustrative times</span>
            </div>
            {[
              [
                "12:00",
                "A slice between classes",
                "Food & drink",
                "SLC Great Hall",
              ],
              [
                "12:30",
                "A tote for your daily haul",
                "Merch",
                "Lazaridis Hall",
              ],
              [
                "1:00",
                "Meet the campus clubs",
                "Free event",
                "Student Life Centre",
              ],
            ].map(([time, title, category, place]) => (
              <div key={title} className="feed-demo-row">
                <span>{time}</span>
                <div>
                  <strong>{title}</strong>
                  <small>{place}</small>
                </div>
                <span>{category}</span>
              </div>
            ))}
          </div>
        </article>
        <article className="feature-panel feature-location">
          <div className="feature-heading">
            <MapPin />
            <span>02 / FIND YOUR WAY</span>
          </div>
          <h3>
            Less “where is that?”
            <br />
            More “see you there.”
          </h3>
          <p>
            Explore campus pins and open directions from a listing. Locations
            appear when coordinates are available.
          </p>
          <div
            className="feature-map"
            aria-label="Schematic map preview, not to scale"
          >
            <span className="map-street">UNIVERSITY AVENUE</span>
            <div className="map-park" />
            <div className="feature-map-pin pin-uw">
              <MapPin size={18} />
              <span>UWaterloo</span>
            </div>
            <div className="feature-map-pin pin-wlu">
              <MapPin size={18} />
              <span>Laurier</span>
            </div>
            <div className="map-route" />
            <small>Illustrative campus view</small>
          </div>
        </article>
        <article className="feature-panel feature-diet">
          <div className="feature-heading">
            <SlidersHorizontal />
            <span>03 / MAKE IT YOURS</span>
          </div>
          <h3>Your campus. Your kind of find.</h3>
          <p>
            Narrow the feed by campus, date, price, or organizer-stated dietary
            options.
          </p>
          <div className="diet-demo" aria-label="Demo dietary filters">
            {["All options", "Vegetarian", "Halal"].map((option) => (
              <button
                key={option}
                onClick={() => setDiet(option)}
                aria-pressed={diet === option}
              >
                {diet === option ? <Check size={14} /> : <Leaf size={14} />}{" "}
                {option}
              </button>
            ))}
          </div>
          <div className="diet-result" role="status">
            <span className="diet-dot" />
            {diet === "All options"
              ? "Showing all example food listings"
              : `${diet} option selected in this demo`}
            <ArrowRight size={16} />
          </div>
          <small>
            Always confirm ingredients and allergens with the organizer.
          </small>
        </article>
        <article className="feature-panel feature-trust">
          <div className="feature-heading">
            <CheckCheck />
            <span>04 / SHARE THE GOOD</span>
          </div>
          <h3>A community with good taste.</h3>
          <p>
            Share free food for admin review. Community votes add another signal
            when you’re deciding what to check out.
          </p>
          <div className="review-demo">
            <div>
              <span className="review-check">
                <Check size={20} />
              </span>
              <div>
                <strong>Reviewed before it reaches the feed</strong>
                <small>Community submissions need admin approval.</small>
              </div>
            </div>
            <div className="review-footer">
              <span>
                <ArrowUp size={13} />
                Community voting
              </span>
              <span>
                <Clock3 size={13} />
                Time-aware listings
              </span>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
