import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Clock3, Mic2, Music2, Speaker } from "lucide-react";
import { DAY_RATE, ROOMS, ROOM_VIDEOS } from "../data";
import "./Rooms.css";

export default function RoomsPage({ onBook }: {
  onBook: (roomId?: string) => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const roomParam = searchParams.get("room");
  const initialIndex = Math.max(0, ROOMS.findIndex(item => item.id === roomParam));
  const [selected, setSelected] = useState(initialIndex);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const room = ROOMS[selected];
  const tour = ROOM_VIDEOS.find(video => video.id === room.id);

  useEffect(() => {
    if (!roomParam) return;
    const matchIndex = ROOMS.findIndex(item => item.id === roomParam);
    if (matchIndex >= 0) setSelected(matchIndex);
  }, [roomParam]);

  function selectRoom(index: number) {
    setSelected(index);
    setSearchParams({ room: ROOMS[index].id }, { replace: true, state: { keepScroll: true } });
  }

  function selectWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % ROOMS.length;
    else if (event.key === "ArrowLeft") next = (index + ROOMS.length - 1) % ROOMS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = ROOMS.length - 1;
    else return;
    event.preventDefault();
    selectRoom(next);
    tabs.current[next]?.focus();
  }

  return (
    <section className="rooms-page page-width" aria-labelledby="rooms-title">
      <div className="rooms-page-heading">
        <div>
          <p className="section-label">REHEARSAL ROOMS / DANDENONG</p>
          <h1 id="rooms-title" className="display-heading">Find your room.<br /><span>Make some noise.</span></h1>
        </div>
        <div className="rooms-page-intro">
          <p>Five rooms to find your sound. Choose your space, bring your band, and settle in for a full session.</p>
          <a className="text-link" href="#room-tour">Watch this room's tour <ArrowUpRight size={17} /></a>
        </div>
      </div>

      <div className="rooms-picker" role="tablist" aria-label="Choose a rehearsal room">
        {ROOMS.map((item, index) => (
          <button
            key={item.id}
            ref={element => { tabs.current[index] = element; }}
            type="button" role="tab" id={"rooms-choice-" + item.id}
            aria-selected={selected === index} aria-controls="rooms-detail"
            tabIndex={selected === index ? 0 : -1}
            onClick={() => selectRoom(index)} onKeyDown={event => selectWithKeyboard(event, index)}
          >
            {item.image && <img src={item.image} alt="" loading="lazy" />}
            <span><i style={{ background: item.color }} aria-hidden="true" />{item.name.replace(" Room", "")}</span>
          </button>
        ))}
      </div>

      <div className="rooms-detail" id="rooms-detail" role="tabpanel" aria-labelledby={"rooms-choice-" + room.id} tabIndex={0}>
        <div className="rooms-main-photo">
          {room.image && <img key={room.id} src={room.image} alt={"Inside the " + room.name + " rehearsal space"} />}
          <div className="rooms-photo-caption"><span>{room.character}</span></div>
        </div>
        <div className="rooms-booking-card">
          <p className="section-label">YOUR REHEARSAL SPACE</p>
          <h2>{room.name}</h2>
          <p className="rooms-card-description">{room.description}</p>
          <div className="rooms-session"><Clock3 size={17} /><span>6.5-hour sessions, every day</span></div>
          <dl className="rooms-prices">
            <div><dt>Weekday day session</dt><dd>${DAY_RATE}<small> AUD</small></dd></div>
            <div><dt>Evenings &amp; weekends</dt><dd>${room.nightRate}<small> AUD</small></dd></div>
          </dl>
          <div className="rooms-time-options"><span><b>Day</b>10:00 am – 4:30 pm</span><span><b>Evening</b>5:00 pm – 11:30 pm</span></div>
          {room.id === "green" && <p className="rooms-lighting">Stage lighting available · +$15 per session</p>}
          <button className="button button-coral rooms-book-button" onClick={() => onBook(room.id)}>Book {room.name} <ArrowUpRight size={20} /></button>
          <Link className="rooms-rates-link" to="/book">Check live availability <ArrowUpRight size={15} /></Link>
        </div>
        {tour && (
          <section className="rooms-tour" id="room-tour" aria-labelledby="room-tour-title">
            <div className="rooms-tour-copy">
              <p className="section-label">TAKE A LOOK AROUND</p>
              <h2 id="room-tour-title">Inside the {room.name}.</h2>
              <p>Get a feel for your space before your next rehearsal. Press play to explore this room.</p>
            </div>
            <video key={tour.id} className="rooms-tour-video" controls playsInline preload="none" poster={room.image ?? undefined} aria-label={room.name + " video tour"}>
              <source src={tour.src} type="video/mp4" />
              Your browser does not support video playback. <a href={tour.src}>Open the {room.name} tour</a>.
            </video>
          </section>
        )}
      </div>

      <div className="rooms-included">
        <div><p className="section-label">READY WHEN YOU ARE</p><h2>Plug in. Play on.</h2><p>Included in every room.</p></div>
        <ul>
          <li><Speaker size={24} aria-hidden="true" /><div><strong>PA &amp; mixing desk</strong><span>Your sound, ready to go.</span></div></li>
          <li><Mic2 size={24} aria-hidden="true" /><div><strong>5 microphones</strong><span>Stands and mic leads included.</span></div></li>
          <li><Music2 size={24} aria-hidden="true" /><div><strong>The essentials</strong><span>2 music stands and 3 instrument cables.</span></div></li>
        </ul>
      </div>
    </section>
  );
}
