import { useEffect } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SectionLabel } from "../components/shared";
import { CONTACT_EMAIL } from "../data";
import type { BandProfile } from "../bands";
import { asset } from "../utils/asset";
import "./BandProfile.css";

export default function BandProfilePage({ band }: { band: BandProfile }) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${band.heading} | The Band Booth`;
    return () => {
      document.title = previousTitle;
    };
  }, [band.heading]);

  const enquirySubject = encodeURIComponent(`Band hire enquiry: ${band.name}`);

  return (
    <>
      <section className="band-profile section-space" aria-labelledby="band-heading">
        <div className="page-width">
          <Link className="text-link band-back" to="/services-4-1">
            <ArrowLeft size={16} aria-hidden="true" /> Back to Bands for Hire
          </Link>
          <div className="band-profile-grid">
            <header className="band-profile-copy">
              <div>
                <SectionLabel>{band.type.toUpperCase()}</SectionLabel>
                <h1 id="band-heading" className="display-heading">{band.heading}</h1>
              </div>
              <div className="band-bio">
                {band.description.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
              <a className="button button-coral" href={`mailto:${CONTACT_EMAIL}?subject=${enquirySubject}`}>
                Enquire about this act <ArrowUpRight size={18} aria-hidden="true" />
              </a>
              <ul className="band-socials" aria-label={`${band.name} on social media`}>
                {band.socials.map(({ label, href }) => (
                  <li key={label}>
                    <a className="text-link" href={href}>
                      {label} <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </header>
            <img className="band-profile-image" src={asset(band.image)} alt={band.name} width={590} height={646} />
          </div>
        </div>
      </section>

      <section className="band-gallery section-space" aria-labelledby="band-gallery-heading">
        <div className="page-width">
          <h2 id="band-gallery-heading" className="display-heading">Photos</h2>
          <ul className="band-gallery-grid">
            {band.photos.map(({ src, alt }) => (
              <li key={src}><img src={asset(src)} alt={alt} loading="lazy" /></li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
