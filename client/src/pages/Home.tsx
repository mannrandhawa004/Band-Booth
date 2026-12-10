import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import Hero from "../components/Hero";
import Rooms from "../components/Rooms";
import { Gallery, Pricing, Studio } from "../components/Studio";
import { HomeUpdate } from "../components/MorePages";
import { Reveal, SectionLabel } from "../components/shared";

const EXPLORE = [
  { label: "ROOM TOURS", title: "See every room.", to: "/rooms#room-tour" },
  { label: "PA HIRE / STORAGE", title: "Gear on demand.", to: "/services-4" },
  { label: "ABOUT", title: "Meet the team.", to: "/about-3" },
  { label: "CONTACT US", title: "Say hello.", to: "/contact-3" },
];

export default function Home({
  ready,
  onBook,
  onPhoto,
}: {
  ready: boolean;
  onBook: (roomId?: string) => void;
  onPhoto: (index: number) => void;
}) {
  return (
    <>
      <Hero ready={ready} onBook={() => onBook()} />
      <HomeUpdate />
      <Studio onPhoto={onPhoto} />
      <Rooms onBook={onBook} onPhoto={onPhoto} />
      <section className="explore-section" aria-labelledby="explore-heading">
        <div className="page-width">
          <Reveal className="explore-heading">
            <SectionLabel>MORE FROM THE BOOTH</SectionLabel>
            <h2 id="explore-heading">Have a look around.</h2>
          </Reveal>
          <div className="explore-grid">
            {EXPLORE.map((item, index) => (
              <Reveal key={item.to} delay={index * 0.07}>
                <Link className="explore-card" to={item.to}>
                  <span>{item.label}</span>
                  <strong>{item.title}</strong>
                  <ArrowUpRight size={19} aria-hidden="true" />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <Gallery onPhoto={onPhoto} homeLayout />
      <Pricing onBook={onBook} />
    </>
  );
}
