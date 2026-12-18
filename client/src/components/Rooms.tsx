import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { GALLERY, ROOMS } from "../data";
import { message } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { Reveal, SectionLabel } from "./shared";

type ApiRoom = {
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

// Visual details (photos, colours) live in the frontend; every piece of
// content — names, dimensions, descriptions and prices — comes from the API.
type DisplayRoom = {
  id: string;
  number: string;
  name: string;
  color: string;
  width: number;
  depth: number;
  nightRate: number;
  image: string | null;
  description: string;
  pricingMode: string;
  hourlyRate: number | null;
  dayRate: number;
};

const NUMBER_WORDS = [
  "NO",
  "ONE",
  "TWO",
  "THREE",
  "FOUR",
  "FIVE",
  "SIX",
  "SEVEN",
  "EIGHT",
  "NINE",
  "TEN",
];

function parseDimensions(dimensions: string | null | undefined) {
  const match = (dimensions || "").match(
    /(\d+(?:\.\d+)?)\s*m?\s*[x\u00d7]\s*(\d+(?:\.\d+)?)/i,
  );
  return match
    ? { width: Number(match[1]), depth: Number(match[2]) }
    : { width: 5.5, depth: 6 };
}

function toDisplayRooms(apiRooms: ApiRoom[]): DisplayRoom[] {
  return apiRooms.map((apiRoom, index) => {
    const visual = ROOMS.find(
      (item) =>
        apiRoom.slug === item.id ||
        apiRoom.slug === item.id + "-room" ||
        apiRoom.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
    );
    const { width, depth } = parseDimensions(apiRoom.dimensions);
    return {
      id: String(apiRoom.id),
      number: String(index + 1).padStart(2, "0"),
      name: apiRoom.name,
      color: visual?.color ?? "#888888",
      width,
      depth,
      nightRate: Number(apiRoom.night_weekend_price ?? 0),
      image: visual?.image ?? null,
      description: apiRoom.description || "",
      pricingMode: apiRoom.pricing_mode,
      hourlyRate:
        apiRoom.hourly_rate == null ? null : Number(apiRoom.hourly_rate),
      dayRate: Number(apiRoom.day_price ?? 0),
    };
  });
}

function RoomPlan({ room }: { room: DisplayRoom }) {
  const width = room.width * 37;
  const height = room.depth * 37;
  const x = (440 - width) / 2;
  const y = (380 - height) / 2;
  return (
    <div
      className="room-plan"
      style={{ "--room-color": room.color } as CSSProperties}
    >
      <svg
        viewBox="0 -15 440 420"
        role="img"
        aria-label={`Illustrative floor plan for the ${room.name}, ${room.width} by ${room.depth} metres`}
      >
        <defs>
          <pattern
            id={`grid-${room.id}`}
            width="18"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 18 0 L 0 0 0 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.3"
              opacity="0.25"
            />
          </pattern>
        </defs>
        <rect
          x="0"
          y="-15"
          width="440"
          height="420"
          fill={`url(#grid-${room.id})`}
        />
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          fill="var(--room-color)"
          fillOpacity="0.09"
          stroke="var(--room-color)"
          strokeWidth="5"
        />
        <path
          d={`M ${x + 45} ${y + height} h 43`}
          stroke="#edf0e9"
          strokeWidth="7"
        />
        <path
          d={`M ${x + 45} ${y + height} v -43 a 43 43 0 0 1 43 43`}
          stroke="var(--room-color)"
          fill="none"
          strokeWidth="1.5"
        />
        <path
          d={`M ${x} ${y - 20} h ${width} M ${x} ${y - 24} v 8 M ${x + width} ${y - 24} v 8`}
          stroke="currentColor"
          strokeWidth="0.8"
        />
        <text x="220" y={y - 30} textAnchor="middle" className="plan-dimension">
          {room.width}m
        </text>
        <text x={x + width + 16} y="195" className="plan-dimension">
          {room.depth}m
        </text>
        <text x="220" y="182" textAnchor="middle" className="plan-name">
          {room.name.toUpperCase()}
        </text>
        <text x="220" y="208" textAnchor="middle" className="plan-area">
          {(room.width * room.depth).toFixed(1)} m&sup2;
        </text>
      </svg>
      <p>Illustrative layout. Room photography coming soon.</p>
    </div>
  );
}

export default function Rooms({
  onBook,
  onPhoto,
}: {
  onBook: (roomId: string) => void;
  onPhoto: (index: number) => void;
}) {
  const [rooms, setRooms] = useState<DisplayRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    roomsApi.list<ApiRoom>()
      .then((apiRooms) => {
        if (!active) return;
        setRooms(toDisplayRooms(apiRooms));
        setSelected(0);
      })
      .catch((e) => {
        if (active) setError(message(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const room = rooms[selected];
  const countLabel =
    NUMBER_WORDS[rooms.length] ?? String(rooms.length);

  function changeTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % rooms.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + rooms.length) % rooms.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = rooms.length - 1;
    else return;
    event.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <section
      id="rooms"
      className="rooms-section section-space"
      aria-labelledby="rooms-heading"
    >
      <div className="page-width">
        <Reveal className="section-heading-row">
          <div>
            <SectionLabel>{countLabel} ROOMS. YOUR OWN RHYTHM.</SectionLabel>
            <h2 id="rooms-heading" className="display-heading">
              Find your room.
            </h2>
          </div>
          <Link to="/book" className="text-link">
            Check live availability <ArrowUpRight size={17} />
          </Link>
        </Reveal>

        {error ? (
          <p role="alert">{error}</p>
        ) : loading ? (
          <p role="status">Loading rooms.</p>
        ) : rooms.length === 0 ? (
          <p>No rooms are currently available.</p>
        ) : (
          <>
            <div
              className="room-tabs"
              role="tablist"
              aria-label="Explore rehearsal rooms"
            >
              {rooms.map((item, index) => (
                <button
                  key={item.id}
                  ref={(element) => {
                    tabRefs.current[index] = element;
                  }}
                  id={`room-tab-${item.id}`}
                  role="tab"
                  aria-selected={index === selected}
                  aria-controls="room-panel"
                  tabIndex={index === selected ? 0 : -1}
                  onClick={() => setSelected(index)}
                  onKeyDown={(event) => changeTab(event, index)}
                  className={
                    index === selected ? "room-tab is-active" : "room-tab"
                  }
                >
                  <span className="room-dot" style={{ background: item.color }} />
                  {item.name}
                </button>
              ))}
            </div>

            <div
              id="room-panel"
              role="tabpanel"
              tabIndex={0}
              aria-labelledby={`room-tab-${room.id}`}
            >
              <motion.div
                key={room.id}
                className="room-feature"
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="room-visual">
                  {room.image ? (
                    <button
                      className="room-photo-button"
                      aria-label={`View full photo of the ${room.name}`}
                      onClick={() => {
                        const index = GALLERY.findIndex(
                          (photo) => photo.src === room.image,
                        );
                        if (index >= 0) onPhoto(index);
                      }}
                    >
                      <img
                        src={room.image}
                        alt={`Inside the ${room.name} at The Band Booth, with acoustic wall and ceiling treatment`}
                        loading="lazy"
                      />
                    </button>
                  ) : (
                    <RoomPlan room={room} />
                  )}
                </div>
                <div className="room-info">
                  <div className="room-identity">
                    <p className="room-kicker">
                      ROOM {room.number} <span>/</span> {room.width}m &times;{" "}
                      {room.depth}m
                    </p>
                    <h3>{room.name}</h3>
                    {room.description && (
                      <p className="room-description">{room.description}</p>
                    )}
                  </div>
                  <div className="room-rate">
                    {room.pricingMode === "hourly" ? (
                      <div className="room-price">
                        <span className="price-value">
                          ${room.hourlyRate?.toFixed(2) ?? "0.00"}
                        </span>
                        <span>/ hour</span>
                      </div>
                    ) : (
                      <>
                        <div className="room-price">
                          <span className="price-value">${room.dayRate}</span>
                          <span>/ weekday session</span>
                        </div>
                        <p className="room-evening">
                          Night &amp; weekends ${room.nightRate}
                        </p>
                      </>
                    )}
                  </div>
                  <button
                    className="button button-dark"
                    onClick={() => onBook(room.id)}
                  >
                    Book the {room.name.replace(" Room", "")} Room{" "}
                    <ArrowUpRight size={19} />
                  </button>
                </div>
              </motion.div>
            </div>
            <div className="rooms-bottom">
              <p>Air-conditioned. High-end PA. Room to be yourself.</p>
              <Link to="/hire" className="text-link">
                Explore PA &amp; gear hire <ArrowUpRight size={16} />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
