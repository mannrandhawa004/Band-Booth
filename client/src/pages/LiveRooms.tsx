import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { message } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { ROOMS, ROOM_VIDEOS } from "../data";
import "./Rooms.css";

type Room = {
  id: number;
  name: string;
  slug: string;
  dimensions: string | null;
  description: string | null;
  included_equipment: string | null;
  day_price: string | number;
  night_weekend_price: string | number;
  pricing_mode: string;
  hourly_rate: string | number | null;
};

export default function LiveRooms({ onBook }: { onBook: (id?: string) => void }) {
  const [search, setSearch] = useSearchParams();
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [detailCache, setDetailCache] = useState<Record<number, Room>>({});
  const fetchedIds = useRef<Set<number>>(new Set());
  const [error, setError] = useState("");
  const requested = search.get("room");
  const selected = rooms?.find(item => String(item.id) === requested || item.slug === requested || item.slug === requested + "-room") || rooms?.[0];
  const detail = selected ? (detailCache[selected.id] ?? selected) : null;

  useEffect(() => {
    let active = true;
    roomsApi.list<Room>().then(items => { if (active) setRooms(items); }).catch(e => { if (active) setError(message(e)); });
    ROOMS.forEach(r => {
      if (r.image) {
        const img = new Image();
        img.src = r.image;
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selected || fetchedIds.current.has(selected.id)) return;
    fetchedIds.current.add(selected.id);
    let active = true;
    roomsApi
      .detail(selected.id)
      .then(r => {
        if (!active || !r.data?.data) return;
        setDetailCache(prev => ({ ...prev, [selected.id]: r.data.data }));
      })
      .catch(() => {
        // Already showing room data from list; allow retry on next visit.
        fetchedIds.current.delete(selected.id);
      });
    return () => { active = false; };
  }, [selected?.id]);

  const visual = detail && ROOMS.find(item => detail.slug === item.id + "-room" || detail.slug === item.id);
  const tour = visual && ROOM_VIDEOS.find(item => item.id === visual.id);
  return <section className="rooms-page page-width" aria-labelledby="rooms-title">
    <div className="rooms-page-heading"><div><p className="section-label">REHEARSAL ROOMS / DANDENONG</p><h1 id="rooms-title" className="display-heading">Find your room.<br /><span>Make some noise.</span></h1></div><div className="rooms-page-intro"><p>Choose your space, bring your band, and settle in for a session.</p></div></div>
    {error && <p role="alert">{error}</p>}
    {!rooms && !error && <p role="status">Loading rooms…</p>}
    {rooms?.length === 0 && <p>No rooms are currently available.</p>}
    {rooms && rooms.length > 0 && <div className="rooms-picker" aria-label="Choose a rehearsal room">{rooms.map(item => { const photo = ROOMS.find(r => item.slug === r.id + "-room" || item.slug === r.id); return <button type="button" key={item.id} aria-pressed={selected?.id === item.id} className={selected?.id === item.id ? "is-current" : undefined} onClick={() => setSearch({ room: String(item.id) }, { replace: true, state: { keepScroll: true } })}>{photo?.image && <img src={photo.image} alt="" loading="lazy" />}<span>{item.name}</span></button>; })}</div>}
    {detail && <div className="rooms-detail">
      <div className="rooms-main-photo">{visual?.image && <img src={visual.image} alt={"Inside the " + detail.name} />}</div>
      <div className="rooms-booking-card"><p className="section-label">YOUR REHEARSAL SPACE</p><h2>{detail.name}</h2>{detail.description && <p className="rooms-card-description">{detail.description}</p>}{detail.dimensions && <div className="room-detail-meta"><span>ROOM SIZE</span><strong>{detail.dimensions}</strong></div>}{detail.included_equipment && <div className="room-detail-meta"><span>INCLUDED EQUIPMENT</span><p>{detail.included_equipment}</p></div>}
        <dl className="rooms-prices">{detail.pricing_mode === "hourly" ? <div><dt>Hourly rate</dt><dd>{Number(detail.hourly_rate).toFixed(2)}<small> AUD</small></dd></div> : <><div><dt>Weekday day session</dt><dd>{Number(detail.day_price).toFixed(2)}<small> AUD</small></dd></div><div><dt>Evenings &amp; weekends</dt><dd>{Number(detail.night_weekend_price).toFixed(2)}<small> AUD</small></dd></div></>}</dl>
        <button className="button button-coral rooms-book-button" onClick={() => onBook(String(detail.id))}>Book {detail.name} <ArrowUpRight size={20} /></button><Link className="rooms-rates-link" to={"/book?room=" + detail.id}>Check live availability <ArrowUpRight size={15} /></Link>
      </div>
      {tour && <section className="rooms-tour" id="room-tour"><div className="rooms-tour-copy"><p className="section-label">TAKE A LOOK AROUND</p><h2>Inside the {detail.name}.</h2><p>Get a feel for your space before your next rehearsal.</p></div><video key={tour.src} className="rooms-tour-video" controls playsInline preload="none" poster={visual?.image ?? undefined} aria-label={detail.name + " video tour"}><source src={tour.src} type="video/mp4" /></video></section>}
    </div>}
  </section>;
}

