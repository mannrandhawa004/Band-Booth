import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, Check, Copy, Mail, MapPin, Music2, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { FacebookIcon, InstagramIcon, SectionLabel, YoutubeIcon } from "../components/shared";
import { CONTACT_EMAIL } from "../data";
import type { BandProfile } from "../bands";
import { asset } from "../utils/asset";
import "./BandProfile.css";

export default function BandProfilePage({ band }: { band: BandProfile }) {
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${band.heading} | The Band Booth`;
    return () => {
      document.title = previousTitle;
    };
  }, [band.heading]);

  const subject = `Band hire enquiry: ${band.name}`;
  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.location.href = mailtoHref;
    }
  }

  function handleEnquirySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = [
      `Act: ${band.heading}`,
      `Name: ${senderName.trim()}`,
      `Email: ${senderEmail.trim()}`,
      eventDate ? `Event date: ${eventDate}` : "",
      "",
      message.trim(),
    ]
      .filter(Boolean)
      .join("\n");

    const fullMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(fullMailto, "_self");
  }

  return (
    <>
      <section className="band-profile section-space" aria-labelledby="band-heading">
        <div className="page-width">
          <Link className="band-back-pill" to="/bands-for-hire">
            <ArrowLeft size={15} aria-hidden="true" /> Back to Bands for Hire
          </Link>

          <div className="band-profile-grid">
            <header className="band-profile-copy">
              <div className="band-profile-title-group">
                <span className="band-type-pill">
                  <Music2 size={13} aria-hidden="true" />
                  {band.type}
                </span>
                <h1 id="band-heading" className="display-heading">{band.heading}</h1>
              </div>

              <div className="band-bio">
                {band.description.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              <div className="band-highlights">
                <span>
                  <MapPin size={15} aria-hidden="true" />
                  Available across Victoria
                </span>
                <span>
                  <Sparkles size={15} aria-hidden="true" />
                  Pubs, weddings, parties &amp; corporate events
                </span>
              </div>

              <div className="band-cta-row">
                <button
                  type="button"
                  className="button button-coral"
                  onClick={() => setEnquiryOpen((open) => !open)}
                  aria-expanded={enquiryOpen}
                >
                  <Mail size={17} aria-hidden="true" />
                  Enquire about this act
                </button>
                <a className="button button-dark" href={mailtoHref}>
                  Open email app <ArrowUpRight size={17} aria-hidden="true" />
                </a>
                <button type="button" className="band-copy-btn" onClick={copyEmail}>
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {copied ? "Copied email!" : CONTACT_EMAIL}
                </button>
              </div>

              {enquiryOpen && (
                <form className="band-enquiry-box" onSubmit={handleEnquirySubmit}>
                  <div className="band-enquiry-head">
                    <div>
                      <strong>Book or enquire about {band.name}</strong>
                      <p>Fill this in to launch your email app pre-filled, or copy {CONTACT_EMAIL} above.</p>
                    </div>
                    <button
                      type="button"
                      className="band-enquiry-close"
                      aria-label="Close enquiry form"
                      onClick={() => setEnquiryOpen(false)}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="band-enquiry-fields">
                    <label>
                      Your name
                      <input
                        type="text"
                        required
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="Alex Taylor"
                      />
                    </label>
                    <label>
                      Your email
                      <input
                        type="email"
                        required
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </label>
                    <label>
                      Event date (optional)
                      <input
                        type="date"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                      />
                    </label>
                    <label className="band-enquiry-full">
                      Event details
                      <textarea
                        rows={3}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={`Tell us about your venue, timing, and vibe for ${band.name}...`}
                      />
                    </label>
                  </div>
                  <div className="band-enquiry-actions">
                    <button type="submit" className="button button-coral">
                      Send via email app <ArrowUpRight size={16} aria-hidden="true" />
                    </button>
                    <Link to="/contact" className="text-link">
                      Or use studio contact page <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </form>
              )}

              <div className="band-socials-wrap">
                <span className="band-socials-label">Follow {band.name}</span>
                <ul className="band-socials" aria-label={`${band.name} on social media`}>
                  {band.socials.map(({ label, href }) => {
                    const lower = label.toLowerCase();
                    const SocialIcon = lower.includes("instagram")
                      ? InstagramIcon
                      : lower.includes("facebook")
                        ? FacebookIcon
                        : lower.includes("youtube")
                          ? YoutubeIcon
                          : null;
                    return (
                      <li key={label}>
                        <a
                          className="band-social-pill"
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${band.name} on ${label}`}
                          title={label}
                        >
                          {SocialIcon ? <SocialIcon size={17} /> : <ArrowUpRight size={17} aria-hidden="true" />}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </header>

            <div className="band-profile-media">
              <img className="band-profile-image" src={asset(band.image)} alt={band.name} width={590} height={646} />
            </div>
          </div>
        </div>
      </section>

      <section className="band-gallery section-space" aria-labelledby="band-gallery-heading">
        <div className="page-width">
          <SectionLabel>ON STAGE &amp; IN SESSION</SectionLabel>
          <h2 id="band-gallery-heading" className="display-heading">Photos</h2>
          <ul className="band-gallery-grid">
            {band.photos.map(({ src, alt }) => (
              <li key={src} className="band-gallery-card">
                <div className="band-gallery-media">
                  <img src={asset(src)} alt={alt} loading="lazy" />
                </div>
                <p>{alt}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
