import type { Metadata } from "next";
import Link from "next/link";
import Path from "@/components/Path";
import Shuffle from "@/components/Shuffle";
import SiteLayout from "./(site)/layout";

export const metadata: Metadata = { title: "lost" };

// An address that isn't a page. (It's outside the (site) pages, so it puts the
// bar and the bottom of the page around itself.)
export default function NotFound() {
  return (
    <SiteLayout>
      <section className="home">
        <Path to="lost" />
        <h1 className="line">there&apos;s nothing here but trees.</h1>
        <p className="line line--quiet">the road is the other way.</p>
        <div className="home__go">
          <Link href="/" className="box">
            <Shuffle text="back to the road" />
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
}
