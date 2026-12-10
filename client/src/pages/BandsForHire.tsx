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
    type: "80's Tribute Band",
    image: "/images/bands-80s-revolution.jpg",
  },
];

export default function BandsForHirePage() {
  return (
    <section className="bands-section section-space" aria-labelledby="bands-heading">
      <div className="page-width">
        <header className="bands-intro">
          <div className="bands-intro-copy">
            <p className="section-label">LIVE MUSIC / DANDENONG</p>
            <h1 id="bands-heading" className="display-heading">Bands for Hire</h1>
            <p>
              We connect venues and event organisers with local musicians who
              rehearse at The Band Booth. Find live music for your event, from
              acoustic duos and original artists to party bands and tribute acts.
            </p>
          </div>
          <div className="bands-intro-actions">
            <a className="button button-coral" href={`mailto:${CONTACT_EMAIL}?subject=Band%20hire%20enquiry`}>
              Enquire about band hire <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            <Link className="button button-dark" to="/contact">
              Contact the studio <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </header>

        <ul className="bands-grid" aria-label="Available acts">
          {acts.map((act) => (
            <li key={act.name} className="bands-card">
              <div className="bands-card-media">
                <img src={asset(act.image)} alt={act.name} width={590} height={646} loading="lazy" />
              </div>
              <div className="bands-card-body">
                {"type" in act && act.type && (
                  <span className="bands-type-pill">{act.type}</span>
                )}
                <h2>{act.name}</h2>
                {"path" in act ? (
                  <Link className="text-link" to={act.path} aria-label={`View ${act.name}'s profile`}>
                    View profile <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  <a
                    className="text-link"
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Booking enquiry: ${act.name}`)}`}
                  >
                    Enquire for bookings <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
