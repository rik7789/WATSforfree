import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
export default function About() {
  return (
    <div className="site-container section-space">
      <div className="community-heading">
        <div>
          <p className="eyebrow">TWO CAMPUSES. SHARED GOOD FINDS.</p>
          <h2>
            Between lectures.
            <br />
            Beyond your usual.
          </h2>
        </div>
        <p>
          For the little moments that make student life better. A club event, a
          free lunch, a reason to take the scenic route.
        </p>
      </div>
      <div className="campus-photos">
        <figure className="campus-photo campus-waterloo">
          <Image
            src="/campus/waterloo.webp"
            alt="Dana Porter Library and south campus green space at the University of Waterloo"
            fill
            sizes="(max-width: 700px) 100vw, 60vw"
          />
          <figcaption>
            <span>
              <MapPin size={14} />
              43.47° N, 80.54° W
            </span>
            <h3>Warriors, this is your sign.</h3>
            <p>University of Waterloo</p>
          </figcaption>
        </figure>
        <figure className="campus-photo campus-laurier">
          <Image
            src="/campus/laurier.webp"
            alt="Lazaridis Hall on Wilfrid Laurier University’s Waterloo campus at dusk"
            fill
            sizes="(max-width: 700px) 100vw, 40vw"
          />
          <figcaption>
            <span>
              <MapPin size={14} />
              WATERLOO, ONTARIO
            </span>
            <h3>Stay golden, Hawks.</h3>
            <p>Wilfrid Laurier University</p>
          </figcaption>
        </figure>
      </div>
      <div className="community-bottom">
        <p>Something good to share? Help someone else find it.</p>
        <Link href="/submit">
          Post free food
          <ArrowUpRight size={17} />
        </Link>
      </div>
    </div>
  );
}
