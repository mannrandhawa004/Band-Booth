import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { message } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { instrumentsApi } from "../api/instruments";
import { bookingsApi } from "../api/bookings";
import { settingsApi } from "../api/settings";
import { useAccountUser } from "../utils/auth";
import "./BookingWorkspace.css";
import { useAppDialog } from "../components/AppDialog";

type Settings = { is_user_panel_visible: boolean; is_fixed_hours: boolean; fixed_booking_hours: number; studio_timezone: string };
type Room = { id: number; slug?: string; name: string; dimensions: string; description?: string | null; included_equipment?: string | null; day_price?: string; night_weekend_price?: string; pricing_mode?: string; hourly_rate?: string | null };
type CatalogInstrument = { id: number; name: string; category?: string; description?: string; price: string };
type Instrument = { id: number; name: string; available_quantity: number; price: string };
type Slot = { start_time: string; end_time: string };
type Booking = { id: number; booking_code: string; room_name: string; booking_date: string; start_time: string; end_time: string; status: string; total_price: number | string; notes?: string | null; instruments?: { instrument_id: number; name: string; quantity: number }[] };
const time = (h: number) => String(h).padStart(2, "0") + ":00";

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return <section className="bw page-width"><div className="bw-heading"><div><p className="bw-eyebrow">THE BAND BOOTH / REHEARSALS</p><h1>{title}</h1></div><nav aria-label="Booking navigation"><NavLink to="/book">Book a session</NavLink><NavLink to="/account/bookings">My bookings</NavLink></nav></div>{children}</section>;
}
function Access({ children }: { children: ReactNode }) {
  const user = useAccountUser();
  const location = useLocation();
  if (user === undefined) return <p role="status">Checking your account…</p>;
  if (!user) return <Navigate to="/account" replace state={{ returnTo: location.pathname + location.search + location.hash, loginRequired: true }} />;
  if (user.role !== "user") return <p>Please use a customer account to access bookings.</p>;
  return <>{children}</>;
}
export function BookingPage() { return <Shell title="Book a session"><Access><BookingForm /></Access></Shell>; }
function BookingForm() {
  const [search, setSearch] = useSearchParams();
  const requestedRoom = search.get("room");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [room, setRoom] = useState("");
  const [roomDetails, setRoomDetails] = useState<Room | null>(null);
  const [catalog, setCatalog] = useState<CatalogInstrument[] | null>(null);
  const [date, setDate] = useState(() => search.get("date") || "");
  const [start, setStart] = useState(() => /^([01]\d|2[0-3]):00$/.test(search.get("start") || "") ? search.get("start")! : "10:00");
  const [end, setEnd] = useState(() => /^(0[1-9]|1\d|2[0-4]):00$/.test(search.get("end") || "") ? search.get("end")! : "13:00");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [instruments, setInstruments] = useState<Instrument[] | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<Booking | null>(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([settingsApi.user(), roomsApi.list<Room>(), instrumentsApi.list<CatalogInstrument>()]).then(([settingsRes, list, catalogItems]) => {
      if (!live) return;
      setSettings(settingsRes.data.data);
      setRooms(list);
      setCatalog(catalogItems);
      const requested = requestedRoom;
      const match = list.find(item => String(item.id) === requested || item.slug === requested || item.slug === requested + "-room");
      if (match) setRoom(String(match.id));
    }).catch(e => { if (live) setError(message(e)); });
    return () => { live = false; };
  }, [requestedRoom]);
  useEffect(() => {
    if (!settings?.is_fixed_hours) return;
    const hour = Number(start.slice(0, 2)) + settings.fixed_booking_hours;
    setEnd(hour <= 24 ? time(hour) : "");
  }, [start, settings]);
  useEffect(() => {
    if (!room) return;
    const next = new URLSearchParams(search);
    next.set("room", room);
    if (date) {
      next.set("date", date);
      next.set("start", start);
      if (end) next.set("end", end); else next.delete("end");
    } else {
      next.delete("date"); next.delete("start"); next.delete("end");
    }
    if (next.toString() !== search.toString()) {
      setSearch(next, { replace: true, state: { keepScroll: true } });
    }
  }, [room, date, start, end, search, setSearch]);
  useEffect(() => {
    setRoomDetails(null);
    if (!room) return;
    let live = true;
    roomsApi.detail(room).then(response => {
      if (live) setRoomDetails(response.data.data);
    }).catch(e => { if (live) setError(message(e)); });
    return () => { live = false; };
  }, [room]);
  useEffect(() => {
    setSlots(null);
    if (!room || !date) return;
    let live = true;
    roomsApi.availability(room, date).then(r => {
      if (live) setSlots(r.data.data.booked_slots);
    }).catch(e => { if (live) setError(message(e)); });
    return () => { live = false; };
  }, [room, date, revision]);
  useEffect(() => {
    setInstruments(null); setQuantities({});
    if (!date || !start || !end || end <= start) return;
    let live = true;
    instrumentsApi.available<Instrument>(date, start, end).then(items => {
      if (live) setInstruments(items);
    }).catch(e => { if (live) setError(message(e)); });
    return () => { live = false; };
  }, [date, start, end, revision]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError("");
    try {
      const payload: Record<string, unknown> = {
        room_id: Number(room),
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
    } catch (e) { setError(message(e)); setRevision(value => value + 1); }
    finally { setPending(false); }
  }
  if (success) return <div className="bw-card"><h2>Booking confirmed</h2><p>{success.booking_code} · {success.room_name}</p><Link to="/account/bookings">View my bookings</Link></div>;
  return <>
    {error && <p role="alert" className="bw-error">{error}</p>}
    {!settings && !error && <p role="status">Loading booking details…</p>}
    {settings && !settings.is_user_panel_visible && <p>Bookings are currently unavailable. Please contact the studio.</p>}
    {settings?.is_user_panel_visible && <form className="bw-card booking-form" onSubmit={submit}>
      <p>Booking times use {settings.studio_timezone}.</p>
      <label>Room<select required value={room} onChange={e => setRoom(e.target.value)}><option value="">Choose a room</option>{rooms.map(item => <option key={item.id} value={item.id}>{item.name} · {item.dimensions}</option>)}</select></label>
      {roomDetails && <div className="bw-card booking-room-detail"><h2>{roomDetails.name}</h2>{roomDetails.description && <p>{roomDetails.description}</p>}{roomDetails.included_equipment && <p>Included equipment: {roomDetails.included_equipment}</p>}{roomDetails.pricing_mode === "hourly" && roomDetails.hourly_rate != null ? <p>Hourly rate: {Number(roomDetails.hourly_rate).toFixed(2)} AUD</p> : roomDetails.day_price != null && roomDetails.night_weekend_price != null ? <p>Day: {Number(roomDetails.day_price).toFixed(2)} AUD ? Night / weekend: {Number(roomDetails.night_weekend_price).toFixed(2)} AUD</p> : null}</div>}
      {catalog && <details><summary>Browse instruments ({catalog.length})</summary>{catalog.length === 0 ? <p>No instruments are currently listed.</p> : <ul>{catalog.map(item => <li key={item.id}><strong>{item.name}</strong>{item.category && <> ? {item.category}</>}{item.description && <> ? {item.description}</>} ? {Number(item.price).toFixed(2)} AUD</li>)}</ul>}<p>Choose a date and time to check availability.</p></details>}
      <label>Date<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {room && date && <p>Booked times: {slots === null ? "Loading…" : slots.length ? slots.map(slot => slot.start_time.slice(0, 5) + "–" + slot.end_time.slice(0, 5)).join(", ") : "None"}</p>}
      <label>Start<select value={start} onChange={e => setStart(e.target.value)}>{Array.from({ length: 24 }, (_, i) => <option key={i} value={time(i)}>{time(i)}</option>)}</select></label>
      <label>End<select required value={end} disabled={settings.is_fixed_hours} onChange={e => setEnd(e.target.value)}><option value="">Choose a valid start time</option>{Array.from({ length: 24 }, (_, i) => <option key={i} value={time(i + 1)}>{time(i + 1)}</option>)}</select></label>
      {settings.is_fixed_hours && <p>Each session is {settings.fixed_booking_hours} hours.</p>}
      {instruments && instruments.length > 0 && <fieldset><legend>Instruments</legend>{instruments.map(item => <label key={item.id}>{item.name} · {item.available_quantity} available · {Number(item.price).toFixed(2)} AUD<input type="number" min="0" max={item.available_quantity} disabled={!item.available_quantity} value={quantities[item.id] || 0} onChange={e => setQuantities(previous => ({ ...previous, [item.id]: Math.max(0, Math.min(item.available_quantity, Number(e.target.value))) }))} /></label>)}</fieldset>}
      <label>Notes<textarea maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} /></label>
      <button className="bw-primary" disabled={pending || !end || end <= start || !slots || !instruments}>{pending ? "Booking…" : "Confirm booking"}</button>
    </form>}
  </>;
}
export function MyBookings() { return <Shell title="My bookings"><Access><BookingList /></Access></Shell>; }
function BookingList() {
  const { ask, view } = useAppDialog();
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<number | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [detailsPending, setDetailsPending] = useState<number | null>(null);
  async function load() { try { setItems(await bookingsApi.list<Booking>()); } catch (e) { setError(message(e)); } }
  useEffect(() => { void load(); }, []);
  async function showDetails(id: number) {
    setDetailsPending(id); setError("");
    try { const response = await bookingsApi.detail(id); setSelected(response.data.data); }
    catch (e) { setError(message(e)); }
    finally { setDetailsPending(null); }
  }
  async function cancel(id: number) {
    if (await ask({ title: "Cancel this booking?" }) === null) return;
    setPending(id); setError("");
    try { await bookingsApi.cancel(id); if (selected?.id === id) setSelected(null); await load(); }
    catch (e) { setError(message(e)); }
    finally { setPending(null); }
  }
  return <>
    {view}
    {error && <p className="bw-error" role="alert">{error}</p>}
    {items === null && !error && <p role="status">Loading bookings…</p>}
    {items?.length === 0 && <p>No bookings to show.</p>}
    {selected && <section className="bw-card" aria-label="Booking details"><h2>Booking details</h2><p>{selected.booking_code} ? {selected.room_name}</p><p>{selected.status} ? {Number(selected.total_price).toFixed(2)} AUD</p>{selected.notes && <p>Notes: {selected.notes}</p>}<p>Instruments: {selected.instruments?.length ? selected.instruments.map(item => item.name + " ? " + item.quantity).join(", ") : "None"}</p><button type="button" onClick={() => setSelected(null)}>Close details</button></section>}
    {items?.map(item => <article className="bw-card" key={item.id}><h2>{item.room_name}</h2><p>{item.booking_code} · {String(item.booking_date).slice(0, 10)} · {item.start_time.slice(0, 5)}–{item.end_time.slice(0, 5)}</p><p>{item.status} · {Number(item.total_price).toFixed(2)} AUD</p><button type="button" disabled={detailsPending !== null} onClick={() => void showDetails(item.id)}>{detailsPending === item.id ? "Loading?" : "View details"}</button>{["pending", "confirmed"].includes(item.status) && <button type="button" disabled={pending !== null} onClick={() => void cancel(item.id)}>{pending === item.id ? "Cancelling…" : "Cancel booking"}</button>}</article>)}
  </>;
}

