import { ArrowUp, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { CONTACT_EMAIL, SOCIALS } from "../data";
import { asset } from "../utils/asset";
import { Brand, FacebookIcon, InstagramIcon, Reveal } from "./shared";

export function Contact({ onBook }: { onBook: () => void }) {
  return (
    <section
      className="closing-photo-section"
      aria-labelledby="closing-heading"
    >
      <img
        src={asset("/images/studio-dark.jpg")}
        alt="A drum kit and amplifiers under soft teal lights, ready for the next rehearsal"
        loading="lazy"
      />
      <div className="closing-shade" aria-hidden="true" />
      <div className="page-width closing-content">
        <Reveal>
          <h2 id="closing-heading">
            See you at
            <br />
            the next session.
          </h2>
          <button className="button button-paper" onClick={onBook}>
            Find your next session <ArrowUpRight size={19} />
          </button>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer id="contact" className="site-footer">
      <div className="page-width">
        <div className="footer-top">
          <div className="footer-brand">
            <Link to="/" aria-label="The Band Booth home">
              <Brand />
            </Link>
            <p>
              Independent spaces.
              <br />
              Original sounds.
            </p>
          </div>
          <div className="footer-address">
            <h2>Come find us.</h2>
            <address>
              <a href={SOCIALS.google} target="_blank" rel="noreferrer">
                36 Hutton Street
                <br />
                Dandenong, VIC 3175
              </a>
            </address>
            <a
              href={SOCIALS.google}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Get directions <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="footer-contact">
            <h2>Say hello.</h2>
            <a href="tel:+61489289109">0489 289 109</a>
            <a className="footer-email" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            <div className="footer-socials">
              <a
                href={SOCIALS.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="The Band Booth on Instagram"
                title="Instagram"
                className="social-icon-link"
              >
                <InstagramIcon size={17} />
              </a>
              <a
                href={SOCIALS.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="The Band Booth on Facebook"
                title="Facebook"
                className="social-icon-link"
              >
                <FacebookIcon size={17} />
              </a>
            </div>
          </div>
        </div>
        <nav className="footer-sitemap" aria-label="Footer navigation">
          <Link to="/">Home</Link>
          <Link to="/rooms">Rooms</Link>
          <Link to="/rooms#room-tour">Room tours</Link>
          <Link to="/studio">Studio</Link>
          <Link to="/book">Book a session</Link>
          <Link to="/hire">PA hire / storage</Link>
          <Link to="/bands-for-hire">Bands for Hire</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact us</Link>
        </nav>
        <div className="footer-bottom">
          <p>&copy; {new Date().getFullYear()} The Band Booth.</p>
          <a href="#faq">A few good answers</a>
          <a href="#top">
            Back to top <ArrowUp size={14} />
          </a>
        </div>
      </div>
    </footer>
  );
}
