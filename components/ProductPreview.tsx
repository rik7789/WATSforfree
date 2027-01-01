"use client";
import { useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  MapPin,
  RefreshCw,
  Search,
  Shirt,
  Utensils,
} from "lucide-react";
export default function ProductPreview() {
  const [campus, setCampus] = useState<"waterloo" | "laurier">("waterloo");
  const [category, setCategory] = useState("All");
  const [revision, setRevision] = useState(0);
  const location = campus === "waterloo" ? "SLC Great Hall" : "Lazaridis Hall";
  return (
    <div className="product-stage" aria-label="Interactive product demo">
      <div className="product-window">
        <div className="window-bar">
          <div className="window-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <span>watsforfree.ca / discover</span>
          <span className="demo-label">Interactive demo</span>
        </div>
        <div className="product-body">
          <div className="product-greeting">
            <div>
              <p>YOUR NEXT GOOD FIND</p>
              <h2>
                Around campus<span>.</span>
              </h2>
            </div>
            <button
              className="demo-refresh"
              aria-label="Refresh demo feed"
              onClick={() => setRevision(revision + 1)}
            >
              <RefreshCw size={17} />
            </button>
          </div>
          <div className="demo-toolbar">
            <label>
              <MapPin size={14} />
              <select
                aria-label="Demo campus"
                value={campus}
                onChange={(event) =>
                  setCampus(event.target.value as typeof campus)
                }
              >
                <option value="waterloo">UWaterloo</option>
                <option value="laurier">Wilfrid Laurier</option>
              </select>
              <ChevronDown size={12} />
            </label>
            <span>
              <Search size={14} />
              Find your next freebie
            </span>
          </div>
          <div className="demo-categories" aria-label="Demo categories">
            {["All", "Food & drink", "Merch"].map((filter) => (
              <button
                key={filter}
                aria-pressed={category === filter}
                onClick={() => setCategory(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className="preview-content">
            <article className="demo-featured">
              <div
                className={`demo-photo ${category === "Merch" ? "merch-photo" : ""}`}
              >
                {category === "Merch" ? (
                  <Shirt size={82} strokeWidth={1} />
                ) : (
                  <Image
                    src="/campus/pizza.webp"
                    alt="Pizza shown as an example food listing"
                    fill
                    sizes="(max-width: 600px) 65vw, 300px"
                    preload
                  />
                )}
                <span>FREE</span>
              </div>
              <div className="demo-featured-copy">
                <span className="demo-category">
                  {category === "Merch" ? "MERCH & GIVEAWAYS" : "FOOD & DRINK"}
                </span>
                <h3>
                  {category === "Merch"
                    ? "Your next favourite tote"
                    : "A slice between classes"}
                </h3>
                <p>
                  <MapPin size={13} />
                  {location}
                </p>
                <div>
                  <span>
                    <Clock3 size={12} />
                    12:00–1:00 PM
                  </span>
                  <ArrowUpRight size={17} />
                </div>
              </div>
            </article>
            <div className="preview-side">
              <div
                className="mini-map"
                aria-label="Illustrative campus map, not to scale"
              >
                <div className="map-road road-one" />
                <div className="map-road road-two" />
                <div className="map-road road-three" />
                <span className="map-building building-one">
                  {campus === "waterloo" ? "SLC" : "LAZ"}
                </span>
                <span className="map-building building-two">
                  {campus === "waterloo" ? "DC" : "LIB"}
                </span>
                <div className="map-marker">
                  <Utensils size={16} />
                </div>
                <small>Campus view · demo</small>
              </div>
              <div className="mini-availability">
                <span>
                  <Check size={13} />
                  Example availability
                </span>
                <strong>While supplies last</strong>
                <p>Check the organizer before heading out.</p>
              </div>
            </div>
          </div>
          <div key={revision} className="demo-update" role="status">
            <span className="update-icon">
              <RefreshCw size={14} />
            </span>
            <span>
              <strong>
                {revision ? "Demo feed refreshed" : "Your feed, up to date"}
              </strong>
              <small>
                {revision
                  ? "Example update · no live data requested"
                  : "A preview of in-app feed updates"}
              </small>
            </span>
            <span className="update-time">Demo</span>
          </div>
        </div>
        <div className="demo-disclaimer">
          Example listings only. These are not current offers.
        </div>
      </div>
      <div className="zero-ticket" aria-hidden="true">
        <span>THE BEST PRICE</span>
        <strong>
          $0<span>.00</span>
        </strong>
        <span>GOOD FINDS. ZERO SPEND.</span>
      </div>
    </div>
  );
}
