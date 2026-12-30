import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Maximize2 } from "lucide-react";
import { Link } from "react-router-dom";
import { EXTRAS, GALLERY, ROOMS, ROOM_VIDEOS } from "../data";
import { asset } from "../utils/asset";
import { message } from "../utils/api";
import { roomsApi } from "../api/rooms";
import AutoVideo from "./AutoVideo";
import { ArcGallery } from "./ui/arc-gallery";
import { Reveal, SectionLabel } from "./shared";

export function Studio({ onPhoto }: { onPhoto: (index: number) => void }) {
  return (
    <section
      id="why"
      className="studio-section section-space"
      aria-labelledby="studio-heading"
    >
      <div className="page-width">
        <Reveal className="studio-introduction">
          <div>
            <SectionLabel>A HOME FOR YOUR NEXT IDEA</SectionLabel>
            <h2 id="studio-heading" className="display-heading">
              A little space.
              <br />A lot of possibility.
            </h2>
          </div>
          <div className="studio-intro-copy">
            <p>
              Rehearse. Write. Get lost in it. Five welcoming spaces in
              Dandenong for every kind of musician.
            </p>
            <button className="text-link" onClick={() => onPhoto(0)}>
              View the gallery <ArrowUpRight size={17} />
            </button>
          </div>
        </Reveal>
        <div className="studio-photo-pair">
          {[0, 1].map((index) => (
            <Reveal key={index} delay={index * 0.12}>
              <figure>
                <button
                  className="editorial-photo"
                  onClick={() => onPhoto(index)}
                  aria-label={`View photo: ${GALLERY[index].title}`}
                >
                  <img
                    src={GALLERY[index].src}
                    alt={GALLERY[index].alt}
                    loading="lazy"
                  />
                </button>
                <figcaption>
                  <span>{GALLERY[index].title}</span>
                  <span>
                    0{index + 1} <ArrowUpRight size={14} />
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

type GalleryTile =
  | { kind: "photo"; index: number; shape: string }
  | { kind: "video" }
  | { kind: "stat" };

const GALLERY_TILES: GalleryTile[] = [
  { kind: "photo", index: 0, shape: "bento-hero" },
  { kind: "photo", index: 1, shape: "bento-tall" },
  { kind: "photo", index: 2, shape: "bento-square" },
  { kind: "photo", index: 3, shape: "bento-square" },
  { kind: "photo", index: 4, shape: "bento-square" },
  { kind: "photo", index: 5, shape: "bento-square" },
  { kind: "photo", index: 6, shape: "bento-feature" },
  { kind: "video" },
  { kind: "photo", index: 7, shape: "bento-square" },
  { kind: "photo", index: 8, shape: "bento-square" },
  { kind: "photo", index: 9, shape: "bento-square" },
  { kind: "photo", index: 10, shape: "bento-square" },
  { kind: "photo", index: 11, shape: "bento-square" },
  { kind: "photo", index: 12, shape: "bento-square" },
  { kind: "stat" },
  { kind: "photo", index: 13, shape: "bento-square" },
  { kind: "photo", index: 14, shape: "bento-square" },
  { kind: "photo", index: 15, shape: "bento-square" },
];

const HOME_GALLERY_PHOTOS = GALLERY.map((photo) => ({
  image: photo.src,
  alt: photo.alt,
  title: photo.title,
  caption: photo.tag,
}));

export function Gallery({
  onPhoto,
  homeLayout = false,
}: {
  onPhoto: (index: number) => void;
  homeLayout?: boolean;
}) {
  return (
    <section
      id="gallery"
      className="gallery-section section-space"
      aria-labelledby="gallery-heading"
    >
      <div className="page-width">
        <Reveal className="gallery-heading-row">
          <div className="gallery-heading-main">
            <SectionLabel>INSIDE THE BOOTH</SectionLabel>
            <h2 id="gallery-heading" className="display-heading">
              The rooms, in pictures.
            </h2>
          </div>
          <div className="gallery-heading-aside">
            <span className="gallery-count">
              <span className="gallery-count-dot" aria-hidden="true" />
              {GALLERY.length} {homeLayout ? "PHOTOS" : "FRAMES & FILMS"}
            </span>
            <p>Hover to preview. Click to open full-screen.</p>
          </div>
        </Reveal>

        {homeLayout ? (
          <>
            <ArcGallery
              className="gallery-arc"
              items={HOME_GALLERY_PHOTOS}
              onSelect={onPhoto}
              pinOnScroll
              curve={0.45}
              split={0.2}
              parallax={0.6}
              ratio={1.6}
              accent="#231f20"
              ink="#5d686b"
              cursor={
                <span className="arc-cursor">
                  <span>View</span>
                </span>
              }
            />
            <div className="gallery-mobile-carousel" aria-label="Room photos carousel">
              <div className="gallery-mobile-track">
                {[...GALLERY, ...GALLERY].map((photo, idx) => {
                  const realIndex = idx % GALLERY.length;
                  return (
                    <button
                      type="button"
                      key={`${photo.src}-${idx}`}
                      className="gallery-mobile-slide"
                      onClick={() => onPhoto(realIndex)}
                      aria-label={`View photo: ${photo.title}`}
                    >
                      <img src={photo.src} alt={photo.alt} loading="lazy" />
                      <span className="gallery-mobile-cap">
                        <strong>{photo.title}</strong>
                        <small>{photo.tag}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="gallery-grid">
            {GALLERY_TILES.map((tile) => {
              if (tile.kind === "video") {
                return (
                  <Reveal
                    key="gallery-video"
                    delay={0.08}
                    className="gallery-tile bento-wide gallery-video-tile"
                  >
                    <Link to="/rooms#room-tour" aria-label="Watch the rehearsal room tours">
                      <AutoVideo
                        src={ROOM_VIDEOS[1].src}
                        poster={GALLERY[0].src}
                        label="Aqua Room tour preview"
                        control={false}
                      />
                      <span className="gallery-video-copy">
                        <span className="gallery-video-label">NOW SHOWING</span>
                        <strong>See the rooms in motion.</strong>
                        <span className="gallery-video-link">
                          Watch the tours <ArrowUpRight size={14} />
                        </span>
                      </span>
                    </Link>
                  </Reveal>
                );
              }
              if (tile.kind === "stat") {
                return (
                  <Reveal
                    key="gallery-stat"
                    delay={0.08}
                    className="gallery-tile bento-wide gallery-stat-tile"
                  >
                    <span className="gallery-stat-number">05</span>
                    <span className="gallery-stat-copy">
                      rooms, each with a PA, mics and room to breathe.
                    </span>
                    <Link to="/rooms#room-tour" className="text-link">
                      Take the tour <ArrowUpRight size={15} />
                    </Link>
                  </Reveal>
                );
              }
              const photo = GALLERY[tile.index];
              return (
                <Reveal
                  key={photo.src}
                  delay={(tile.index % 3) * 0.08}
                  className={`gallery-tile gallery-item ${tile.shape}`}
                >
                  <figure>
                    <button
                      className="gallery-photo"
                      onClick={() => onPhoto(tile.index)}
                      aria-label={`View photo: ${photo.title}`}
                    >
                      <img src={photo.src} alt={photo.alt} loading="lazy" />
                      <span className="gallery-zoom" aria-hidden="true">
                        <Maximize2 size={15} /> View full screen
                      </span>
                    </button>
                    <figcaption>
                      <span className="gallery-tag">{photo.tag}</span>
                      <span className="gallery-caption-title">{photo.title}</span>
                      <span className="gallery-index">
                        {String(tile.index + 1).padStart(2, "0")}
                      </span>
                    </figcaption>
                  </figure>
                </Reveal>
              );
            })}
          </div>
        )}

        <div className="gallery-footer">
          <p>Every room is air-conditioned, PA-ready and yours for a session.</p>
          <Link to="/rooms" className="text-link">
            Meet the rooms <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

type ApiRoom = { id: number; name: string; slug: string; day_price: string | number; night_weekend_price: string | number; pricing_mode: string; hourly_rate: string | number | null };
type PriceRow = { id: string; name: string; color: string; day: string; night: string; image: string | null; sort: number };

export function Pricing({ onBook }: { onBook: (roomId?: string) => void }) {
  const [hovered, setHovered] = useState<PriceRow | null>(null);
  const [apiRows, setApiRows] = useState<PriceRow[] | null>(null);
  const [ratesError, setRatesError] = useState("");
  const preview = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    roomsApi.list<ApiRoom>()
      .then(rooms => {
        if (!active) return;
        setApiRows(rooms.map(room => {
          const visual = ROOMS.find(r => room.slug === r.id || room.slug === r.id + "-room");
          return {
            id: String(room.id),
            name: room.name,
            color: visual?.color || "#888",
            day: room.pricing_mode === "hourly" ? `${Number(room.hourly_rate ?? 0).toFixed(2)} AUD/hr` : `$${Number(room.day_price).toFixed(2)}`,
            night: room.pricing_mode === "hourly" ? `${Number(room.hourly_rate ?? 0).toFixed(2)} AUD/hr` : `$${Number(room.night_weekend_price).toFixed(2)}`,
            image: visual?.image ?? null,
            sort: Number(visual?.number ?? 99),
          };
        }).sort((a, b) => a.sort - b.sort));
      })
      .catch(error => { if (active) setRatesError(message(error)); });
    return () => { active = false; };
  }, []);

  const rows = apiRows ?? [];

  function placePreview(event: { clientX: number; clientY: number }) {
    const element = preview.current;
    if (!element) return;
    const width = 224;
    const height = 148;
    const pad = 10;
    let x = event.clientX - width / 2;
    let y = event.clientY - height / 2;
    x = Math.max(pad, Math.min(x, window.innerWidth - width - pad));
    y = Math.max(pad, Math.min(y, window.innerHeight - height - pad));
    element.style.left = `${Math.round(x)}px`;
    element.style.top = `${Math.round(y)}px`;
  }

  function warmPreviews() {
    rows.forEach((room) => {
      if (!room.image) return;
      const image = new Image();
      image.src = room.image;
    });
  }

  return (
    <section
      id="pricing"
      className="pricing-section section-space"
      aria-labelledby="pricing-heading"
    >
      <div className="page-width pricing-layout">
        <Reveal className="pricing-photograph">
          <img
            src={asset("/images/amp-warm.jpg")}
            alt="Warm light falling on an amplifier and microphone, ready for a session"
            loading="lazy"
          />
          <p>Less setting up. More turning up.</p>
        </Reveal>
        <Reveal className="pricing-content" delay={0.1}>
          <SectionLabel>RATES &amp; BACKLINE</SectionLabel>
          <h2 id="pricing-heading" className="display-heading">
            Good music.
            <br />
            Straight-up rates.
          </h2>
          <p className="pricing-intro">
            Explore current rehearsal room rates.
          </p>
          {ratesError && <p role="alert">Unable to load room rates. {ratesError}</p>}
          {!apiRows && !ratesError && <p role="status">Loading room rates?</p>}
          {apiRows && apiRows.length === 0 && <p>No rooms are currently available.</p>}
          {apiRows && apiRows.length > 0 && <div className="price-table-scroll" onMouseEnter={warmPreviews}>
            <table className="price-table">
              <caption className="sr-only">
                Rehearsal room prices in Australian dollars per session
              </caption>
              <thead>
                <tr>
                  <th scope="col">ROOM</th>
                  <th scope="col">WEEKDAY DAY</th>
                  <th scope="col">NIGHT / WEEKEND</th>
                  <th scope="col">
                    <span className="sr-only">Book a room</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((room) => (
                    <tr
                      key={room.id}
                      className={
                        hovered?.id === room.id
                          ? "rate-row is-hovered"
                          : "rate-row"
                      }
                      onMouseEnter={(event) => {
                        setHovered(room);
                        placePreview(event);
                      }}
                      onMouseMove={placePreview}
                      onMouseLeave={() => setHovered(null)}
                    >
                      <th scope="row">
                        <span className="table-room">
                          <span
                            className="room-dot"
                            style={{ background: room.color }}
                          />
                          {room.name}
                        </span>
                      </th>
                      <td>{room.day}</td>
                      <td>{room.night}</td>
                      <td>
                        <button
                          className="table-book"
                          aria-label={`Plan a session in the ${room.name}`}
                          onClick={() => onBook(room.id)}
                        >
                          <ArrowUpRight size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>}
          <details className="gear-details">
            <summary>
              <span>Session times &amp; equipment hire</span>
              <ChevronDown size={18} />
            </summary>
            <div className="gear-content">
              <div className="session-times">
                <p>
                  <span>DAY SESSION</span>10:00am - 4:30pm
                </p>
                <p>
                  <span>NIGHT SESSION</span>5:00pm - 11:30pm
                </p>
              </div>
              <ul>
                {EXTRAS.map((extra) => (
                  <li key={extra.id}>
                    <span>
                      {extra.name}
                      <small>{extra.detail}</small>
                    </span>
                    <strong>${extra.price}</strong>
                  </li>
                ))}
              </ul>
              <button className="text-link" onClick={() => onBook()}>
                Plan a session <ArrowUpRight size={17} />
              </button>
            </div>
          </details>
          <p className="pricing-note">
            Prices in AUD. Check live rates and availability on the booking page. Backline hire is paid separately at the venue.
          </p>
        </Reveal>
      </div>
      <div
        ref={preview}
        className={hovered ? "rate-preview is-visible" : "rate-preview"}
        aria-hidden="true"
      >
        {hovered?.image && <img key={hovered.id} src={hovered.image} alt="" />}
      </div>
    </section>
  );
}
