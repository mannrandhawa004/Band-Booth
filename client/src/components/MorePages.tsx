import { useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, Clock3, Lock, MapPin, Mail, Music2, Phone, Speaker } from "lucide-react";
import { Link } from "react-router-dom";
import { CONTACT_EMAIL, SOCIALS } from "../data";
import { contactsApi } from "../api/contacts";
import { message as apiMessage } from "../utils/api";
import { asset } from "../utils/asset";
import { FacebookIcon, InstagramIcon, Reveal, SectionLabel } from "./shared";

export function HomeUpdate() {
  return (
    <section
      id="home"
      className="home-update"
      aria-labelledby="home-heading"
    >
      <div className="page-width home-update-grid">
        <Reveal className="home-update-copy">
          <SectionLabel>WATCH THIS SPACE</SectionLabel>
          <h2 id="home-heading">A new chapter in Dandenong.</h2>
          <p>
            Please bear with us while we finish construction at our new
            premises. We&rsquo;ve done a heap of work, but there is still a bit
            left to do. Keep an eye out for updates &mdash; and if you have any
            questions, give us a call on{" "}
            <a href="tel:+61489289109">0489 289 109</a>.
          </p>
          <Link to="/studio" className="text-link">
            See the new studio <ArrowUpRight size={16} />
          </Link>
        </Reveal>

        <Reveal delay={0.1} className="home-hours">
          <h3>Opening hours</h3>
          <dl>
            <div>
              <dt>Monday &ndash; Saturday</dt>
              <dd>10AM &ndash; 11:00PM</dd>
            </div>
            <div>
              <dt>Sunday &amp; public holidays</dt>
              <dd>10AM &ndash; 10:00PM</dd>
            </div>
          </dl>
          <p>Two sessions each day. Check live availability when you book.</p>
          <Link to="/book" className="text-link">
            Session times &amp; availability <ArrowUpRight size={15} />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

const HIRE_ITEMS = [
  "Front of house speakers with stands",
  "Foldbacks",
  "Powered subwoofer",
  "12 channel mixers",
  "Microphones & mic stands",
  "Leads",
];

export function Hire() {
  return (
    <section
      id="hire"
      className="hire-section section-space"
      aria-labelledby="hire-heading"
    >
      <div className="page-width">
        <Reveal className="section-heading-row hire-heading">
          <div>
            <SectionLabel>PA HIRE / STORAGE</SectionLabel>
            <h2 id="hire-heading" className="display-heading">
              The gear you need.
              <br />A place to keep it.
            </h2>
          </div>
          <p className="hire-intro">
            High-quality PA kits for your next event or gig, plus secure gear
            storage for players who rehearse here.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="hire-banner">
          <img
            src={asset("/images/pa-hire.jpg")}
            alt="A high-quality PA speaker and sound equipment ready for hire"
            loading="lazy"
          />
          <div className="hire-banner-copy">
            <span>READY WHEN YOU ARE</span>
            <strong>Sound that travels.</strong>
          </div>
        </Reveal>

        <div className="hire-grid">
          <Reveal className="hire-card">
            <div className="hire-card-top">
              <span className="hire-card-icon" aria-hidden="true">
                <Speaker size={20} />
              </span>
              <span className="hire-card-pill">Gigs &amp; events</span>
            </div>
            <h3>PA Hire</h3>
            <p>
              The Band Booth has on offer a number of high quality PA kits for
              hire for your next event or gig.
            </p>
            <ul className="hire-list">
              {HIRE_ITEMS.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="hire-card-footer">
              <Link to="/contact" className="button button-coral">
                Ask about a PA kit <ArrowUpRight size={16} />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="hire-card hire-card-storage">
            <div className="hire-card-top">
              <span className="hire-card-icon" aria-hidden="true">
                <Lock size={20} />
              </span>
              <span className="hire-card-pill is-soon">Monthly · Coming soon</span>
            </div>
            <h3>Storage</h3>
            <p>
              Lacking space at home or tired of lugging equipment with you
              every time you rehearse? The Band Booth has a secure locked area
              for players needing somewhere to store some gear.
            </p>
            <p>
              Our new storage space is under construction but will be available
              soon. Available on a monthly basis at reasonable prices.
            </p>
            <ul className="hire-list">
              <li>
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Secure locked area on site in Dandenong</span>
              </li>
              <li>
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Flexible monthly storage rates</span>
              </li>
              <li>
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Step straight from storage into your room</span>
              </li>
            </ul>
            <div className="hire-card-footer">
              <Link to="/contact" className="button button-dark">
                Contact us for pricing &amp; availability <ArrowUpRight size={16} />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function About() {
  return (
    <section
      id="about"
      className="about-section section-space"
      aria-labelledby="about-heading"
    >
      <div className="page-width">
        <div className="about-hero-grid">
          <Reveal className="about-intro">
            <SectionLabel>ABOUT THE BOOTH</SectionLabel>
            <h2 id="about-heading" className="display-heading">
              Welcome to The Band Booth V2.
            </h2>
            <p>
              Welcome to the new home of The Band Booth rehearsal studios. We
              have five brand new, fully soundproofed rooms, and our freshly built
              space is all about giving local musicians a quality, comfortable
              spot to create, rehearse, and connect. While we&rsquo;ve moved from
              our original location, we&rsquo;re still located in Dandenong and
              we&rsquo;re proud to carry on the legacy built by the previous
              owners Shane and Paul &mdash; continuing to support the local music
              scene and provide a creative hub for the community. Whether
              you&rsquo;re just jamming with your mates, gearing up for a gig or
              looking for a chilled space to play, The Band Booth is here to keep
              the music alive and loud.
            </p>
          </Reveal>

          <Reveal delay={0.08} className="about-facts-card">
            <span className="about-facts-eyebrow">THE VENUE</span>
            <dl className="about-facts-list">
              <div>
                <dt>5</dt>
                <dd>Soundproofed rooms with PA &amp; mics included</dd>
              </div>
              <div>
                <dt>6.5h</dt>
                <dd>Day &amp; evening sessions, 7 days a week</dd>
              </div>
              <div>
                <dt>3175</dt>
                <dd>36 Hutton Street, Dandenong VIC</dd>
              </div>
            </dl>
            <div className="about-facts-actions">
              <Link to="/rooms" className="button button-dark">
                Explore the rooms <ArrowUpRight size={16} />
              </Link>
              <Link to="/book" className="button button-coral">
                Book a session <ArrowUpRight size={16} />
              </Link>
            </div>
          </Reveal>
        </div>

        <div className="about-team-header">
          <SectionLabel>MEET THE TEAM</SectionLabel>
          <h3>The people keeping the rooms ready.</h3>
        </div>

        <div className="about-team">
          <Reveal className="team-card">
            <img
              src={asset("/images/team-maurice.jpg")}
              alt="Maurice at The Band Booth"
              loading="lazy"
            />
            <div className="team-card-body">
              <span className="team-role">DAY-TO-DAY</span>
              <h3>Maurice</h3>
              <p>
                Maurice is your go-to guy at The Band Booth, looking after the
                day-to-day operations and making sure everything is set up for
                you and ready for you. He&rsquo;s pretty handy on the guitar
                himself, and he knows a thing or two about how to get a great
                sound. Whether you need help setting up, tweaking your tone, or
                just want to chat gear, Maurice has plenty of know-how to share.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="team-card">
            <img
              src={asset("/images/team-bec.jpg")}
              alt="Bec at The Band Booth"
              loading="lazy"
            />
            <div className="team-card-body">
              <span className="team-role">BEHIND THE SCENES</span>
              <h3>Bec</h3>
              <p>
                Bec keeps everything ticking along behind the scenes at The Band
                Booth, handling all the important stuff like bookings, social
                media, and keeping the business side of things running
                smoothly. While she might be more low-key day-to-day, don&rsquo;t
                be fooled &mdash; when she hits the stage, she&rsquo;s front and
                center, belting out tunes with various different projects.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function ContactUs() {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentNotice, setSentNotice] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const get = (key: string) => String(data.get(key) || "").trim();
    const name = get("name");
    const email = get("email");
    const phone = get("phone");
    const msg = get("message");

    setSending(true);
    setError("");
    setSentNotice("");
    try {
      const res = await contactsApi.submit({
        name,
        email,
        ...(phone ? { phone } : {}),
        message: msg,
      });
      setSentNotice(res.data?.message || "Thank you! Your message has been submitted successfully.");
      form.reset();
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      id="contact-us"
      className="contact-us-section section-space"
      aria-labelledby="contact-us-heading"
    >
      <div className="page-width contact-us-grid">
        <Reveal className="contact-details">
          <SectionLabel>CONTACT US</SectionLabel>
          <h2 id="contact-us-heading" className="display-heading">
            We&rsquo;re here to help.
          </h2>
          <p className="contact-lead">
            Please reach out if you have any questions.
          </p>

          <div className="contact-detail">
            <MapPin size={17} aria-hidden="true" />
            <div>
              <h3>Address</h3>
              <address>
                <a
                  href={SOCIALS.google}
                  target="_blank"
                  rel="noreferrer"
                  className="contact-address-link"
                >
                  36 Hutton Street
                  <br />
                  Dandenong, Victoria 3175
                </a>
              </address>
              <a
                href={SOCIALS.google}
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                Get directions <ArrowUpRight size={14} />
              </a>
            </div>
          </div>

          <div className="contact-detail">
            <Phone size={17} aria-hidden="true" />
            <div>
              <h3>Phone</h3>
              <a href="tel:+61489289109">0489 289 109</a>
            </div>
          </div>

          <div className="contact-detail">
            <Mail size={17} aria-hidden="true" />
            <div>
              <h3>Email</h3>
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </div>
          </div>

          <div className="contact-detail">
            <Clock3 size={17} aria-hidden="true" />
            <div>
              <h3>Opening Hours</h3>
              <p className="contact-hours-copy">Mon &ndash; Sat: 10:00 am &ndash; 11:00 pm</p>
              <p className="contact-hours-copy">Sun &amp; Public Holidays: 10:00 am &ndash; 10:00 pm</p>
            </div>
          </div>

          <div className="contact-detail">
            <Music2 size={17} aria-hidden="true" />
            <div>
              <h3>Social Media</h3>
              <div className="contact-socials">
                <a
                  href={SOCIALS.instagram}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="The Band Booth on Instagram"
                  title="Instagram"
                  className="social-icon-link"
                >
                  <InstagramIcon size={18} />
                </a>
                <a
                  href={SOCIALS.facebook}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="The Band Booth on Facebook"
                  title="Facebook"
                  className="social-icon-link"
                >
                  <FacebookIcon size={18} />
                </a>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="contact-form-head contact-form-full">
              <h3>Send us a message</h3>
              <p>Questions about bookings, PA hire, storage, or band hire? Drop us a line.</p>
            </div>
            <label className="contact-form-full">
              Name
              <input name="name" type="text" required maxLength={150} autoComplete="name" />
            </label>
            <label>
              Email
              <input name="email" type="email" required autoComplete="email" />
            </label>
            <label>
              Phone (optional)
              <input name="phone" type="tel" autoComplete="tel" placeholder="0412 345 678" minLength={6} maxLength={30} />
            </label>
            <label className="contact-form-full">
              Message
              <textarea name="message" rows={6} maxLength={2000} required />
            </label>
            {error && (
              <p className="contact-form-full" role="alert" style={{ color: "#9b2828", fontSize: 14, margin: 0 }}>
                {error}
              </p>
            )}
            {sentNotice && (
              <p className="contact-form-full" role="status" style={{ color: "#176846", fontSize: 14, margin: 0, fontWeight: 600 }}>
                {sentNotice}
              </p>
            )}
            <button type="submit" className="button button-coral" disabled={sending}>
              {sending ? "Sending..." : "Send"} <ArrowUpRight size={18} />
            </button>
            <p className="contact-form-note">
              Your message is sent directly to our studio team. We&rsquo;ll
              get back to you as soon as we can.
            </p>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
