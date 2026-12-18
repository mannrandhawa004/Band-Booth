import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { message } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { instrumentsApi } from "../api/instruments";
import { bookingsApi } from "../api/bookings";
import { settingsApi } from "../api/settings";
import { useAccountUser } from "../utils/auth";
import "./BookingWorkspace.css";

type Settings = {
  is_user_panel_visible: boolean;
  is_fixed_hours: boolean;
  fixed_booking_hours: number;
  studio_timezone: string;
};
type Room = {
  id: number;
  slug?: string;
  name: string;
  dimensions: string;
  description?: string | null;
  included_equipment?: string | null;
  day_price?: string;
  night_weekend_price?: string;
  pricing_mode?: string;
  hourly_rate?: string | null;
};
type CatalogInstrument = { id: number; name: string; category?: string; description?: string; price: string };
type Instrument = { id: number; name: string; available_quantity: number; price: string };
type Slot = { start_time: string; end_time: string; status?: string; id?: number };
type Booking = {
  id: number;
  booking_code: string;
  room_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: string;
  total_price: number | string;
  notes?: string | null;
  instruments?: { instrument_id: number; name: string; quantity: number }[];
};

const pad2 = (n: number) => String(n).padStart(2, "0");
const toTime = (h: number) => `${pad2(h)}:00`;
const toLabel = (t: string) => t.slice(0, 5);
const hourOf = (t: string) => Number(t.slice(0, 2));
const money = (n: number) => `${n.toFixed(2)} AUD`;

function todayIn(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
function currentHourIn(timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    return Number(parts.find(p => p.type === "hour")?.value || "0");
  } catch {
    return new Date().getHours();
  }
}
function addDays(dateStr: string, days: number) {
  const d = new Date(dateStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function niceDate(dateStr: string) {
  if (!dateStr) return "Choose a date";
  const d = new Date(dateStr + "T12:00:00Z");
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
function overlaps(startA: string, endA: string, startB: string, endB: string) {
  return startA < endB && endA > startB;
}
function estimateRoomPrice(room: Room, date: string, start: string, end: string) {
  const startHour = hourOf(start);
  const endHour = hourOf(end);
  const duration = Math.max(0, endHour - startHour);
  if (!date || duration <= 0) return 0;
  if (room.pricing_mode === "hourly" && room.hourly_rate != null) return Number(room.hourly_rate) * duration;
  const [y, m, d] = date.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isNight = startHour >= 17 || endHour > 17;
  const price = isWeekend || isNight ? room.night_weekend_price : room.day_price;
  return Number(price || 0);
}
function roomPriceLabel(room: Room) {
  if (room.pricing_mode === "hourly" && room.hourly_rate != null) return `${money(Number(room.hourly_rate))} / hour`;
  const day = room.day_price != null ? money(Number(room.day_price)) : null;
  const night = room.night_weekend_price != null ? money(Number(room.night_weekend_price)) : null;
  if (day && night) return `Day ${day} · Night/Weekend ${night}`;
  return day || night || "Price on request";
}

function Shell({ title, subtitle, active = "book", children }: { title: string; subtitle?: string; active?: "book" | "bookings"; children: ReactNode }) {
  return (
    <section className="bw page-width">
      <div className="bw-heading">
        <div>
          <p className="bw-eyebrow">THE BAND BOOTH / REHEARSALS</p>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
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

export function BookingPage() {
  return (
    <Shell title="Book a session" subtitle="Pick a room, choose a time, and confirm your booking in a few steps.">
      <Access><BookingForm /></Access>
    </Shell>
  );
}

function BookingForm() {
  const [search, setSearch] = useSearchParams();
  const requestedRoom = search.get("room");
  const requestedDate = search.get("date") || "";

  const [settings, setSettings] = useState<Settings | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [catalog, setCatalog] = useState<CatalogInstrument[]>([]);
  const [roomId, setRoomId] = useState("");
  const [roomDetails, setRoomDetails] = useState<Room | null>(null);
  const [date, setDate] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : "");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [bookedSlots, setBookedSlots] = useState<Slot[] | null>(null);
  const [instruments, setInstruments] = useState<Instrument[] | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<Booking | null>(null);
  const [pending, setPending] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [loadingInstruments, setLoadingInstruments] = useState(false);
  const [revision, setRevision] = useState(0);

  const tz = settings?.studio_timezone || "Australia/Melbourne";
  const studioToday = useMemo(() => todayIn(tz), [tz]);
  const studioHour = useMemo(() => currentHourIn(tz), [tz]);
  const fixed = Boolean(settings?.is_fixed_hours);
  const fixedHours = Math.max(1, Number(settings?.fixed_booking_hours || 6));
  const selectedRoom = useMemo(() => rooms.find(r => String(r.id) === roomId) || roomDetails || null, [rooms, roomDetails, roomId]);

  useEffect(() => {
    let live = true;
    Promise.all([settingsApi.user(), roomsApi.list<Room>(), instrumentsApi.list<CatalogInstrument>()])
      .then(([settingsRes, list, catalogItems]) => {
        if (!live) return;
        const s = settingsRes.data.data as Settings;
        setSettings(s);
        setRooms(list);
        setCatalog(catalogItems);
        const match = list.find(item => String(item.id) === requestedRoom || item.slug === requestedRoom || item.slug === requestedRoom + "-room");
        if (match) setRoomId(String(match.id));
        else if (list.length === 1) setRoomId(String(list[0].id));
        if (!date) setDate(todayIn(s.studio_timezone || "Australia/Melbourne"));
      })
      .catch(e => { if (live) setError(message(e)); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedRoom]);

  useEffect(() => {
    setRoomDetails(null);
    if (!roomId) return;
    let live = true;
    roomsApi.detail(roomId)
      .then(response => { if (live) setRoomDetails(response.data.data); })
      .catch(e => { if (live) setError(message(e)); });
    return () => { live = false; };
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return;
    const next = new URLSearchParams(search);
    next.set("room", roomId);
    if (date) next.set("date", date); else next.delete("date");
    if (start) next.set("start", start); else next.delete("start");
    if (end) next.set("end", end); else next.delete("end");
    if (next.toString() !== search.toString()) setSearch(next, { replace: true, state: { keepScroll: true } });
  }, [roomId, date, start, end, search, setSearch]);

  useEffect(() => {
    setBookedSlots(null);
    if (!roomId || !date) return;
    let live = true;
    setLoadingSlots(true);
    roomsApi.availability(roomId, date)
      .then(r => { if (live) setBookedSlots(r.data.data.booked_slots || []); })
      .catch(e => { if (live) setError(message(e)); })
      .finally(() => { if (live) setLoadingSlots(false); });
    return () => { live = false; };
  }, [roomId, date, revision]);

  useEffect(() => {
    setInstruments(null);
    setQuantities({});
    if (!date || !start || !end || end <= start) return;
    let live = true;
    setLoadingInstruments(true);
    instrumentsApi.available<Instrument>(date, start, end)
      .then(items => { if (live) setInstruments(items); })
      .catch(e => { if (live) setError(message(e)); })
      .finally(() => { if (live) setLoadingInstruments(false); });
    return () => { live = false; };
  }, [date, start, end, revision]);

  const fixedSlots = useMemo(() => {
    if (!fixed) return [];
    const out: Array<{ start: string; end: string; available: boolean; reason: string | null }> = [];
    for (let h = 0; h <= 24 - fixedHours; h++) {
      const s = toTime(h);
      const e = toTime(h + fixedHours);
      const booked = (bookedSlots || []).some(b => overlaps(s, e, b.start_time, b.end_time));
      const past = date < studioToday || (date === studioToday && h <= studioHour);
      out.push({
        start: s,
        end: e,
        available: !booked && !past && !!date && !!roomId && bookedSlots !== null,
        reason: booked ? "Booked" : past ? "Past" : null,
      });
    }
    return out;
  }, [fixed, fixedHours, bookedSlots, date, studioToday, studioHour, roomId]);

  const flexibleHours = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const selectedDuration = start && end && end > start ? hourOf(end) - hourOf(start) : 0;

  function selectFixedSlot(slot: { start: string; end: string; available: boolean }) {
    if (!slot.available) return;
    setStart(slot.start);
    setEnd(slot.end);
    setError("");
  }

  function onStartChange(value: string) {
    setStart(value);
    setError("");
    if (fixed) {
      if (!value) { setEnd(""); return; }
      const h = hourOf(value) + fixedHours;
      setEnd(h <= 24 ? toTime(h) : "");
      return;
    }
    if (value && end && end <= value) setEnd("");
  }

  function onEndChange(value: string) {
    setEnd(value);
    setError("");
  }

  const roomPrice = selectedRoom && date && start && end && end > start ? estimateRoomPrice(selectedRoom, date, start, end) : 0;
  const instrumentsTotal = (instruments || []).reduce((sum, item) => sum + (quantities[item.id] || 0) * Number(item.price), 0);
  const total = roomPrice + instrumentsTotal;

  const canSubmit = Boolean(
    settings?.is_user_panel_visible &&
    roomId && date && start && end && end > start &&
    bookedSlots !== null && !loadingSlots && !pending
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !canSubmit) return;
    setPending(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        room_id: Number(roomId),
        booking_date: date,
        start_time: start,
        end_time: end,
        instruments: Object.entries(quantities)
          .filter(([, quantity]) => quantity > 0)
          .map(([id, quantity]) => ({ instrument_id: Number(id), quantity })),
      };
      const trimmedNotes = notes.trim();
      if (trimmedNotes) payload.notes = trimmedNotes;
      const response = await bookingsApi.create(payload);
      setSuccess(response.data.data);
    } catch (e) {
      setError(message(e));
      setRevision(v => v + 1);
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <div className="bw-card bw-live-confirmation">
        <p className="bw-eyebrow">BOOKING CONFIRMED</p>
        <h2>You're booked in.</h2>
        <p className="bw-live-ref">Reference <strong>{success.booking_code}</strong></p>
        <div className="bw-live-confirm-grid">
          <div><span>Room</span><strong>{success.room_name}</strong></div>
          <div><span>Date</span><strong>{niceDate(String(success.booking_date).slice(0, 10))}</strong></div>
          <div><span>Time</span><strong>{toLabel(success.start_time)} â€“ {toLabel(success.end_time)}</strong></div>
          <div><span>Status</span><strong style={{ textTransform: "capitalize" }}>{success.status}</strong></div>
          <div><span>Total</span><strong>{money(Number(success.total_price))}</strong></div>
        </div>
        {success.instruments && success.instruments.length > 0 && (
          <p className="bw-muted" style={{ marginTop: 12 }}>
            Instruments: {success.instruments.map(i => `${i.name} x${i.quantity}`).join(", ")}
          </p>
        )}
        <div className="bw-actions" style={{ marginTop: 20 }}>
          <Link className="bw-primary" to="/account/bookings" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>View my bookings</Link>
          <button type="button" onClick={() => { setSuccess(null); setStart(""); setEnd(""); setQuantities({}); setNotes(""); setRevision(v => v + 1); }}>Book another session</button>
        </div>
      </div>
    );
  }

  return (
    <div className="bw-live-layout">
      <div className="bw-live-main">
        {error && <p role="alert" className="bw-error" style={{ marginBottom: 16 }}>{error}</p>}
        {!settings && !error && <p role="status">Loading booking detailsâ€¦</p>}

        {settings && !settings.is_user_panel_visible && (
          <div className="bw-card"><h2>Bookings are currently unavailable</h2><p className="bw-muted">Please contact the studio for help.</p></div>
        )}

        {settings?.is_user_panel_visible && (
          <form onSubmit={submit} className="bw-live-form">
            <section className="bw-card bw-live-step">
              <div className="bw-live-step-head">
                <span className="bw-live-step-num">1</span>
                <div>
                  <h2>Choose a room</h2>
                  <p className="bw-muted">Pick the room that fits your session.</p>
                </div>
              </div>
              <div className="bw-live-rooms">
                {rooms.map(r => {
                  const active = String(r.id) === roomId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className={"bw-live-room" + (active ? " is-selected" : "")}
                      aria-pressed={active}
                      onClick={() => { setRoomId(String(r.id)); setStart(""); setEnd(""); setError(""); }}
                    >
                      <div className="bw-live-room-top">
                        <strong>{r.name}</strong>
                        {active && <span className="bw-live-room-badge">Selected</span>}
                      </div>
                      <span className="bw-live-room-meta">{r.dimensions || "Room"}</span>
                      <span className="bw-live-room-price">{roomPriceLabel(r)}</span>
                      {r.description && <span className="bw-live-room-desc">{r.description}</span>}
                    </button>
                  );
                })}
              </div>
              {selectedRoom && (
                <div className="bw-live-room-detail">
                  <p><strong>{selectedRoom.name}</strong>{selectedRoom.dimensions ? ` Â· ${selectedRoom.dimensions}` : ""}</p>
                  {selectedRoom.included_equipment && <p className="bw-muted">Included equipment: {selectedRoom.included_equipment}</p>}
                </div>
              )}
            </section>

            <section className="bw-card bw-live-step">
              <div className="bw-live-step-head">
                <span className="bw-live-step-num">2</span>
                <div>
                  <h2>Choose date & time</h2>
                  <p className="bw-muted">
                    {fixed
                      ? `Fixed session length: ${fixedHours} hour${fixedHours === 1 ? "" : "s"}. Pick an available slot.`
                      : "Pick a start and end time. Booked times are unavailable."}
                    {" "}Times shown in {tz}.
                  </p>
                </div>
              </div>

              <div className="bw-live-date-row">
                <label className="bw-live-field">
                  <span>Date</span>
                  <input type="date" required min={studioToday} value={date} onChange={e => { setDate(e.target.value); setStart(""); setEnd(""); setError(""); }} />
                </label>
                <div className="bw-live-date-quick">
                  <button type="button" className={date === studioToday ? "is-active" : ""} onClick={() => { setDate(studioToday); setStart(""); setEnd(""); }}>Today</button>
                  <button type="button" className={date === addDays(studioToday, 1) ? "is-active" : ""} onClick={() => { setDate(addDays(studioToday, 1)); setStart(""); setEnd(""); }}>Tomorrow</button>
                </div>
              </div>

              {!roomId && <p className="bw-muted">Select a room first to see available times.</p>}
              {roomId && date && loadingSlots && <p role="status" className="bw-muted">Loading availabilityâ€¦</p>}

              {roomId && date && !loadingSlots && fixed && (
                <>
                  <div className="bw-live-slot-legend">
                    <span><i className="dot available" />Available</span>
                    <span><i className="dot selected" />Selected</span>
                    <span><i className="dot booked" />Unavailable</span>
                  </div>
                  <div className="bw-live-slots">
                    {fixedSlots.map(slot => {
                      const selected = start === slot.start && end === slot.end;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          disabled={!slot.available}
                          aria-pressed={selected}
                          className={"bw-live-slot" + (selected ? " is-selected" : "") + (!slot.available ? " is-unavailable" : "")}
                          onClick={() => selectFixedSlot(slot)}
                        >
                          <strong>{toLabel(slot.start)} â€“ {toLabel(slot.end)}</strong>
                          <span>{selected ? "Selected" : slot.available ? "Available" : slot.reason}</span>
                        </button>
                      );
                    })}
                  </div>
                  {fixedSlots.length > 0 && fixedSlots.every(s => !s.available) && (
                    <p className="bw-muted" style={{ marginTop: 10 }}>No available slots for this date. Try another day.</p>
                  )}
                </>
              )}

              {roomId && date && !loadingSlots && !fixed && (
                <>
                  <div className="bw-live-slot-legend">
                    <span><i className="dot available" />Free</span>
                    <span><i className="dot selected" />Selected range</span>
                    <span><i className="dot booked" />Booked</span>
                  </div>
                  <div className="bw-live-timeline" aria-label="Day timeline">
                    {flexibleHours.map(h => {
                      const slotStart = toTime(h);
                      const slotEnd = toTime(h + 1);
                      const booked = (bookedSlots || []).some(b => overlaps(slotStart, slotEnd, b.start_time, b.end_time));
                      const past = date < studioToday || (date === studioToday && h <= studioHour);
                      const inRange = start && end && slotStart >= start && slotEnd <= end;
                      const isStart = start === slotStart;
                      const cls = "bw-live-hour" + (booked ? " is-booked" : past ? " is-past" : " is-free") + (inRange ? " is-in-range" : "") + (isStart ? " is-start" : "");
                      return (
                        <div key={h} className={cls} title={`${toLabel(slotStart)}-${toLabel(slotEnd)}${booked ? " (booked)" : past ? " (past)" : ""}`}>
                          <span className="bw-live-hour-label">{pad2(h)}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="bw-live-time-pickers">
                    <label className="bw-live-field">
                      <span>Start time</span>
                      <select value={start} onChange={e => onStartChange(e.target.value)}>
                        <option value="">Select start</option>
                        {flexibleHours.map(h => {
                          const t = toTime(h);
                          const next = toTime(h + 1);
                          const past = date < studioToday || (date === studioToday && h <= studioHour);
                          const booked = (bookedSlots || []).some(b => overlaps(t, next, b.start_time, b.end_time));
                          return <option key={t} value={t} disabled={past || booked}>{t}{booked ? " (booked)" : ""}</option>;
                        })}
                      </select>
                    </label>
                    <label className="bw-live-field">
                      <span>End time</span>
                      <select value={end} onChange={e => onEndChange(e.target.value)} disabled={!start}>
                        <option value="">Select end</option>
                        {flexibleHours.map(h => {
                          const t = toTime(h + 1);
                          if (!start) return null;
                          if (t <= start) return null;
                          const crossesBooked = (bookedSlots || []).some(b => overlaps(start, t, b.start_time, b.end_time));
                          return <option key={t} value={t} disabled={crossesBooked}>{t}{crossesBooked ? " (conflict)" : ""}</option>;
                        })}
                      </select>
                    </label>
                  </div>
                  {start && end && end > start && <p className="bw-muted" style={{ marginTop: 8 }}>Duration: <strong>{selectedDuration} hour{selectedDuration === 1 ? "" : "s"}</strong></p>}
                </>
              )}

              {roomId && date && bookedSlots && bookedSlots.length > 0 && (
                <p className="bw-muted" style={{ marginTop: 12 }}>
                  Booked on this date: {bookedSlots.map(s => `${toLabel(s.start_time)}â€“${toLabel(s.end_time)}`).join(", ")}
                </p>
              )}
            </section>

            <section className="bw-card bw-live-step">
              <div className="bw-live-step-head">
                <span className="bw-live-step-num">3</span>
                <div>
                  <h2>Extras & notes <span className="bw-optional">(optional)</span></h2>
                  <p className="bw-muted">Add instruments if you need them. Availability is checked for your selected time.</p>
                </div>
              </div>

              {(!date || !start || !end || end <= start) && (
                <p className="bw-muted">Choose a date and time first to see available instruments.</p>
              )}
              {loadingInstruments && <p role="status" className="bw-muted">Loading instrumentsâ€¦</p>}

              {instruments && instruments.length > 0 && (
                <div className="bw-live-instruments">
                  {instruments.map(item => {
                    const qty = quantities[item.id] || 0;
                    return (
                      <div key={item.id} className={"bw-live-instrument" + (qty > 0 ? " is-selected" : "")}>
                        <div className="bw-live-instrument-info">
                          <strong>{item.name}</strong>
                          <span className="bw-muted">{item.available_quantity} available Â· {money(Number(item.price))}</span>
                        </div>
                        <div className="bw-live-qty">
                          <button type="button" aria-label={`Remove ${item.name}`} disabled={qty <= 0} onClick={() => setQuantities(p => ({ ...p, [item.id]: Math.max(0, qty - 1) }))}>âˆ’</button>
                          <span>{qty}</span>
                          <button type="button" aria-label={`Add ${item.name}`} disabled={qty >= item.available_quantity || item.available_quantity === 0} onClick={() => setQuantities(p => ({ ...p, [item.id]: Math.min(item.available_quantity, qty + 1) }))}>+</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {instruments && instruments.length === 0 && (
                <p className="bw-muted">No instruments available for this time slot.</p>
              )}

              {catalog.length > 0 && (!instruments || instruments.length === 0) && !loadingInstruments && !(date && start && end && end > start) && (
                <details className="bw-live-catalog">
                  <summary>Browse instruments ({catalog.length})</summary>
                  <ul>
                    {catalog.map(item => (
                      <li key={item.id}><strong>{item.name}</strong>{item.category ? ` Â· ${item.category}` : ""} Â· {money(Number(item.price))}</li>
                    ))}
                  </ul>
                </details>
              )}

              <label className="bw-live-field" style={{ marginTop: 16 }}>
                <span>Notes <span className="bw-optional">(optional)</span></span>
                <textarea maxLength={500} rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything the studio should know?" />
              </label>
            </section>

            <div className="bw-live-submit-bar">
              <div className="bw-live-submit-meta">
                {canSubmit ? (
                  <span>Ready to book <strong>{selectedRoom?.name}</strong> for <strong>{toLabel(start)} â€“ {toLabel(end)}</strong></span>
                ) : (
                  <span className="bw-muted">Complete the steps above to confirm your booking.</span>
                )}
              </div>
              <button className="bw-primary" disabled={!canSubmit}>
                {pending ? "Bookingâ€¦" : "Confirm booking"}
              </button>
            </div>
          </form>
        )}
      </div>

      <aside className="bw-live-summary">
        <div className="bw-card">
          <p className="bw-eyebrow">YOUR BOOKING</p>
          <h3 style={{ margin: "6px 0 14px", fontSize: 20 }}>Session summary</h3>

          <div className="bw-live-summary-rows">
            <div className="bw-live-summary-row"><span>Room</span><strong>{selectedRoom?.name || "â€”"}</strong></div>
            <div className="bw-live-summary-row"><span>Date</span><strong>{date ? niceDate(date) : "â€”"}</strong></div>
            <div className="bw-live-summary-row"><span>Time</span><strong>{start && end ? `${toLabel(start)} â€“ ${toLabel(end)}` : "â€”"}</strong></div>
            <div className="bw-live-summary-row"><span>Duration</span><strong>{selectedDuration ? `${selectedDuration} hour${selectedDuration === 1 ? "" : "s"}` : "â€”"}</strong></div>
          </div>

          <div className="bw-live-summary-divider" />

          <div className="bw-live-summary-rows">
            <div className="bw-live-summary-row"><span>Room price</span><strong>{roomPrice ? money(roomPrice) : "â€”"}</strong></div>
            {Object.entries(quantities).filter(([, q]) => q > 0).map(([id, q]) => {
              const item = (instruments || []).find(i => i.id === Number(id));
              if (!item) return null;
              return <div className="bw-live-summary-row" key={id}><span>{item.name} Ã— {q}</span><strong>{money(Number(item.price) * q)}</strong></div>;
            })}
            <div className="bw-live-summary-row bw-live-summary-total"><span>Total</span><strong>{total ? money(total) : "â€”"}</strong></div>
          </div>

          {selectedRoom && (
            <p className="bw-muted" style={{ marginTop: 14, fontSize: 12.5 }}>
              {roomPriceLabel(selectedRoom)}. Final price is confirmed by the server when you book.
            </p>
          )}
          {fixed && <p className="bw-muted" style={{ marginTop: 8, fontSize: 12.5 }}>Fixed session: {fixedHours} hour{fixedHours === 1 ? "" : "s"}.</p>}
        </div>
      </aside>
    </div>
  );
}

export function MyBookings() {
  return (
    <Shell title="My bookings" subtitle="View your upcoming and past sessions." active="bookings">
      <Access><BookingList /></Access>
    </Shell>
  );
}

function BookingList() {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<number | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [detailsPending, setDetailsPending] = useState<number | null>(null);

  async function load() {
    try { setItems(await bookingsApi.list<Booking>()); }
    catch (e) { setError(message(e)); }
  }
  useEffect(() => { void load(); }, []);

  async function showDetails(id: number) {
    setDetailsPending(id); setError("");
    try { const response = await bookingsApi.detail(id); setSelected(response.data.data); }
    catch (e) { setError(message(e)); }
    finally { setDetailsPending(null); }
  }
  async function cancel(id: number) {
    if (!window.confirm("Cancel this booking?")) return;
    setPending(id); setError("");
    try {
      await bookingsApi.cancel(id);
      if (selected?.id === id) setSelected(null);
      await load();
    } catch (e) { setError(message(e)); }
    finally { setPending(null); }
  }

  return (
    <>
      {error && <p className="bw-error" role="alert">{error}</p>}
      {items === null && !error && <p role="status">Loading bookingsâ€¦</p>}
      {items?.length === 0 && <p className="bw-muted">No bookings to show.</p>}

      {selected && (
        <section className="bw-card" aria-label="Booking details" style={{ marginBottom: 16 }}>
          <div className="bw-card-head"><h2>Booking details</h2><span className="bw-pill" style={{ textTransform: "capitalize" }}>{selected.status}</span></div>
          <p><strong>{selected.booking_code}</strong> Â· {selected.room_name}</p>
          <p>{niceDate(String(selected.booking_date).slice(0, 10))} Â· {toLabel(selected.start_time)} â€“ {toLabel(selected.end_time)}</p>
          <p>Total: <strong>{money(Number(selected.total_price))}</strong></p>
          {selected.notes && <p className="bw-muted">Notes: {selected.notes}</p>}
          <p className="bw-muted">Instruments: {selected.instruments?.length ? selected.instruments.map(item => `${item.name} x${item.quantity}`).join(", ") : "None"}</p>
          <div className="bw-actions"><button type="button" onClick={() => setSelected(null)}>Close</button></div>
        </section>
      )}

      <div className="bw-bookings">
        {items?.map(item => (
          <article className="bw-card" key={item.id}>
            <div className="bw-card-head">
              <p className="bw-eyebrow">{item.booking_code}</p>
              <span className={"bw-pill bw-pill-" + item.status} style={{ textTransform: "capitalize" }}>{item.status}</span>
            </div>
            <h2 style={{ margin: "4px 0 6px" }}>{item.room_name}</h2>
            <p>{niceDate(String(item.booking_date).slice(0, 10))} Â· {toLabel(item.start_time)} â€“ {toLabel(item.end_time)}</p>
            <p><strong>{money(Number(item.total_price))}</strong></p>
            <div className="bw-actions">
              <button type="button" disabled={detailsPending !== null} onClick={() => void showDetails(item.id)}>{detailsPending === item.id ? "Loadingâ€¦" : "View details"}</button>
              {["pending", "confirmed"].includes(item.status) && (
                <button type="button" disabled={pending !== null} onClick={() => void cancel(item.id)}>{pending === item.id ? "Cancellingâ€¦" : "Cancel booking"}</button>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

