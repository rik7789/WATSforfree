import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
export default function Action() {
  return (
    <div className="site-container cta-layout">
      <div className="cta-stamp" aria-hidden="true">
        <span>A LITTLE MORE</span>
        <strong>
          life.
          <br />
          for less.
        </strong>
        <span>WATERLOO REGION</span>
      </div>
      <div>
        <p className="eyebrow">THE NEXT GOOD THING IS OUT THERE.</p>
        <h2>
          Go on.
          <br />
          Find your free.
        </h2>
        <p>Your campus has more to offer. Start exploring it.</p>
        <div className="cta-actions">
          <Link
            href="/signup"
            className="site-button button-purple button-large"
          >
            Create your free account
            <ArrowRight size={18} />
          </Link>
          <Link href="/login">
            Already a member? Log in
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
