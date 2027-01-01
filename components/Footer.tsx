import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import Brand from "@/components/Brand";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-top">
          <div>
            <Link href="/" aria-label="WATsForFree home">
              <Brand />
            </Link>
            <p>
              Good finds. Zero spend.
              <br />
              Made for campus life in Waterloo Region.
            </p>
          </div>
          <nav aria-label="Explore">
            <h2>EXPLORE</h2>
            <Link href="/listings">
              Browse listings
              <ArrowUpRight size={13} />
            </Link>
            <Link href="/submit">
              Post free food
              <ArrowUpRight size={13} />
            </Link>
            <Link href="/#how-it-works">How it works</Link>
          </nav>
          <nav aria-label="Your account">
            <h2>GET STARTED</h2>
            <Link href="/signup">Create an account</Link>
            <Link href="/login">Log in</Link>
            <Link href="/#faq">Questions & answers</Link>
          </nav>
        </div>
        <div className="footer-bottom">
          <p>
            © {new Date().getFullYear()} WATsForFree. Independently built. Not
            affiliated with either university.
          </p>
          <details className="photo-credits">
            <summary>Photo credits</summary>
            <div>
              <p>
                University of Waterloo:{" "}
                <a href="https://commons.wikimedia.org/wiki/File:University_of_Waterloo_South_Campus_Greens.jpg">
                  Victor Vucicevich
                </a>
                ,{" "}
                <a href="https://creativecommons.org/licenses/by-sa/3.0/">
                  CC BY-SA 3.0
                </a>
                .
              </p>
              <p>
                Lazaridis Hall:{" "}
                <a href="https://commons.wikimedia.org/wiki/File:Wilfrid_Laurier_University_-_Lazaridis_Hall.jpg">
                  Alekluopa
                </a>
                ,{" "}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/">
                  CC BY-SA 4.0
                </a>
                .
              </p>
              <p>
                Campus photographs resized, converted to WebP, and cropped for
                display; displayed adaptations retain their respective licenses.
                Food photograph:{" "}
                <a href="https://unsplash.com/photos/MQUqbmszGGM">
                  Ivan Torres / Unsplash
                </a>
                .
              </p>
            </div>
          </details>
        </div>
      </div>
    </footer>
  );
}
