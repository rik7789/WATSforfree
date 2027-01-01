"use client";
import { useId, useState } from "react";
import {
  ArrowRight,
  Check,
  Compass,
  MapPin,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import Link from "next/link";
const steps = [
  {
    title: "Find your next good thing.",
    label: "Discover",
    copy: "Browse what’s coming up. Filter by campus or category to find something that fits between classes.",
    icon: Compass,
  },
  {
    title: "Know where you’re going.",
    label: "Locate",
    copy: "Check the time, venue, conditions, and organizer’s source. Open directions when you’re ready to head over.",
    icon: MapPin,
  },
  {
    title: "Show up. Enjoy the upside.",
    label: "Collect",
    copy: "Follow the organizer’s instructions and enjoy your find. Availability can change, so check the details before you go.",
    icon: ShoppingBag,
  },
];
export default function HowItWorks() {
  const [step, setStep] = useState(0);
  const id = useId();
  const current = steps[step];
  const Icon = current.icon;
  return (
    <div className="site-container section-space how-layout">
      <div>
        <p className="eyebrow">A LITTLE DETOUR. A GOOD DISCOVERY.</p>
        <h2>
          Three steps.
          <br />
          Zero dollars.
        </h2>
        <p className="section-description">
          From “what’s happening?” to “glad I went.”
        </p>
        <div
          className="step-tabs"
          role="tablist"
          aria-label="How it works steps"
          aria-orientation="vertical"
        >
          {steps.map((item, index) => (
            <button
              key={item.label}
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={step === index}
              aria-controls={`${id}-panel`}
              tabIndex={step === index ? 0 : -1}
              onClick={() => setStep(index)}
              onKeyDown={(event) => {
                if (
                  ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? 2
                        : (index + (event.key === "ArrowDown" ? 1 : 2)) % 3;
                  setStep(next);
                  document.getElementById(`${id}-tab-${next}`)?.focus();
                }
              }}
            >
              <span>0{index + 1}</span>
              <strong>{item.label}</strong>
              <ArrowRight size={19} />
            </button>
          ))}
        </div>
      </div>
      <div
        className="step-panel"
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${step}`}
        tabIndex={0}
      >
        <div className="step-visual" data-step={step} aria-hidden="true">
          <div className="step-orbit orbit-one" />
          <div className="step-orbit orbit-two" />
          {step === 0 ? (
            <div className="discovery-slip">
              <span>
                <Utensils size={16} />
                FOOD & DRINK
              </span>
              <strong>A slice between classes</strong>
              <small>
                <MapPin size={12} />
                SLC Great Hall
              </small>
              <div>
                <span>Free</span>
                <ArrowRight size={18} />
              </div>
            </div>
          ) : step === 1 ? (
            <div className="directions-slip">
              <MapPin size={30} />
              <strong>Student Life Centre</strong>
              <span>Check the listing for room details</span>
              <div>
                Location found
                <Check size={14} />
              </div>
            </div>
          ) : (
            <div className="collected-slip">
              <ShoppingBag size={62} strokeWidth={1.2} />
              <span className="collected-check">
                <Check size={20} />
              </span>
              <strong>Well worth the detour.</strong>
            </div>
          )}
          <span className="step-demo-label">ILLUSTRATIVE WALKTHROUGH</span>
        </div>
        <div key={step} className="step-panel-copy">
          <Icon size={22} />
          <h3>{current.title}</h3>
          <p>{current.copy}</p>
          <Link href="/signup">
            Find your first freebie
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
