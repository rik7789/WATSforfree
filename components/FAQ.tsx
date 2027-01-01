"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, ArrowUpRight } from "lucide-react";
const faqs = [
  [
    "Is WATsForFree actually free?",
    "Yes. Creating an account, browsing listings, and submitting free food for review are free. Some listings are pay what you can; the feed labels pricing and lets you filter for free offers.",
  ],
  [
    "Which campuses can I explore?",
    "The feed includes University of Waterloo, Wilfrid Laurier University, and local community listings. Filter by campus to focus on the area that works for you.",
  ],
  [
    "Where do the listings come from?",
    "Listings come from public event sources and reviewed community submissions. Community food submissions need admin approval before publication. Check the linked organizer’s page for the latest details.",
  ],
  [
    "Can I share food from my club or event?",
    "Yes. Use “Post free food” to share the venue, time, food, conditions, and a public source link. You do not need an account to submit. An admin reviews the listing before it appears.",
  ],
  [
    "Are the food and dietary details guaranteed?",
    "No. Supplies and plans can change. Dietary labels reflect what an organizer has stated; always confirm ingredients, allergens, eligibility, and availability directly with them.",
  ],
  [
    "Will I get push notifications?",
    "Push notifications are not currently available. The listings page refreshes while you browse. The landing-page examples demonstrate the feed; they are not live offers or device notifications.",
  ],
];
export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="site-container section-space faq-layout">
      <div>
        <p className="eyebrow">THE SMALL PRINT, MADE SIMPLE.</p>
        <h2>
          Good questions.
          <br />
          Straight answers.
        </h2>
        <p className="section-description">
          A few things to know before your next find.
        </p>
        <Link href="/submit" className="text-link">
          Have free food to share?
          <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="faq-list">
        {faqs.map(([question, answer], index) => (
          <div className="faq-item" key={question}>
            <h3>
              <button
                id={`faq-button-${index}`}
                aria-expanded={open === index}
                aria-controls={`faq-answer-${index}`}
                onClick={() => setOpen(open === index ? null : index)}
              >
                {question}
                <Plus
                  className={open === index ? "faq-icon is-open" : "faq-icon"}
                  size={20}
                />
              </button>
            </h3>
            <div
              id={`faq-answer-${index}`}
              role="region"
              aria-labelledby={`faq-button-${index}`}
              className="faq-answer"
              data-open={open === index}
              inert={open !== index}
            >
              <div>
                <p>{answer}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
