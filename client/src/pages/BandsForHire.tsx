import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BAND_PROFILES } from "../bands";
import { CONTACT_EMAIL } from "../data";
import { asset } from "../utils/asset";
import "./BandsForHire.css";

const acts = [
  ...BAND_PROFILES,
  {
    name: "80's Revolution",
    image: "/images/bands-80s-revolution.jpg",
  },
];

export default function BandsForHirePage() {
  return (
    <section className="bands-section section-space" aria-labelledby="bands-heading">
      <div className="page-width">
        <header className="bands-intro">
          <h1 id="bands-heading" className="display-heading">Bands for Hire</h1>
          <p>
            We connect venues and event organisers with local musicians who
            rehearse at The Band Booth. Find live music for your event, from
            acoustic duos and original artists to party bands and tribute acts.
          </p>
          <a className="button button-coral" href={`mailto:${CONTACT_EMAIL}?subject=Band%20hire%20enquiry`}>
            Enquire about band hire <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </header>
        <ul className="bands-grid" aria-label="Available acts">
          {acts.map((act) => (
            <li key={act.name} className="bands-card">
              <img src={asset(act.image)} alt="" width={590} height={646} />
              <div className="bands-card-body">
                <h2>{act.name}</h2>
                {"path" in act && (
                  <>
                    <p>{act.type}</p>
                    <Link className="text-link" to={act.path} aria-label={`View ${act.name}'s profile`}>
                      View profile <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
