import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SectionLabel } from "../components/shared";

export default function NotFound() {
  return (
    <section className="not-found section-space" aria-labelledby="not-found-heading">
      <div className="page-width">
        <SectionLabel>404 / WRONG TURN</SectionLabel>
        <h1 id="not-found-heading" className="display-heading">
          Nothing playing here.
        </h1>
        <p>That page isn&rsquo;t part of The Band Booth. Try the home page.</p>
        <Link className="button button-coral" to="/">
          Back to home <ArrowUpRight size={18} />
        </Link>
      </div>
    </section>
  );
}
