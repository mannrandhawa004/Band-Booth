import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { asset } from "../utils/asset";
import "./NotFound.css";

const BARS = [0.45, 0.9, 0.6, 1, 0.35, 0.75, 0.5, 0.85, 0.4, 0.55];

const QUICK_LINKS = [
  { label: "Home", to: "/" },
  { label: "Rooms", to: "/rooms" },
  { label: "Book a room", to: "/book" },
  { label: "Contact", to: "/contact" },
];

export default function NotFound() {
  return (
    <section className="not-found" aria-labelledby="not-found-heading">
      <div className="not-found-backdrop" aria-hidden="true">
        <span className="not-found-backdrop-text">404</span>
      </div>
      <div className="not-found-glow" aria-hidden="true" />

      <div className="page-width not-found-layout">
        <div className="not-found-copy">
          <p className="not-found-label">
            <span className="not-found-signal" aria-hidden="true">
              <span className="not-found-signal-dot" />
            </span>
            <span className="not-found-label-code">ERROR 404</span>
            <span className="not-found-label-sep" aria-hidden="true">/</span>
            <span className="not-found-label-text">SIGNAL LOST</span>
          </p>

          <h1 id="not-found-heading">
            <span className="not-found-heading-line">This page</span>
            <span className="not-found-heading-accent"> missed soundcheck.</span>
          </h1>

          <p className="not-found-description">
            The track you&apos;re looking for isn&apos;t on this setlist. It may have been moved,
            renamed, or never made it to the stage.
          </p>

          <div className="not-found-actions">
            <Link className="button button-coral" to="/">
              Back to home <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <Link className="not-found-rooms" to="/rooms">
              Explore the rooms <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>

          <div className="not-found-quicklinks" aria-label="Quick links">
            <span className="not-found-quicklinks-label">Jump to</span>
            <div className="not-found-quicklinks-list">
              {QUICK_LINKS.map((link) => (
                <Link key={link.to} className="not-found-quicklink" to={link.to}>
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="not-found-eq" aria-hidden="true">
            <div className="not-found-eq-bars">
              {BARS.map((scale, i) => (
                <span
                  key={i}
                  className="not-found-eq-bar"
                  style={{ animationDelay: `${i * 0.09}s`, ["--eq-scale" as string]: scale }}
                />
              ))}
            </div>
            <div className="not-found-eq-readout">
              <span className="not-found-eq-label">DEAD CHANNEL</span>
              <span className="not-found-eq-sub">NO INPUT DETECTED</span>
            </div>
          </div>
        </div>

        <div className="not-found-visual">
          <div className="not-found-image">
            <img
              src={asset("/images/neon-session.jpg")}
              alt="A musician performing in a neon-lit rehearsal room"
            />
            <div className="not-found-image-noise" aria-hidden="true" />
            <div className="not-found-image-scan" aria-hidden="true" />
            <div className="not-found-image-badge" aria-hidden="true">
              <span className="not-found-image-badge-dot" />
              OFF AIR
            </div>
            <div className="not-found-image-console" aria-hidden="true">
              <span className="not-found-image-console-title">CHANNEL STATUS</span>
              <span className="not-found-image-console-row">
                <span>CODE</span>
                <span className="not-found-image-console-value">404</span>
              </span>
              <span className="not-found-image-console-row">
                <span>OUTPUT</span>
                <span className="not-found-image-console-value is-alert">NULL</span>
              </span>
            </div>
            <div className="not-found-image-caption">
              <span>THE BAND BOOTH</span>
              <span>DANDENONG, VIC</span>
            </div>
          </div>
          <p className="not-found-visual-note">
            <span className="not-found-visual-note-rule" aria-hidden="true" />
            WRONG ROOM. RIGHT STUDIO.
          </p>
        </div>
      </div>

      <div className="not-found-marquee" aria-hidden="true">
        <div className="not-found-marquee-track">
          {[0, 1].map((copy) => (
            <div className="not-found-marquee-group" key={copy}>
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="not-found-marquee-item">
                  <span className="not-found-marquee-strong">404</span>
                  <span className="not-found-marquee-sep">/</span>
                  PAGE NOT FOUND
                  <span className="not-found-marquee-sep">/</span>
                  OFF AIR
                  <span className="not-found-marquee-sep">/</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
