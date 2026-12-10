import { ArrowUpRight, MapPin, Mic2, Music2, Volume2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Gallery, Studio as StudioSection } from "../components/Studio";

const STUDIO_HIGHLIGHTS = [
  {
    icon: Music2,
    label: "5 Soundproofed Rooms",
    detail: "Purple, Aqua, Pink, Blue & Green",
  },
  {
    icon: Volume2,
    label: "PA & Desks Included",
    detail: "5 mics, stands, leads & music stands",
  },
  {
    icon: Mic2,
    label: "Backline Ready",
    detail: "Drums, amps & electric piano on site",
  },
  {
    icon: MapPin,
    label: "36 Hutton St, Dandenong",
    detail: "Air-conditioned, ground-level access",
  },
];

export default function StudioPage({
  onPhoto,
}: {
  onPhoto: (index: number) => void;
}) {
  return (
    <div className="studio-page-wrap">
      <StudioSection onPhoto={onPhoto} />

      <section className="page-width studio-highlights-bar" aria-label="Studio highlights">
        <div className="studio-highlights-grid">
          {STUDIO_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.label} className="studio-highlight-card">
                <span className="studio-highlight-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <h3>{item.label}</h3>
                  <p>{item.detail}</p>
                </div>
              </article>
            );
          })}
        </div>
        <div className="studio-highlights-cta">
          <Link to="/rooms" className="button button-dark">
            Explore all 5 rooms <ArrowUpRight size={17} />
          </Link>
          <Link to="/book" className="button button-coral">
            Book a session <ArrowUpRight size={17} />
          </Link>
        </div>
      </section>

      <Gallery onPhoto={onPhoto} />
    </div>
  );
}
