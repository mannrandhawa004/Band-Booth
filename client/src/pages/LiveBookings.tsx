import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Check, CheckCircle2, Clock3, MapPin, Search, ShieldCheck, X } from "lucide-react";
import { message, type PaginationMeta } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { instrumentsApi } from "../api/instruments";
import { bookingsApi } from "../api/bookings";
import { settingsApi } from "../api/settings";
import { useAccountUser, useAuthSession } from "../utils/auth";
import { ROOMS } from "../data";
import "./BookingWorkspace.css";

type Settings = Record<string, unknown> & {
  is_user_panel_visible?: boolean | string;
  is_fixed_hours?: boolean | string;
  fixed_booking_hours?: number | string;
  studio_timezone?: string;
};
type Room = {
  id: number;
  slug?: string;
  name: string;
  dimensions?: string | null;
  capacity?: number | null;
  description?: string | null;
  included_equipment?: string | null;
  day_price?: string | number | null;
  night_weekend_price?: string | number | null;
  hourly_rate?: string | number | null;
  pricing_mode?: string | null;
  status?: string;
};
type CatalogInstrument = {
  id: number;
  name: string;
  category?: string | null;
  description?: string | null;
  price: string | number;
  total_quantity?: number;
  maintenance_quantity?: number;
  usable_quantity?: number;
  status?: string;
};
type AvailableInstrument = CatalogInstrument & {
  available_quantity: number;
  booked_quantity?: number;
};
type BookedSlot = { start_time: string; end_time: string; duration_hours?: number };
type Availability = {
  booking_rules?: {
    studio_timezone?: string;
    is_user_panel_visible?: boolean | string;
    is_fixed_hours?: boolean | string;
    fixed_booking_hours?: number | string;
  };
  booked_slots: BookedSlot[];
  loading?: boolean;
  error?: string;
};
type Session = {
  id: string;
  name: string;
  label: string;
  start: string;
  end: string;
  startHour: number;
  endHour: number;
  duration: number;
};
type Selection = { roomId: number; date: string; session: Session };
type SlotState = {
  available: boolean;
  kind: "available" | "booked" | "past" | "loading" | "error";
  label: string;
  hint: string;
  reason: string | null;
  price: number;
};
type Booking = {
  id: number;
  booking_code: string;
  user_id?: number;
  user_email?: string;
  room_id?: number;
  room_name: string;
  room_dimensions?: string | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  duration_hours?: number;
  room_price?: number | string;
  instruments_price?: number | string;
  total_price: number | string;
  status: string;
  notes?: string | null;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  created_at?: string;
  updated_at?: string;
  instruments?: { instrument_id: number; name: string; category?: string | null; quantity: number; unit_price?: number }[];
};
type Step = "board" | "details" | "payment" | "confirmation";
type CalendarView = "Day" | "Month";

const pad2 = (n: number) => String(n).padStart(2, "0");
const time = (h: number) => `${pad2(h)}:00:00`;
const label = (t: string) => String(t || "").slice(0, 5);
const hourOf = (t: string) => Number(String(t || "").slice(0, 2));
const money = (n: number) => `$${Number(n || 0).toFixed(2)}`;
const HOLD_MINUTES = 10;
const BOOKING_WINDOW_DAYS = 28;

function asBool(value: unknown) {
  return value === true || value === "true" || value === 1 || value === "1";
}
function asNumber(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
function zoneToday(tz: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
function zoneHour(tz: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
    return Number(parts.find((part) => part.type === "hour")?.value || 0);
  } catch {
    return new Date().getHours();
  }
}
function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
function niceDate(date: string) {
  if (!date) return "Choose a date";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
function shortDate(date: string) {
  if (!date) return "Choose a date";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
function compactDate(date: string) {
  if (!date) return "";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
function weekday(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-AU", {
    weekday: "short",
    timeZone: "UTC",
  });
}
function formatDateTime(value: string | undefined, tz: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: tz,
  });
}
function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && aEnd > bStart;
}
function roomPrice(room: Room | null, date: string, startHour: number, endHour: number) {
  if (!room || !date || endHour <= startHour) return 0;
  if (room.pricing_mode === "hourly" && room.hourly_rate != null) {
    return Number((Number(room.hourly_rate) * (endHour - startHour)).toFixed(2));
  }
  const [year, month, day] = date.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const weekend = dayOfWeek === 0 || dayOfWeek === 6;
  const night = startHour >= 17 || endHour > 17;
  return Number(Number(weekend || night ? room.night_weekend_price || 0 : room.day_price || 0).toFixed(2));
}
function roomRateText(room: Room) {
  if (room.pricing_mode === "hourly" && room.hourly_rate != null) {
    return `${money(Number(room.hourly_rate))} per hour`;
  }
  if (room.day_price != null && room.night_weekend_price != null) {
    return `${money(Number(room.day_price))} weekday day · ${money(Number(room.night_weekend_price))} night/weekend`;
  }
  return "Price confirmed at booking";
}
function roomVisual(room: Room) {
  return ROOMS.find((item) =>
    room.slug === item.id ||
    room.slug === `${item.id}-room` ||
    room.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
  );
}
function statusClass(status: string) {
  const value = String(status || "").toLowerCase();
  if (value === "confirmed") return "bw-pill-confirmed";
  if (["cancelled", "refunded"].includes(value)) return "bw-pill-cancelled";
  if (value === "pending") return "bw-pill-blocked";
  return "";
}
function makeSession(id: string, name: string, startHour: number, endHour: number): Session | null {
  if (endHour <= startHour || endHour > 24) return null;
  const start = time(startHour);
  const end = time(endHour);
  return {
    id,
    name,
    start,
    end,
    startHour,
    endHour,
    duration: endHour - startHour,
    label: `${label(start)} – ${label(end)}`,
  };
}
function buildFixedSessions(fixedHours: number): Session[] {
  const duration = Math.min(24, Math.max(1, Math.round(fixedHours)));
  const definitions = [
    { id: "day", name: "Day session", start: 10 },
    { id: "night", name: "Night session", start: 17 },
  ];
  return definitions
    .map((item) => makeSession(item.id, item.name, item.start, item.start + duration))
    .filter((session): session is Session => session !== null);
}
function flexibleSession(start: number, end: number) {
  return makeSession("flex-" + start + "-" + end, "Your time", start, end)!;
}
function initialFlexibleSession(id: string | null) {
  const match = /^flex-([0-9]{1,2})-([0-9]{1,2})$/.exec(id || "");
  if (match && Number(match[1]) < Number(match[2]) && Number(match[2]) <= 24) {
    return flexibleSession(Number(match[1]), Number(match[2]));
  }
  return flexibleSession(10, 11);
}
function slotState(
  room: Room,
  session: Session,
  date: string,
  availability: Availability | undefined,
  today: string,
  currentHour: number,
): SlotState {
  const price = roomPrice(room, date, session.startHour, session.endHour);
  if (!availability || availability.loading) {
    return { available: false, kind: "loading", label: "Checking", hint: "Checking availability", reason: null, price };
  }
  if (availability.error) {
    return { available: false, kind: "error", label: "Unavailable", hint: "Unable to check availability", reason: availability.error, price };
  }
  const past = date < today || (date === today && session.startHour <= currentHour);
  if (past) {
    return { available: false, kind: "past", label: "Past", hint: "Already started", reason: "This time has already started", price };
  }
  const booked = (availability.booked_slots || []).some((slot) =>
    overlaps(session.start, session.end, slot.start_time, slot.end_time),
  );
  if (booked) {
    return { available: false, kind: "booked", label: "Booked", hint: "Already booked", reason: "This session is already booked", price };
  }
  return { available: true, kind: "available", label: "Available", hint: "Tap to select", reason: null, price };
}
function groupInstruments(items: AvailableInstrument[]) {
  const groups = new Map<string, AvailableInstrument[]>();
  items.forEach((item) => {
    const key = item.category || "Other";
    groups.set(key, [...(groups.get(key) || []), item]);
  });
  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
}
function mergeAvailability(previous: Record<string, Availability>, entries: Array<[string, Availability]>) {
  const next = { ...previous };
  entries.forEach(([key, value]) => {
    next[key] = value;
  });
  return next;
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="bw-modal" onCancel={close} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <header><h2>{title}</h2><button aria-label="Close dialog" onClick={close}>×</button></header>
      {children}
    </dialog>
  );
}

function Shell({ title, subtitle, active = "book", children }: { title: string; subtitle: string; active?: "book" | "bookings"; children: ReactNode }) {
  return (
    <section className="bw page-width">
      <div className="bw-heading">
        <div>
          <p className="bw-eyebrow">THE BAND BOOTH / REHEARSALS</p>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <nav>
          <Link to="/book" aria-current={active === "book" ? "page" : undefined}>Book a session</Link>
          <Link to="/account/bookings" aria-current={active === "bookings" ? "page" : undefined}>My bookings</Link>
        </nav>
      </div>
      {children}
    </section>
  );
}

function Access({ children }: { children: ReactNode }) {
  const user = useAccountUser();
  const location = useLocation();
  if (user === undefined) return <p role="status">Checking your account…</p>;
  if (!user) {
    return <Navigate to="/account" replace state={{ returnTo: location.pathname + location.search + location.hash, loginRequired: true }} />;
  }
  if (user.role !== "user") return <p>Please use a customer account to access bookings.</p>;
  return <>{children}</>;
}

function SlotStatusPill({ slot, selected }: { slot: SlotState; selected?: boolean }) {
  if (selected) {
    return <span className="bw-status-pill is-selected-pill"><Check size={13} aria-hidden="true" /> Selected</span>;
  }
  if (slot.available) {
    return <span className="bw-status-pill is-available-pill"><span className="bw-status-dot" aria-hidden="true" /> Available</span>;
  }
  return (
    <span className={`bw-status-pill is-unavailable-pill is-${slot.kind}`}>
      <X size={12} aria-hidden="true" /> {slot.label}
    </span>
  );
}

function SessionSummary({
  roomName,
  roomMeta,
  date,
  time: timeLabel,
  roomPrice: roomAmount,
  instrumentTotal,
  total,
  totalLabel = "Estimated total",
  code,
  status,
}: {
  roomName: string;
  roomMeta?: string | null;
  date: string;
  time: string;
  roomPrice: number;
  instrumentTotal: number;
  total: number;
  totalLabel?: string;
  code?: string;
  status?: string;
}) {
  return (
    <div className="bw-summary">
      <strong>{roomName}</strong>
      {roomMeta && <small className="bw-muted">{roomMeta}</small>}
      <span>{shortDate(date)} · {timeLabel}</span>
      {code && <span>Reference <b>{code}</b></span>}
      <span>Room session <b>{money(roomAmount)}</b></span>
      {instrumentTotal > 0 && <span>Instruments <b>{money(instrumentTotal)}</b></span>}
      <span>{status && <>Status <b style={{ textTransform: "capitalize" }}>{status}</b></>}</span>
      <span>{totalLabel} <b>{money(total)} AUD</b></span>
    </div>
  );
}

function SlotCard({
  session,
  slot,
  selected,
  rateLabel,
  onSelect,
}: {
  session: Session;
  slot: SlotState;
  selected: boolean;
  rateLabel: string;
  onSelect: () => void;
}) {
  const className = [
    "bw-slot",
    selected ? "is-selected bw-slot--selected" : slot.available ? "bw-slot--available" : `bw-slot--unavailable is-${slot.kind}`,
  ].join(" ");
  return (
    <button
      className={className}
      disabled={!slot.available}
      aria-pressed={selected}
      data-state={selected ? "selected" : slot.kind}
      aria-label={`${session.name} ${session.label}, ${selected ? "selected" : slot.available ? `available, ${money(slot.price)}. Tap to select` : `${slot.label}. ${slot.reason || ""}`}`}
      onClick={onSelect}
    >
      <span className="bw-slot-top"><strong>{session.name}</strong><SlotStatusPill slot={slot} selected={selected} /></span>
      <span className="bw-slot-time">{session.label}</span>
      <span className="bw-slot-bottom">
        <span className="bw-slot-price">{money(slot.price)}</span>
        <span className="bw-slot-cta">{selected ? "Continue →" : slot.available ? "Select →" : slot.hint}</span>
      </span>
      <small>{session.duration}h session · {rateLabel}</small>
    </button>
  );
}

export function BookingPage() {
  return (
    <Shell title="Make room for music." subtitle="Choose a room and a time. Live availability, pricing and instruments come from the studio.">
      <Access><BookingWorkspace /></Access>
    </Shell>
  );
}

function BookingWorkspace() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const sessionUser = useAuthSession();
  const initialRoom = useRef(params.get("room"));
  const initialDate = useRef(params.get("date"));
  const initialSession = useRef(params.get("session"));
  const [range, setRange] = useState(() => initialFlexibleSession(initialSession.current));
  const autoSelected = useRef(false);

  const [settings, setSettings] = useState<Settings | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [date, setDate] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(initialDate.current || "") ? initialDate.current! : "");
  const [filter, setFilter] = useState(initialRoom.current || "");
  const [view, setView] = useState<CalendarView>("Day");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [availability, setAvailability] = useState<Record<string, Availability>>({});
  const [monthFetching, setMonthFetching] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [step, setStep] = useState<Step>("board");
  const [error, setError] = useState("");
  const [infoRoom, setInfoRoom] = useState<Room | null>(null);
  const [instruments, setInstruments] = useState<AvailableInstrument[] | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [revision, setRevision] = useState(0);
  const availabilityRef = useRef(availability);
  availabilityRef.current = availability;
  const firstRevision = useRef(true);
  const monthRun = useRef(0);
  const prevStep = useRef<Step>(step);

  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [step]);

  const timezone = settings?.studio_timezone || "Australia/Melbourne";
  const today = useMemo(() => zoneToday(timezone), [timezone]);
  const currentHour = useMemo(() => zoneHour(timezone), [timezone]);
  const fixed = asBool(settings?.is_fixed_hours);
  const fixedHours = asNumber(settings?.fixed_booking_hours, 6);
  const maxDate = useMemo(() => addDays(today, BOOKING_WINDOW_DAYS), [today]);
  const sessions = useMemo(() => fixed ? buildFixedSessions(fixedHours) : [range], [fixed, fixedHours, range]);
  const monthDays = useMemo(() => Array.from({ length: BOOKING_WINDOW_DAYS + 1 }, (_, index) => addDays(today, index)), [today]);
  const shownRooms = useMemo(
    () => (filter ? rooms.filter((room) => String(room.id) === filter || room.slug === filter) : rooms),
    [rooms, filter],
  );
  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selection?.roomId) || null,
    [rooms, selection?.roomId],
  );
  const selectedAvailability = selection ? availability[`${selection.roomId}|${selection.date}`] : undefined;

  useEffect(() => {
    let live = true;
    Promise.all([settingsApi.user(), roomsApi.list<Room>()])
      .then(([settingsResponse, roomList]) => {
        if (!live) return;
        const nextSettings = (settingsResponse.data.data || {}) as Settings;
        setSettings(nextSettings);
        setRooms(roomList);
        const requestedRoom = initialRoom.current;
        const matched = roomList.find((room) => String(room.id) === requestedRoom || room.slug === requestedRoom);
        if (matched) setFilter(String(matched.id));
        if (!date) setDate(zoneToday(nextSettings.studio_timezone || "Australia/Melbourne"));
        if (!asBool(nextSettings.is_user_panel_visible)) setError("User bookings are currently unavailable. Please contact the studio.");
      })
      .catch((cause) => { if (live) setError(message(cause)); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const next = new URLSearchParams(params);
    const requestedRoom = selection ? String(selection.roomId) : filter;
    if (requestedRoom) next.set("room", requestedRoom); else next.delete("room");
    if (date) next.set("date", date); else next.delete("date");
    if (selection && step === "board") next.set("session", selection.session.id); else next.delete("session");
    if (next.toString() !== params.toString()) setParams(next, { replace: true, state: { keepScroll: true } });
    // params is intentionally omitted; this effect owns the URL updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, date, selection, step]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!date || shownRooms.length === 0) return;
    let live = true;
    const keys = shownRooms.map((room) => `${room.id}|${date}`);
    setAvailability((previous) => {
      const next = { ...previous };
      keys.forEach((key) => { next[key] = { booked_slots: next[key]?.booked_slots || [], loading: true }; });
      return next;
    });
    Promise.all(shownRooms.map(async (room): Promise<[string, Availability]> => {
      const key = `${room.id}|${date}`;
      try {
        const response = await roomsApi.availability(room.id, date);
        return [key, { ...(response.data.data || {}), booked_slots: response.data.data?.booked_slots || [], loading: false }];
      } catch (cause) {
        return [key, { booked_slots: [], loading: false, error: message(cause) }];
      }
    })).then((entries) => {
      if (live) setAvailability((previous) => mergeAvailability(previous, entries));
    });
    return () => { live = false; };
  }, [date, shownRooms, revision]);

  useEffect(() => {
    if (autoSelected.current || !date || shownRooms.length === 0 || !initialRoom.current || !initialSession.current) return;
    const room = rooms.find((item) => String(item.id) === initialRoom.current || item.slug === initialRoom.current);
    if (!room) return;
    const availabilityForRoom = availability[`${room.id}|${date}`];
    if (!availabilityForRoom || availabilityForRoom.loading) return;
    const session = sessions.find((item) => item.id === initialSession.current);
    if (!session) return;
    autoSelected.current = true;
    const slot = slotState(room, session, date, availabilityForRoom, today, currentHour);
    if (!slot.available) {
      setError(`${slot.reason || "That session is unavailable"}. Please choose another time.`);
      return;
    }
    setSelection({ roomId: room.id, date, session });
    setHoldExpiresAt(Date.now() + HOLD_MINUTES * 60_000);
    setError("");
  }, [date, rooms, shownRooms.length, availability, sessions, today, currentHour]);

  useEffect(() => {
    if (firstRevision.current) {
      firstRevision.current = false;
      return;
    }
    availabilityRef.current = {};
    setAvailability({});
  }, [revision]);

  useEffect(() => {
    if (view !== "Month" || rooms.length === 0) {
      setMonthFetching(false);
      return;
    }
    const run = ++monthRun.current;
    const missingDates = monthDays.filter((day) => rooms.some((room) => !availabilityRef.current[`${room.id}|${day}`]));
    if (missingDates.length === 0) return;
    setMonthFetching(true);
    void (async () => {
      try {
        for (let index = 0; index < missingDates.length; index += 4) {
          if (monthRun.current !== run) return;
          const batch = missingDates.slice(index, index + 4);
          await Promise.all(batch.map(async (day) => {
            const needed = rooms.filter((room) => !availabilityRef.current[`${room.id}|${day}`]);
            if (needed.length === 0) return;
            const entries = await Promise.all(needed.map(async (room): Promise<[string, Availability]> => {
              try {
                const response = await roomsApi.availability(room.id, day);
                return [`${room.id}|${day}`, { ...(response.data.data || {}), booked_slots: response.data.data?.booked_slots || [], loading: false }];
              } catch {
                return [`${room.id}|${day}`, { booked_slots: [], loading: false, error: "Unable to check availability" }];
              }
            }));
            if (monthRun.current === run) {
              setAvailability((previous) => mergeAvailability(previous, entries));
              availabilityRef.current = { ...availabilityRef.current, ...entries.reduce<Record<string, Availability>>((result, [key, value]) => {
                result[key] = value;
                return result;
              }, {}) };
            }
          }));
        }
        if (monthRun.current === run) setMonthFetching(false);
      } catch {
        if (monthRun.current === run) setMonthFetching(false);
      }
    })();
    return () => { monthRun.current += 1; };
  }, [view, rooms, monthDays, revision]);

  const selectionKey = selection ? `${selection.roomId}|${selection.date}|${selection.session.start}|${selection.session.end}` : "";
  useEffect(() => {
    setInstruments(null);
    setQuantities({});
    if (!selection) return;
    let live = true;
    instrumentsApi.available<AvailableInstrument>(selection.date, selection.session.start, selection.session.end)
      .then((items) => { if (live) setInstruments(items); })
      .catch((cause) => { if (live) setError(message(cause)); });
    return () => { live = false; };
    // selectionKey captures every field that affects instrument availability.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey, revision]);

  const getSlot = (room: Room, session: Session) =>
    slotState(room, session, date, availability[`${room.id}|${date}`], today, currentHour);
  const roomAvailabilityText = (room: Room) => {
    const state = availability[room.id + "|" + date];
    if (!state || state.loading) return "Checking availability";
    if (state.error) return "Availability unavailable";
    const free = sessions.filter((session) => getSlot(room, session).available).length;
    if (!fixed) return free ? "Available for your time" : getSlot(room, range).label;
    return free ? `${free} of ${sessions.length} available` : "Fully booked";
  };
  const daySummary = useMemo(() => {
    let free = 0;
    shownRooms.forEach((room) => {
      sessions.forEach((session) => {
        if (slotState(room, session, date, availability[`${room.id}|${date}`], today, currentHour).available) free += 1;
      });
    });
    return { free, total: shownRooms.length * sessions.length };
  }, [shownRooms, sessions, date, availability, today, currentHour]);
  const holdRemaining = Math.max(0, holdExpiresAt - now);
  const holdExpired = holdExpiresAt > 0 && holdRemaining <= 0;
  const instrumentTotal = (instruments || []).reduce(
    (sum, item) => sum + (quantities[item.id] || 0) * Number(item.price || 0),
    0,
  );
  const roomTotal = selectedRoom && selection
    ? roomPrice(selectedRoom, selection.date, selection.session.startHour, selection.session.endHour)
    : 0;
  const grandTotal = roomTotal + instrumentTotal;

  function chooseSlot(room: Room, session: Session) {
    const slot = getSlot(room, session);
    if (!slot.available) {
      setError(slot.reason || "That session is unavailable.");
      return;
    }
    const alreadySelected =
      selection?.roomId === room.id &&
      selection.date === date &&
      selection.session.id === session.id;
    if (alreadySelected) {
      beginBooking();
      return;
    }
    setSelection({ roomId: room.id, date, session });
    setHoldExpiresAt(Date.now() + HOLD_MINUTES * 60_000);
    setConfirmation(null);
    setStep("board");
    setError("");
  }

  function clearSelection() {
    setSelection(null);
    setInstruments(null);
    setQuantities({});
    setNotes("");
    setHoldExpiresAt(0);
    setError("");
    setStep("board");
  }

  function changeRange(start: number, end: number) {
    autoSelected.current = true;
    clearSelection();
    setRange(flexibleSession(start, end));
  }

  function beginBooking() {
    if (!selection || !selectedRoom || !selectedAvailability) return;
    const slot = slotState(
      selectedRoom,
      selection.session,
      selection.date,
      selectedAvailability,
      today,
      currentHour,
    );
    if (!slot.available) {
      setError(`${slot.reason || "That session is no longer available"}. Please choose another time.`);
      setRevision((value) => value + 1);
      return;
    }
    setHoldExpiresAt(Date.now() + HOLD_MINUTES * 60_000);
    setStep("details");
    setError("");
  }

  async function confirmBooking() {
    if (!selection || pending) return;
    if (holdExpired) {
      setError("Your selection expired. Please go back and choose the session again.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        room_id: selection.roomId,
        booking_date: selection.date,
        start_time: selection.session.start,
        end_time: selection.session.end,
        instruments: Object.entries(quantities)
          .filter(([, quantity]) => quantity > 0)
          .map(([id, quantity]) => ({ instrument_id: Number(id), quantity })),
      };
      const trimmedNotes = notes.trim();
      if (trimmedNotes) payload.notes = trimmedNotes;
      const response = await bookingsApi.create(payload);
      setConfirmation(response.data.data as Booking);
      setStep("confirmation");
      setHoldExpiresAt(0);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(message(cause));
      setRevision((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  function startAnotherBooking() {
    setSelection(null);
    setInstruments(null);
    setQuantities({});
    setNotes("");
    setConfirmation(null);
    setHoldExpiresAt(0);
    setStep("board");
    setError("");
    setRevision((value) => value + 1);
  }

  const monthInfo = (day: string) => {
    let free = 0;
    let checking = false;
    shownRooms.forEach((room) => {
      const state = availability[`${room.id}|${day}`];
      if (!state || state.loading) {
        checking = true;
        return;
      }
      sessions.forEach((session) => {
        if (slotState(room, session, day, state, today, currentHour).available) free += 1;
      });
    });
    return { free, total: shownRooms.length * sessions.length, checking };
  };

  const panelVisible = settings ? asBool(settings.is_user_panel_visible) : true;
  const holderName = sessionUser?.user.name || "";
  const holderEmail = sessionUser?.user.email || "";
  const stepperSteps: Array<{ id: Step; num: string; label: string }> = [
    { id: "board", num: "01", label: "Room & time" },
    { id: "details", num: "02", label: "Extras & notes" },
    { id: "payment", num: "03", label: "Review & confirm" },
    { id: "confirmation", num: "04", label: "Confirmed" },
  ];
  const currentStepIndex = stepperSteps.findIndex((item) => item.id === step);
  const quickDates = useMemo(() => {
    const list: Array<{ label: string; value: string }> = [
      { label: "Today", value: today },
      { label: "Tomorrow", value: addDays(today, 1) },
    ];
    for (let offset = 2; offset <= Math.min(7, BOOKING_WINDOW_DAYS); offset += 1) {
      const candidate = addDays(today, offset);
      const dow = new Date(`${candidate}T12:00:00Z`).getUTCDay();
      if (dow === 6) list.push({ label: `Sat ${compactDate(candidate)}`, value: candidate });
      if (dow === 0) list.push({ label: `Sun ${compactDate(candidate)}`, value: candidate });
    }
    return list;
  }, [today]);

  const displayedRooms = useMemo(() => {
    if (!availableOnly) return shownRooms;
    return shownRooms.filter((room) =>
      sessions.some((session) =>
        slotState(room, session, date, availability[`${room.id}|${date}`], today, currentHour).available,
      ),
    );
  }, [availableOnly, shownRooms, sessions, date, availability, today, currentHour]);

  const selectedInstrumentCount = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  return (
    <>
      {error && (
        <div role="alert" className="bw-error bw-error-banner" style={{ marginBottom: 16 }}>
          <span>{error}</span>
          <button type="button" className="bw-error-close" aria-label="Dismiss error" onClick={() => setError("")}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
      {!settings && !error && <p role="status">Loading booking details…</p>}

      {settings && !panelVisible ? (
        <div className="bw-card"><h2>Bookings are currently unavailable</h2><p className="bw-muted">Please contact the studio for help.</p></div>
      ) : null}

      {settings && panelVisible && (
        <ol className="bw-stepper" aria-label="Booking progress">
          {stepperSteps.map((item, index) => {
            const isCurrent = item.id === step;
            const isDone = index < currentStepIndex || step === "confirmation";
            const canJump = step !== "confirmation" && index < currentStepIndex;
            return (
              <li
                key={item.id}
                className={`bw-stepper-item${isCurrent ? " is-current" : ""}${isDone && !isCurrent ? " is-done" : ""}`}
                aria-current={isCurrent ? "step" : undefined}
              >
                {canJump ? (
                  <button
                    type="button"
                    className="bw-stepper-btn"
                    onClick={() => { setStep(item.id); setError(""); }}
                  >
                    <span className="bw-stepper-num" aria-hidden="true"><Check size={13} /></span>
                    <span>{item.label}</span>
                  </button>
                ) : (
                  <>
                    <span className="bw-stepper-num" aria-hidden="true">
                      {isDone && !isCurrent ? <Check size={13} /> : item.num}
                    </span>
                    <span>{item.label}</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {settings && panelVisible && step === "board" && (
        <>
          <div className="bw-card bw-book-toolbar-card">
            <div className="bw-toolbar bw-book-toolbar">
              <label>
                Session date
                <input
                  type="date"
                  min={today}
                  max={maxDate}
                  value={date}
                  onChange={(event) => { setDate(event.target.value); setSelection(null); setError(""); }}
                />
              </label>
              <label>
                Room
                <select value={filter} onChange={(event) => { setFilter(event.target.value); setSelection(null); setError(""); }}>
                  <option value="">All rooms</option>
                  {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
                </select>
              </label>
              {!fixed && (
                <>
                  <label>Start time
                    <select value={range.startHour} onChange={(event) => {
                      const start = Number(event.target.value);
                      changeRange(start, Math.min(24, start + range.duration));
                    }}>
                      {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{label(time(hour))}</option>)}
                    </select>
                  </label>
                  <label>End time
                    <select value={range.endHour} onChange={(event) => changeRange(range.startHour, Number(event.target.value))}>
                      {Array.from({ length: 24 - range.startHour }, (_, index) => {
                        const hour = range.startHour + index + 1;
                        return <option key={hour} value={hour}>{label(time(hour))}{hour === 24 ? " (midnight)" : ""}</option>;
                      })}
                    </select>
                  </label>
                </>
              )}
              <div className="bw-tabs" aria-label="Calendar view">
                {(["Day", "Month"] as CalendarView[]).map((value) => (
                  <button key={value} aria-pressed={view === value} onClick={() => setView(value)}>{value}</button>
                ))}
              </div>
            </div>
            <div className="bw-book-toolbar-foot">
              <div className="bw-quick-dates" role="group" aria-label="Quick dates">
                <button
                  type="button"
                  disabled={!date || date <= today}
                  onClick={() => { setDate(addDays(date || today, -1)); setSelection(null); setError(""); }}
                >
                  ‹ Prev day
                </button>
                {quickDates.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={date === item.value ? "is-active" : ""}
                    onClick={() => { setDate(item.value); setSelection(null); setError(""); }}
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!date || date >= maxDate}
                  onClick={() => { setDate(addDays(date || today, 1)); setSelection(null); setError(""); }}
                >
                  Next day ›
                </button>
              </div>
              {!fixed && (
                <div className="bw-quick-dates" role="group" aria-label="Quick duration">
                  {[2, 3, 4, 6].map((hours) => {
                    const nextEnd = Math.min(24, range.startHour + hours);
                    const isCurrent = range.duration === nextEnd - range.startHour;
                    return (
                      <button
                        key={hours}
                        type="button"
                        className={isCurrent ? "is-active" : ""}
                        onClick={() => changeRange(range.startHour, nextEnd)}
                      >
                        {hours}h
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="bw-muted">
                {fixed ? sessions.map((session) => `${session.name} ${session.label}`).join(" · ") : "Select your start time & duration"} · Up to {BOOKING_WINDOW_DAYS} days ahead · {timezone}
              </p>
            </div>
          </div>

          <div className="bw-availability-summary" aria-live="polite">
            <p className="bw-availability-count">
              <strong>{daySummary.free} of {daySummary.total} {fixed ? "session" : "room"}{daySummary.total === 1 ? "" : "s"} available</strong>
              <span className="bw-summary-date"><CalendarDays size={14} aria-hidden="true" />{shortDate(date)}</span>
              {daySummary.free === 0 && <span className="bw-availability-none">— try another date or room</span>}
              {monthFetching && <span className="bw-muted">Checking month…</span>}
            </p>
            <ul className="bw-legend" aria-label="Availability legend">
              <li><span className="bw-legend-swatch is-available" aria-hidden="true" />Available — tap to select</li>
              <li><span className="bw-legend-swatch is-selected" aria-hidden="true" />Selected</li>
              <li><span className="bw-legend-swatch is-unavailable" aria-hidden="true" />Unavailable</li>
            </ul>
            <button
              type="button"
              className="bw-available-toggle"
              aria-pressed={availableOnly}
              onClick={() => setAvailableOnly((value) => !value)}
            >
              <span className="bw-toggle-track" aria-hidden="true"><span className="bw-toggle-thumb" /></span>
              Available only
            </button>
          </div>

          {view === "Month" && (
            <div className="bw-month">
              {monthDays.map((day) => {
                const info = monthInfo(day);
                const classes = ["bw-month-cell", info.checking ? "is-checking" : info.free === 0 ? "is-full" : "has-free", day === date ? "bw-month-selected" : ""].filter(Boolean).join(" ");
                return (
                  <button
                    key={day}
                    className={classes}
                    aria-pressed={day === date}
                    aria-label={`${niceDate(day)}, ${info.checking ? "checking availability" : info.free === 0 ? "no availability for this time" : `${info.free} of ${info.total} ${fixed ? "sessions" : "rooms"} available`}`}
                    onClick={() => { setDate(day); setView("Day"); setSelection(null); setError(""); }}
                  >
                    <strong>{compactDate(day)}</strong>
                    <span>{weekday(day)}</span>
                    <span className="bw-month-status">{info.checking ? "Checking…" : info.free === 0 ? "No availability" : `${info.free} of ${info.total} free`}</span>
                    <span className="bw-month-bar" aria-hidden="true"><span style={{ width: `${info.total ? Math.round((info.free / info.total) * 100) : 0}%` }} /></span>
                  </button>
                );
              })}
            </div>
          )}

          {view === "Day" && displayedRooms.length === 0 && (
            <div className="bw-card bw-empty-card">
              <h2>No open rooms on {shortDate(date)}.</h2>
              <p className="bw-muted">All matching rooms are booked or past start time for this date.</p>
              <div className="bw-empty-actions">
                {date < maxDate && (
                  <button
                    type="button"
                    className="bw-primary"
                    onClick={() => { setDate(addDays(date || today, 1)); setSelection(null); setError(""); }}
                  >
                    Try next day
                  </button>
                )}
                <button type="button" onClick={() => setAvailableOnly(false)}>
                  Show all rooms
                </button>
              </div>
            </div>
          )}

          {view === "Day" && displayedRooms.length > 0 && (
            <div className="bw-room-grid bw-room-grid--booking">
              {displayedRooms.map((room) => {
                const visual = roomVisual(room);
                return (
                <article
                  className={`bw-room${selection?.roomId === room.id ? " bw-room--selected" : ""}`}
                  key={room.id}
                  style={visual ? { borderTopColor: visual.color } : undefined}
                >
                  <button
                    type="button"
                    className={`bw-room-image${visual?.image ? "" : " is-empty"}`}
                    aria-label={`View ${room.name} details`}
                    onClick={() => setInfoRoom(room)}
                  >
                    {visual?.image ? (
                      <img src={visual.image} alt={`${room.name} rehearsal room`} loading="lazy" />
                    ) : (
                      <span aria-hidden="true">{room.name.charAt(0).toUpperCase()}</span>
                    )}
                  </button>
                  <div className="bw-room-head">
                    <button className="bw-room-title" onClick={() => setInfoRoom(room)}>
                      <span className="bw-room-color-dot" style={{ background: visual?.color || "var(--bw-cyan)" }} aria-hidden="true" />
                      {room.name}
                    </button>
                    <span className={`bw-room-availability${roomAvailabilityText(room) === "Fully booked" ? " is-none" : ""}`}>{roomAvailabilityText(room)}</span>
                  </div>
                  <div className="bw-room-meta-pills">
                    {room.dimensions && <span>{room.dimensions}</span>}
                    {room.capacity && <span>Up to {room.capacity} people</span>}
                    <button type="button" className="bw-room-info-link" onClick={() => setInfoRoom(room)}>Gear &amp; info</button>
                  </div>
                  <p className="bw-room-rate">{roomRateText(room)}</p>
                  {!fixed && (availability[`${room.id}|${date}`]?.booked_slots?.length || 0) > 0 && (
                    <p className="bw-room-booked-hint">
                      Booked: {availability[`${room.id}|${date}`]!.booked_slots!.map((slot) => `${label(slot.start_time)}–${label(slot.end_time)}`).join(", ")}
                    </p>
                  )}
                  <div className="bw-room-slots">
                  {sessions.map((session, index) => {
                    const slot = getSlot(room, session);
                    const selected = selection?.roomId === room.id && selection.session.id === session.id && selection.date === date;
                    if (availableOnly && !slot.available) return null;
                    const previous = sessions[index - 1];
                    return (
                      <div key={session.id}>
                        {previous && !availableOnly && (
                          <p className="bw-gap" aria-hidden="true"><Clock3 size={12} aria-hidden="true" /> {label(previous.end)} – {label(session.start)} · Changeover</p>
                        )}
                        <SlotCard session={session} slot={slot} selected={selected} rateLabel={room.pricing_mode === "hourly" && room.hourly_rate != null ? "Hourly rate" : [0, 6].includes(new Date(date + "T12:00:00Z").getUTCDay()) ? "Weekend rate" : session.endHour > 17 || session.startHour >= 17 ? "Evening rate" : "Weekday day rate"} onSelect={() => chooseSlot(room, session)} />
                      </div>
                    );
                  })}
                  {availableOnly && sessions.every((session) => !getSlot(room, session).available) && (
                    <p className="bw-room-none">No available sessions<br />on {shortDate(date)}</p>
                  )}
                  </div>
                </article>
                );
              })}
            </div>
          )}

          {selection && (
            <div className="bw-selection" aria-live="polite">
              <span className="bw-selection-copy">
                <span
                  className="bw-selection-dot"
                  style={{ background: (selectedRoom ? roomVisual(selectedRoom)?.color : undefined) || "var(--bw-cyan)" }}
                  aria-hidden="true"
                />
                <span>
                  <strong>{selectedRoom?.name}</strong> · {shortDate(selection.date)} · {selection.session.label} · <b>{money(roomTotal)}</b>
                </span>
              </span>
              <div className="bw-selection-actions">
                <button onClick={clearSelection}>Cancel</button>
                <button className="bw-primary" onClick={beginBooking}>Continue to extras <ArrowUpRight size={16} aria-hidden="true" /></button>
              </div>
            </div>
          )}
        </>
      )}

      {settings && panelVisible && step !== "board" && selection && (
        <div className={step === "confirmation" ? "bw-checkout bw-checkout--confirmed" : "bw-checkout"}>
          {step !== "confirmation" && (
            <aside>
              <p className="bw-eyebrow">YOUR SESSION</p>
              <SessionSummary
                roomName={selectedRoom?.name || "Room"}
                roomMeta={selectedRoom?.dimensions}
                date={selection.date}
                time={selection.session.label}
                roomPrice={roomTotal}
                instrumentTotal={instrumentTotal}
                total={grandTotal}
              />
              <div className="bw-aside-meta">
                <p><CalendarDays size={14} aria-hidden="true" /> {niceDate(selection.date)}</p>
                <p><Clock3 size={14} aria-hidden="true" /> {selection.session.label} ({timezone})</p>
                <p><MapPin size={14} aria-hidden="true" /> {selectedRoom?.name}{selectedRoom?.dimensions ? ` · ${selectedRoom.dimensions}` : ""}</p>
                <p><ShieldCheck size={14} aria-hidden="true" /> Availability is checked again when you confirm.</p>
              </div>
              <p className={holdExpired ? "bw-error" : "bw-muted"}>
                Selection hold {holdExpired ? "expired" : `expires in ${Math.ceil(holdRemaining / 60_000)} minute${Math.ceil(holdRemaining / 60_000) === 1 ? "" : "s"}`}.
              </p>
              <p className="bw-muted">Room and instrument prices shown here are estimates. The studio confirms the final total when the booking is created.</p>
            </aside>
          )}

          <article className={step === "confirmation" ? "bw-card bw-confirmation-card" : "bw-card"}>
            {step === "details" && (
              <form onSubmit={(event) => { event.preventDefault(); setStep("payment"); setError(""); }}>
                <p className="bw-eyebrow">BOOKING DETAILS</p>
                <h2>Add your extras & notes.</h2>
                <div className="bw-field-grid">
                  <label>Email<input value={holderEmail} readOnly /></label>
                  <label>Name<input value={holderName || "Your account"} readOnly /></label>
                </div>

                <fieldset className="bw-fieldset">
                  <div className="bw-fieldset-head">
                    <legend>Instruments <span className="bw-optional">(optional)</span></legend>
                    {selectedInstrumentCount > 0 && (
                      <span className="bw-extras-pill">
                        {selectedInstrumentCount} selected · +{money(instrumentTotal)}
                      </span>
                    )}
                  </div>
                  <p className="bw-muted">Available for this exact time. Skip if you&apos;re bringing your own gear.</p>
                  {instruments === null && <p role="status" className="bw-muted">Loading instruments…</p>}
                  {instruments?.length === 0 && <p className="bw-muted">No instruments are available for this time slot.</p>}
                  {instruments && instruments.length > 0 && (
                    <div className="bw-instrument-groups">
                      {groupInstruments(instruments).map(([category, items]) => (
                        <div className="bw-instrument-group" key={category}>
                          <p className="bw-eyebrow">{category}</p>
                          <div className="bw-check-list">
                            {items.map((item) => {
                              const quantity = quantities[item.id] || 0;
                              const maximum = Math.max(0, Number(item.available_quantity || 0));
                              return (
                                <div className={`bw-instrument-row${quantity > 0 ? " is-selected" : ""}`} key={item.id}>
                                  <div className="bw-check-copy">
                                    <span className="bw-check-label"><strong>{item.name}</strong><span>{money(Number(item.price || 0))} each</span></span>
                                    <small>
                                      {maximum} available
                                      {item.booked_quantity != null ? ` · ${item.booked_quantity} booked` : ""}
                                      {item.maintenance_quantity != null ? ` · ${item.maintenance_quantity} in maintenance` : ""}
                                      {item.total_quantity != null ? ` · ${item.total_quantity} total` : ""}
                                      {item.description ? ` · ${item.description}` : ""}
                                    </small>
                                  </div>
                                  <div className="bw-qty">
                                    <button type="button" aria-label={`Remove ${item.name}`} disabled={quantity <= 0} onClick={() => setQuantities((previous) => ({ ...previous, [item.id]: Math.max(0, quantity - 1) }))}>−</button>
                                    <span>{quantity}</span>
                                    <button type="button" aria-label={`Add ${item.name}`} disabled={maximum === 0 || quantity >= maximum} onClick={() => setQuantities((previous) => ({ ...previous, [item.id]: Math.min(maximum, quantity + 1) }))}>+</button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </fieldset>

                <label>
                  Notes <span className="bw-optional">(visible to venue staff only)</span>
                  <textarea rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Anything the studio should know?" />
                </label>

                <div className="bw-total-row"><span>Room session</span><strong>{money(roomTotal)}</strong></div>
                <div className="bw-total-row bw-total-row-muted"><span>Instruments</span><strong>{money(instrumentTotal)}</strong></div>
                <div className="bw-total-row bw-total-row-grand"><span>Estimated total</span><strong>{money(grandTotal)} AUD</strong></div>

                {error && <p role="alert" className="bw-error" style={{ marginTop: 14 }}>{error}</p>}
                <div className="bw-actions">
                  <button type="button" onClick={() => { setStep("board"); setError(""); }}>← Change room/time</button>
                  <button className="bw-primary" type="submit" disabled={holdExpired}>
                    {selectedInstrumentCount > 0 ? "Continue to review →" : "Skip extras & review →"}
                  </button>
                </div>
              </form>
            )}

            {step === "payment" && (
              <div>
                <p className="bw-eyebrow">PAYMENT &amp; CONFIRMATION</p>
                <h2>Complete your booking.</h2>
                <p className="bw-muted" style={{ marginBottom: 14 }}>
                  Bookings are automatically confirmed after successful payment. Online checkout is coming soon — confirming now places your booking request without charging your card.
                </p>
                <div className="bw-payment-card">
                  <div className="bw-total-row"><span>{selectedRoom?.name} · {shortDate(selection.date)} · {selection.session.label}</span><strong>{money(roomTotal)}</strong></div>
                  {instrumentTotal > 0 && <div className="bw-total-row"><span>Instruments ({selectedInstrumentCount})</span><strong>{money(instrumentTotal)}</strong></div>}
                  <div className="bw-total-row"><span>Venue</span><strong>36 Hutton St, Dandenong</strong></div>
                  {notes.trim() && <div className="bw-total-row"><span>Notes</span><strong>{notes.trim()}</strong></div>}
                  <div className="bw-total-row bw-total-row-grand"><span>Total amount</span><strong>{money(grandTotal)} AUD</strong></div>
                </div>
                <div className="bw-payment-methods" aria-label="Payment methods">
                  <span>Payment gateway:</span><span>Card</span><span>Apple Pay</span><span>Google Pay</span><span className="bw-muted">(coming soon)</span>
                </div>
                {error && <p role="alert" className="bw-error">{error}</p>}
                <div className="bw-actions bw-actions-stack">
                  <button className="bw-primary" disabled={pending || holdExpired} onClick={() => void confirmBooking()}>
                    {pending ? "Creating booking…" : `Confirm booking · ${money(grandTotal)} AUD`}
                  </button>
                  <button type="button" disabled={pending} onClick={() => { setStep("details"); setError(""); }}>← Back to extras &amp; notes</button>
                </div>
              </div>
            )}

            {step === "confirmation" && confirmation && (
              <div className="bw-confirmation">
                <div className="bw-success-banner" role="status" aria-live="polite">
                  <span className="bw-success-icon" aria-hidden="true">
                    <CheckCircle2 size={24} />
                  </span>
                  <div>
                    <p className="bw-eyebrow">
                      {String(confirmation.status).toLowerCase() === "confirmed" ? "BOOKING CONFIRMED" : "BOOKING SUBMITTED"}
                    </p>
                    <h2>
                      {String(confirmation.status).toLowerCase() === "confirmed"
                        ? "Your session is booked!"
                        : "Request received!"}
                    </h2>
                    <p className="bw-success-sub">
                      {String(confirmation.status).toLowerCase() === "confirmed"
                        ? `See you in ${confirmation.room_name} on ${niceDate(confirmation.booking_date)}.`
                        : `Your ${confirmation.room_name} session on ${niceDate(confirmation.booking_date)} will be confirmed automatically once payment is completed.`}
                    </p>
                  </div>
                  <span className="bw-confirm-badge">
                    Ref: <strong>{confirmation.booking_code}</strong>
                  </span>
                </div>
                <SessionSummary
                  roomName={confirmation.room_name}
                  roomMeta={confirmation.room_dimensions}
                  date={confirmation.booking_date}
                  time={`${label(confirmation.start_time)} – ${label(confirmation.end_time)}`}
                  roomPrice={Number(confirmation.room_price || 0)}
                  instrumentTotal={Number(confirmation.instruments_price || 0)}
                  total={Number(confirmation.total_price || 0)}
                  totalLabel="Total confirmed"
                  code={confirmation.booking_code}
                  status={confirmation.status}
                />
                <div className="bw-confirm-details">
                  <p><strong>Location</strong><span>36 Hutton Street, Dandenong VIC 3175</span></p>
                  <p><strong>Duration</strong><span>{confirmation.duration_hours ?? Math.max(0, hourOf(confirmation.end_time) - hourOf(confirmation.start_time))} hour(s)</span></p>
                  <p><strong>Holder</strong><span>{holderName || "—"} · {confirmation.user_email || holderEmail || "—"}</span></p>
                  <p><strong>Instruments</strong><span>{confirmation.instruments?.length ? confirmation.instruments.map((item) => `${item.name} × ${item.quantity}`).join(", ") : "None selected"}</span></p>
                  <p><strong>Notes</strong><span>{confirmation.notes || "None"}</span></p>
                  <p><strong>Created</strong><span>{formatDateTime(confirmation.created_at, timezone)}</span></p>
                </div>
                <div className="bw-actions">
                  <button className="bw-primary" onClick={() => navigate("/account/bookings")}>Manage my bookings <ArrowUpRight size={16} aria-hidden="true" /></button>
                  <button onClick={startAnotherBooking}>Book another session</button>
                </div>
              </div>
            )}
          </article>
        </div>
      )}

      {infoRoom && (
        <Modal title={infoRoom.name} close={() => setInfoRoom(null)}>
          {roomVisual(infoRoom)?.image && (
            <img className="bw-modal-image" src={roomVisual(infoRoom)!.image!} alt={`${infoRoom.name} rehearsal room`} />
          )}
          <p><strong>{[infoRoom.dimensions, infoRoom.capacity ? `Up to ${infoRoom.capacity} people` : ""].filter(Boolean).join(" · ")}</strong></p>
          {infoRoom.description && <p>{infoRoom.description.replace(/ÔÇö/g, "—")}</p>}
          <p><strong>Included equipment</strong></p>
          {infoRoom.included_equipment ? (
            <ul className="bw-equipment">
              {String(infoRoom.included_equipment).split(/[;\n,]+/).map((item) => item.trim()).filter(Boolean).map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : <p className="bw-muted">No equipment details provided.</p>}
          <p><strong>Rates</strong> {roomRateText(infoRoom)}</p>
          {fixed ? <p>Session times: {sessions.map((session) => session.label).join(" · ")}.</p> : <p>Flexible booking in whole-hour increments.</p>}
          <p className="bw-muted">Times are shown in {timezone}. Final pricing is confirmed when you book.</p>
        </Modal>
      )}
      {error && (
        <div className="bw-toast-region" aria-live="assertive">
          <p role="alert" className="bw-error bw-toast-error">{error}</p>
        </div>
      )}
    </>
  );
}

export function MyBookings() {
  return (
    <Shell title="Your next session." subtitle="View, check and cancel your studio bookings." active="bookings">
      <Access><BookingList /></Access>
    </Shell>
  );
}

function BookingList() {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"Upcoming" | "History">("Upcoming");
  const [query, setQuery] = useState("");
  const [detailsPending, setDetailsPending] = useState<number | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [pending, setPending] = useState(false);

  const timezone = settings?.studio_timezone || "Australia/Melbourne";
  const today = useMemo(() => zoneToday(timezone), [timezone]);

  async function load(targetPage = page) {
    try {
      const res = await bookingsApi.listPage<Booking>({ page: targetPage, limit: 25 });
      setItems(res.items);
      setPagination(res.pagination);
    } catch (cause) {
      setError(message(cause));
    }
  }

  useEffect(() => {
    let live = true;
    Promise.all([settingsApi.user(), bookingsApi.listPage<Booking>({ page, limit: 25 })])
      .then(([settingsResponse, bookingsRes]) => {
        if (!live) return;
        setSettings((settingsResponse.data.data || {}) as Settings);
        setItems(bookingsRes.items);
        setPagination(bookingsRes.pagination);
      })
      .catch((cause) => { if (live) setError(message(cause)); });
    return () => { live = false; };
  }, [page]);

  async function showDetails(id: number) {
    setDetailsPending(id);
    setError("");
    try {
      const response = await bookingsApi.detail(id);
      setSelected(response.data.data as Booking);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setDetailsPending(null);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget || pending) return;
    setPending(true);
    setError("");
    try {
      const reason = cancelReason.trim();
      await bookingsApi.cancel(cancelTarget.id, reason || undefined);
      setCancelTarget(null);
      setCancelReason("");
      setSelected(null);
      await load();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setPending(false);
    }
  }

  const isUpcoming = (booking: Booking) =>
    booking.booking_date >= today && ["pending", "confirmed"].includes(String(booking.status).toLowerCase());
  const upcomingCount = (items || []).filter(isUpcoming).length;
  const historyCount = (items || []).length - upcomingCount;
  const q = query.trim().toLowerCase();
  const visible = (items || [])
    .filter((booking) => (tab === "Upcoming" ? isUpcoming(booking) : !isUpcoming(booking)))
    .filter((booking) => !q || `${booking.booking_code} ${booking.room_name}`.toLowerCase().includes(q))
    .sort((a, b) =>
      tab === "Upcoming"
        ? `${a.booking_date}${a.start_time}`.localeCompare(`${b.booking_date}${b.start_time}`)
        : `${b.booking_date}${b.start_time}`.localeCompare(`${a.booking_date}${a.start_time}`),
    );

  return (
    <>
      {error && <p role="alert" className="bw-error">{error}</p>}
      <div className="bw-bookings-bar">
        <div className="bw-tabs" style={{ margin: 0 }}>
          {(["Upcoming", "History"] as const).map((value) => (
            <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>
              {value}{items !== null ? ` (${value === "Upcoming" ? upcomingCount : historyCount})` : ""}
            </button>
          ))}
        </div>
        <div className="bw-bookings-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search code or room…"
            aria-label="Search bookings"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {items === null && !error && <p role="status">Loading bookings…</p>}

      {items !== null && visible.length === 0 && (
        <div className="bw-card bw-empty-card">
          <span className="bw-empty-icon" aria-hidden="true">
            <CalendarDays size={24} />
          </span>
          <h2>
            {q
              ? "No bookings match your search."
              : tab === "Upcoming"
                ? "No upcoming bookings yet."
                : "No booking history yet."}
          </h2>
          <p className="bw-muted">
            {q
              ? "Try a different booking code or room name, or clear the search."
              : tab === "Upcoming"
                ? "When you book a rehearsal room, your session details and booking code will appear here."
                : "Past, completed, and cancelled sessions will appear here."}
          </p>
          <div className="bw-empty-actions">
            {q ? (
              <button type="button" className="bw-primary" onClick={() => setQuery("")}>Clear search</button>
            ) : (
              <>
                <Link to="/book" className="bw-primary bw-cta-link">
                  Find a session <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
                <Link to="/rooms" className="bw-secondary-link">
                  Explore rooms <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      <div className="bw-bookings">
        {visible.map((booking) => {
          const started = booking.booking_date < today || (booking.booking_date === today && hourOf(booking.start_time) <= zoneHour(timezone));
          const statusLower = String(booking.status).toLowerCase();
          const active = ["pending", "confirmed"].includes(statusLower);
          const instrumentTotal = Number(booking.instruments_price || 0);
          const total = Number(booking.total_price || 0);
          const hours = booking.duration_hours ?? Math.max(0, hourOf(booking.end_time) - hourOf(booking.start_time));
          return (
            <article className={`bw-card bw-booking-card${statusLower === "pending" ? " is-pending" : ""}`} key={booking.id}>
              <div className="bw-card-head">
                <span className="bw-code-chip">{booking.booking_code}</span>
                <span className={`bw-pill ${statusClass(booking.status)}`} style={{ textTransform: "capitalize" }}>{booking.status}</span>
              </div>

              <div className="bw-booking-main">
                <div>
                  <h3>{booking.room_name}</h3>
                  {booking.room_dimensions && <span className="bw-muted">{booking.room_dimensions}</span>}
                </div>
                <strong className="bw-booking-price">{money(total)}</strong>
              </div>

              <div className="bw-booking-schedule">
                <span><CalendarDays size={14} aria-hidden="true" /> {shortDate(booking.booking_date)}</span>
                <span><Clock3 size={14} aria-hidden="true" /> {label(booking.start_time)} – {label(booking.end_time)} ({hours}h)</span>
              </div>

              <p className="bw-muted bw-booking-breakdown">
                Room {money(Number(booking.room_price || 0))}
                {instrumentTotal > 0 ? ` · Instruments ${money(instrumentTotal)}` : ""}
              </p>

              {statusLower === "pending" && !started && (
                <p className="bw-booking-pending-note">Awaiting payment confirmation</p>
              )}

              {booking.instruments && booking.instruments.length > 0 && (
                <p className="bw-booking-extra">
                  <strong>Gear:</strong> {booking.instruments.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                </p>
              )}
              {booking.notes && (
                <p className="bw-booking-extra">
                  <strong>Notes:</strong> {booking.notes}
                </p>
              )}
              {booking.cancellation_reason && (
                <p className="bw-booking-extra">
                  <strong>Cancellation reason:</strong> {booking.cancellation_reason}
                </p>
              )}

              {active && started && (
                <p className="bw-locked-msg">This session has started or passed. Contact the venue if you need help.</p>
              )}

              <div className="bw-booking-actions">
                <button type="button" disabled={detailsPending !== null} onClick={() => void showDetails(booking.id)}>
                  {detailsPending === booking.id ? "Loading…" : "View details"}
                </button>
                {active && !started && (
                  <button
                    type="button"
                    className="bw-cancel-btn"
                    onClick={() => { setCancelTarget(booking); setCancelReason(""); setError(""); }}
                  >
                    Cancel booking
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {pagination && pagination.total_pages > 1 && (
        <div className="bw-pagination">
          <span className="bw-muted">
            Page {pagination.page} of {pagination.total_pages} · {pagination.total} total
          </span>
          <div className="bw-pagination-actions">
            <button
              type="button"
              className="bw-ghost"
              disabled={pending || pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ‹ Previous
            </button>
            <button
              type="button"
              className="bw-ghost"
              disabled={pending || pagination.page >= pagination.total_pages}
              onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
            >
              Next ›
            </button>
          </div>
        </div>
      )}

      {selected && (
        <Modal title="Booking details" close={() => setSelected(null)}>
          <div className="bw-card-head" style={{ marginBottom: 12 }}>
            <p className="bw-eyebrow">{selected.booking_code}</p>
            <span className={`bw-pill ${statusClass(selected.status)}`} style={{ textTransform: "capitalize" }}>{selected.status}</span>
          </div>
          <SessionSummary
            roomName={selected.room_name}
            roomMeta={selected.room_dimensions}
            date={selected.booking_date}
            time={`${label(selected.start_time)} – ${label(selected.end_time)}`}
            roomPrice={Number(selected.room_price || 0)}
            instrumentTotal={Number(selected.instruments_price || 0)}
            total={Number(selected.total_price || 0)}
            totalLabel="Total"
          />
          <div className="bw-confirm-details">
            <p><strong>Holder</strong><span>{selected.user_email || "—"}</span></p>
            <p><strong>Duration</strong><span>{selected.duration_hours ?? "—"} hour(s)</span></p>
            <p><strong>Created</strong><span>{formatDateTime(selected.created_at, timezone)}</span></p>
            {selected.updated_at && <p><strong>Updated</strong><span>{formatDateTime(selected.updated_at, timezone)}</span></p>}
            <p><strong>Notes</strong><span>{selected.notes || "None"}</span></p>
            <p><strong>Instruments</strong><span>{selected.instruments?.length ? selected.instruments.map((item) => `${item.name} × ${item.quantity}${item.unit_price != null ? ` @ ${money(item.unit_price)}` : ""}`).join(", ") : "None"}</span></p>
            {selected.cancelled_by && <p><strong>Cancelled by</strong><span>{selected.cancelled_by}</span></p>}
            {selected.cancellation_reason && <p><strong>Reason</strong><span>{selected.cancellation_reason}</span></p>}
          </div>
          <div className="bw-actions"><button type="button" onClick={() => setSelected(null)}>Close</button></div>
        </Modal>
      )}

      {cancelTarget && (
        <Modal title="Cancel this session?" close={() => { setCancelTarget(null); setError(""); }}>
          <SessionSummary
            roomName={cancelTarget.room_name}
            roomMeta={cancelTarget.room_dimensions}
            date={cancelTarget.booking_date}
            time={`${label(cancelTarget.start_time)} – ${label(cancelTarget.end_time)}`}
            roomPrice={Number(cancelTarget.room_price || 0)}
            instrumentTotal={Number(cancelTarget.instruments_price || 0)}
            total={Number(cancelTarget.total_price || 0)}
            totalLabel="Total"
          />
          <label>
            Reason <span className="bw-optional">(optional)</span>
            <textarea rows={3} maxLength={255} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Let the studio know why you're cancelling" />
          </label>
          {error && <p role="alert" className="bw-error">{error}</p>}
          <div className="bw-actions">
            <button type="button" onClick={() => { setCancelTarget(null); setError(""); }}>Keep booking</button>
            <button type="button" className="bw-primary" disabled={pending} onClick={() => void confirmCancel()}>{pending ? "Cancelling…" : "Confirm cancellation"}</button>
          </div>
          <p className="bw-muted">Cancellation is recorded by the studio. Contact the venue if you need to change the session instead.</p>
        </Modal>
      )}
      {error && (
        <div className="bw-toast-region" aria-live="assertive">
          <p role="alert" className="bw-error bw-toast-error">{error}</p>
        </div>
      )}
    </>
  );
}
