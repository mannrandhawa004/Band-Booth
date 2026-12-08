import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { ROOM_VIDEOS } from "../data";
import AutoVideo from "./AutoVideo";
import { Reveal, SectionLabel } from "./shared";

export default function RoomTours({
  onBook,
}: {
  onBook: (roomId: string) => void;
}) {
  return (
    <section
      id="tour"
      className="tour-section section-space"
      aria-labelledby="tour-heading"
    >
      <div className="page-width">
        <Reveal className="tour-heading">
          <div>
            <SectionLabel>ROOM TOURS</SectionLabel>
            <h2 id="tour-heading" className="display-heading">
              Step inside every room.
            </h2>
          </div>
          <p className="tour-intro">
            Five custom-built, sound-proofed rehearsal rooms fitted with the
            gear you need for a productive rehearsal. Press play and have a look
            around.
          </p>
        </Reveal>

        <div className="tour-grid">
          {ROOM_VIDEOS.map((room, index) => (
            <Reveal
              key={room.id}
              className="tour-video"
              delay={(index % 3) * 0.08}
            >
              <AutoVideo
                src={room.src}
                label={`${room.name} rehearsal room tour`}
                className="tour-video-frame"
              />
              <div className="tour-video-info">
                <div>
                  <span className="tour-video-index">
                    ROOM {room.number} &middot; {room.size}
                  </span>
                  <h3>{room.name}</h3>
                </div>
                <button className="text-link" onClick={() => onBook(room.id)}>
                  Book <ArrowUpRight size={15} />
                </button>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="tour-gear">
          <p>
            <strong>In every room:</strong> RCF HD12 powered speakers (1200W),
            Yamaha mixing desks, five microphones, XLR cables and mic stands.
            Air-conditioned and acoustically treated.
          </p>
          <Link to="/pricing" className="text-link">
            See rates &amp; gear <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
