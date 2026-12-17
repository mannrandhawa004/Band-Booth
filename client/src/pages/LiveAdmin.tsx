import { useEffect, useState, type FormEvent } from "react";
import { message } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { instrumentsApi } from "../api/instruments";
import { bookingsApi } from "../api/bookings";
import { settingsApi } from "../api/settings";
import "./BookingWorkspace.css";
import "./LiveAdmin.css";

type Item = { id: number; name: string; [key: string]: unknown };
type Booking = { id: number; booking_code: string; user_email: string; room_name: string; booking_date: string; start_time: string; end_time: string; status: string; total_price: number; notes?: string; instruments?: { name: string; quantity: number }[] };
type Setting = { setting_key: string; value: unknown; value_type: string; is_public: boolean; description: string };
type Settings = { is_user_panel_visible: boolean; is_fixed_hours: boolean; fixed_booking_hours: number };
type Tab = "bookings" | "rooms" | "instruments" | "settings";

export default function LiveAdmin() {
  const [tab, setTab] = useState<Tab>("bookings");
  return <section className="live-admin page-width">
    <header className="live-header"><div><p className="live-eyebrow">THE BAND BOOTH / ADMIN</p><h1>Studio management</h1><p>Manage bookings, rooms and equipment in one place.</p></div></header>
    <nav className="live-tabs" aria-label="Management sections">{(["bookings", "rooms", "instruments", "settings"] as Tab[]).map(item => <button key={item} type="button" aria-current={tab === item ? "page" : undefined} onClick={() => setTab(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</nav>
    {tab === "bookings" ? <Bookings /> : tab === "settings" ? <SettingsPanel /> : <Catalog key={tab} kind={tab} />}
  </section>;
}
function Feedback({ error, notice }: { error: string; notice?: string }) {
  return <>{error && <p className="live-feedback error" role="alert">{error}</p>}{notice && <p className="live-feedback" role="status">{notice}</p>}</>;
}
function Bookings() {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [rooms, setRooms] = useState<Item[]>([]);
  const [instruments, setInstruments] = useState<Item[]>([]);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [filter, setFilter] = useState({ date: "", status: "" });
  const [draft, setDraft] = useState({ room_id: "", user_id: "", booking_date: "", start_time: "10:00", end_time: "13:00", status: "confirmed", notes: "" });
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function load(nextFilter = filter) {
    const params: Record<string, string> = {};
    if (nextFilter.date) params.date = nextFilter.date;
    if (nextFilter.status) params.status = nextFilter.status;
    setItems(await bookingsApi.adminList<Booking>(params));
  }
  useEffect(() => {
    let active = true;
    Promise.all([roomsApi.adminList<Item>(), instrumentsApi.adminList<Item>()])
      .then(([roomList, instrumentList]) => { if (active) { setRooms(roomList); setInstruments(instrumentList); } })
      .catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    const params: Record<string, string> = {};
    if (filter.date) params.date = filter.date;
    if (filter.status) params.status = filter.status;
    bookingsApi.adminList<Booking>(params)
      .then(bookings => { if (active) setItems(bookings); })
      .catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, [filter.date, filter.status]);
  async function detail(id: number) { setError(""); try { const r = await bookingsApi.adminDetail(id); setSelected(r.data.data); } catch (e) { setError(message(e)); } }
  async function create(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const payload: Record<string, unknown> = {
        room_id: Number(draft.room_id),
        booking_date: draft.booking_date,
        start_time: draft.start_time,
        end_time: draft.end_time,
        status: draft.status,
        notes: draft.notes,
        instruments: Object.entries(quantities).filter(([, q]) => q > 0).map(([id, q]) => ({ instrument_id: Number(id), quantity: q })),
      };
      if (draft.user_id) payload.user_id = Number(draft.user_id);
      await bookingsApi.adminCreate(payload);
      setNotice("Booking created.");
      setQuantities({});
      setDraft(d => ({ ...d, user_id: "", booking_date: "", notes: "" }));
      await load(filter);
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  async function change(id: number, status: string) {
    let reason = "";
    if (status === "cancelled") {
      const value = window.prompt("Cancellation reason (optional). Select Cancel to keep the booking.", "");
      if (value === null) return;
      reason = value;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      await bookingsApi.setStatus(id, { status, ...(status === "cancelled" ? { cancellation_reason: reason } : {}) });
      setNotice("Booking updated.");
      await load(filter);
      if (selected?.id === id) await detail(id);
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  return <><Feedback error={error} notice={notice} /><div className="live-columns"><div><div className="live-section-head"><div><h2>Bookings</h2><p>Review and update reservations.</p></div></div><div className="live-filters"><label>Date<input type="date" value={filter.date} onChange={e => setFilter({ ...filter, date: e.target.value })} /></label><label>Status<select value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })}><option value="">All statuses</option>{["pending", "confirmed", "completed", "cancelled"].map(v => <option key={v}>{v}</option>)}</select></label></div>
  {items === null && !error && <p role="status">Loading bookings…</p>}{items?.length === 0 && <p className="live-empty">No bookings match your filters.</p>}
  <div className="live-list">{items?.map(b => <article className="live-card" key={b.id}><div className="live-card-heading"><div><h3>{b.room_name}</h3><span className="live-muted">{b.booking_code}</span></div><span className={"live-status " + b.status}>{b.status}</span></div><p>{b.user_email}</p><p>{String(b.booking_date).slice(0, 10)} · {b.start_time.slice(0, 5)}–{b.end_time.slice(0, 5)}</p><div className="live-card-actions"><button type="button" className="live-secondary" onClick={() => void detail(b.id)}>View details</button><label className="live-inline">Status<select disabled={busy} value={b.status} onChange={e => void change(b.id, e.target.value)}>{["pending", "confirmed", "completed", "cancelled"].map(v => <option key={v}>{v}</option>)}</select></label></div></article>)}</div>
  {selected && <div className="live-card"><div className="live-card-heading"><h3>Booking {selected.booking_code}</h3><button type="button" className="live-link" onClick={() => setSelected(null)}>Close</button></div><p>{selected.room_name} · {selected.user_email}</p><p>Total: {Number(selected.total_price).toFixed(2)} AUD</p><p>{selected.notes || "No notes"}</p><p>{selected.instruments?.map(i => i.name + " × " + i.quantity).join(", ") || "No instruments"}</p></div>}</div>
  <aside className="live-panel"><h2>New booking</h2><p className="live-muted">Create a booking for a customer or the admin account.</p><form onSubmit={create} className="live-form"><label>Room<select required value={draft.room_id} onChange={e => setDraft({ ...draft, room_id: e.target.value })}><option value="">Choose a room</option>{rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>Customer ID <small>Optional</small><input type="number" min="1" value={draft.user_id} onChange={e => setDraft({ ...draft, user_id: e.target.value })} /></label><label>Date<input required type="date" value={draft.booking_date} onChange={e => setDraft({ ...draft, booking_date: e.target.value })} /></label><div className="live-form-row"><label>Start<input required type="time" step="3600" value={draft.start_time} onChange={e => setDraft({ ...draft, start_time: e.target.value })} /></label><label>End<input required type="time" step="3600" value={draft.end_time} onChange={e => setDraft({ ...draft, end_time: e.target.value })} /></label></div><label>Status<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })}><option>confirmed</option><option>pending</option></select></label><details><summary>Instruments</summary>{instruments.map(i => <label key={i.id}>{i.name}<input type="number" min="0" value={quantities[i.id] || 0} onChange={e => setQuantities({ ...quantities, [i.id]: Number(e.target.value) })} /></label>)}</details><label>Notes<textarea maxLength={500} value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></label><button className="live-primary" disabled={busy}>{busy ? "Saving…" : "Create booking"}</button></form></aside></div></>;
}


const fields = {
  rooms: ["name", "dimensions", "capacity", "description", "included_equipment", "day_price", "night_weekend_price", "hourly_rate", "pricing_mode", "status"],
  instruments: ["name", "category", "description", "total_quantity", "maintenance_quantity", "price", "status"],
} as const;
const labels: Record<string, string> = { name: "Name", dimensions: "Dimensions", capacity: "Capacity", description: "Description", included_equipment: "Included equipment", day_price: "Day price", night_weekend_price: "Night / weekend price", hourly_rate: "Hourly rate", pricing_mode: "Pricing mode", status: "Status", category: "Category", total_quantity: "Total quantity", maintenance_quantity: "In maintenance", price: "Price" };
const numeric = new Set(["capacity", "day_price", "night_weekend_price", "hourly_rate", "total_quantity", "maintenance_quantity", "price"]);
function Catalog({ kind }: { kind: "rooms" | "instruments" }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({ status: "active", pricing_mode: "flat_session" });
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [slot, setSlot] = useState({ date: "", start_time: "10:00", end_time: "13:00" });
  const [slotMode, setSlotMode] = useState(false);
  async function load(params: Record<string, string> = {}) { setItems(await (kind === "rooms" ? roomsApi : instrumentsApi).adminList<Item>(params)); }
  useEffect(() => { load().catch(e => setError(message(e))); }, [kind]);
  async function edit(id: number) { setError(""); try { const r = await (kind === "rooms" ? roomsApi : instrumentsApi).adminDetail(id); const item = r.data.data; setEditing(id); setDraft(Object.fromEntries(fields[kind].map(key => [key, item[key] == null ? "" : String(item[key])]))); } catch (e) { setError(message(e)); } }
  async function save(e: FormEvent) { e.preventDefault(); setBusy(true); setError(""); setNotice(""); try { const payload: Record<string, string | number | null> = {}; for (const key of fields[kind]) { const value = draft[key] ?? ""; if (numeric.has(key)) { if (value !== "") payload[key] = Number(value); else if (editing !== null && (key === "hourly_rate" || key === "capacity")) payload[key] = null; } else if (value !== "" || (editing !== null && key !== "category")) payload[key] = value; } if (editing === null) await (kind === "rooms" ? roomsApi : instrumentsApi).create(payload); else await (kind === "rooms" ? roomsApi : instrumentsApi).update(editing, payload); setEditing(null); setDraft({ status: "active", pricing_mode: "flat_session" }); setNotice("Changes saved."); setSlotMode(false); await load(); } catch (err) { setError(message(err)); } finally { setBusy(false); } }
  async function remove(item: Item) { if (!window.confirm("Delete " + item.name + "?")) return; setBusy(true); setError(""); try { await (kind === "rooms" ? roomsApi : instrumentsApi).remove(item.id); setNotice("Deleted successfully."); await load(); } catch (e) { setError(message(e)); } finally { setBusy(false); } }
  async function adjust(item: Item) { const value = window.prompt("New total quantity", String(item.total_quantity ?? 0)); if (value === null) return; const maintenance = window.prompt("Quantity in maintenance", String(item.maintenance_quantity ?? 0)); if (maintenance === null) return; if (!/^\d+$/.test(value) || !/^\d+$/.test(maintenance)) { setError("Enter whole, non-negative quantities."); return; } setBusy(true); setError(""); try { await instrumentsApi.stock(item.id, { total_quantity: Number(value), maintenance_quantity: Number(maintenance) }); setNotice("Stock updated."); await load(slotMode ? slot : {}); } catch (e) { setError(message(e)); } finally { setBusy(false); } }
  async function inspectSlot(e: FormEvent) { e.preventDefault(); setError(""); try { await load(slot); setSlotMode(true); } catch (err) { setError(message(err)); } }
  return <><Feedback error={error} notice={notice} /><div className="live-columns"><div><div className="live-section-head"><div><h2>{kind === "rooms" ? "Rooms" : "Instruments"}</h2><p>Manage your {kind === "rooms" ? "rehearsal spaces" : "equipment inventory"}.</p></div></div>
  {kind === "instruments" && <form className="live-filters" onSubmit={inspectSlot}><label>Slot date<input required type="date" value={slot.date} onChange={e => setSlot({ ...slot, date: e.target.value })} /></label><label>Start<input required type="time" step="3600" value={slot.start_time} onChange={e => setSlot({ ...slot, start_time: e.target.value })} /></label><label>End<input required type="time" step="3600" value={slot.end_time} onChange={e => setSlot({ ...slot, end_time: e.target.value })} /></label><button className="live-secondary">Check availability</button>{slotMode && <button type="button" className="live-link" onClick={() => { setSlotMode(false); void load(); }}>Clear</button>}</form>}
  {items === null && !error && <p>Loading…</p>}{items?.length === 0 && <p className="live-empty">No {kind} found.</p>}<div className="live-list">{items?.map(item => <article className="live-card" key={item.id}><div className="live-card-heading"><h3>{item.name}</h3><span className="live-status">{String(item.status)}</span></div><p className="live-muted">{kind === "rooms" ? String(item.dimensions || "Dimensions not set") : "Total: " + String(item.total_quantity) + " · Maintenance: " + String(item.maintenance_quantity)}</p>{slotMode && <p>Booked: {String(item.booked_quantity)} · Available: {String(item.available_quantity)}</p>}<div className="live-card-actions"><button className="live-secondary" onClick={() => void edit(item.id)}>Edit</button>{kind === "instruments" && <button className="live-secondary" onClick={() => void adjust(item)}>Adjust stock</button>}<button className="live-link danger" disabled={busy} onClick={() => void remove(item)}>Delete</button></div></article>)}</div></div>
  <aside className="live-panel"><div className="live-card-heading"><h2>{editing === null ? "Add" : "Edit"} {kind === "rooms" ? "room" : "instrument"}</h2>{editing !== null && <button className="live-link" onClick={() => { setEditing(null); setDraft({ status: "active", pricing_mode: "flat_session" }); }}>Cancel</button>}</div><form className="live-form" onSubmit={save}>{fields[kind].map(key => <label key={key}>{labels[key]}{key === "status" || key === "pricing_mode" ? <select value={draft[key] || (key === "status" ? "active" : "flat_session")} onChange={e => setDraft({ ...draft, [key]: e.target.value })}>{(key === "pricing_mode" ? ["flat_session", "hourly"] : kind === "rooms" ? ["active", "maintenance", "inactive"] : ["active", "inactive"]).map(v => <option key={v}>{v}</option>)}</select> : key === "description" || key === "included_equipment" ? <textarea value={draft[key] || ""} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /> : <input required={key === "name"} type={numeric.has(key) ? "number" : "text"} min={numeric.has(key) ? "0" : undefined} step={numeric.has(key) ? (key.includes("price") || key === "hourly_rate" ? "0.01" : "1") : undefined} value={draft[key] || ""} onChange={e => setDraft({ ...draft, [key]: e.target.value })} />}</label>)}<button className="live-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></form></aside></div></>;
}

function SettingsPanel() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [items, setItems] = useState<Setting[]>([]);
  const [draft, setDraft] = useState({ setting_key: "", value: "", value_type: "string", description: "", is_public: true });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() { const r = await settingsApi.admin(); setSettings(r.data.data.map); setItems(r.data.data.items); }
  useEffect(() => { load().catch(e => setError(message(e))); }, []);
  async function save(e: FormEvent) { e.preventDefault(); if (!settings) return; setBusy(true); setError(""); try { await settingsApi.update( { is_user_panel_visible: settings.is_user_panel_visible, is_fixed_hours: settings.is_fixed_hours, fixed_booking_hours: settings.fixed_booking_hours }); await load(); setNotice("Booking settings saved."); } catch (err) { setError(message(err)); } finally { setBusy(false); } }
  async function saveCustom(e: FormEvent) { e.preventDefault(); setBusy(true); setError(""); try { let value: unknown = draft.value; if (draft.value_type === "boolean") { if (!["true", "false"].includes(draft.value)) throw new Error("Enter true or false."); value = draft.value === "true"; } if (draft.value_type === "number") { value = Number(draft.value); if (!draft.value.trim() || !Number.isFinite(value)) throw new Error("Enter a valid number."); } if (draft.value_type === "json") value = JSON.parse(draft.value); await settingsApi.upsert( { ...draft, value }); await load(); setDraft({ setting_key: "", value: "", value_type: "string", description: "", is_public: true }); setNotice("Setting saved."); } catch (err) { setError(message(err)); } finally { setBusy(false); } }
  async function remove(key: string) { if (!window.confirm("Delete setting " + key + "?")) return; setBusy(true); setError(""); try { await settingsApi.remove(key); await load(); setNotice("Setting deleted."); } catch (err) { setError(message(err)); } finally { setBusy(false); } }
  const core = ["is_user_panel_visible", "is_fixed_hours", "fixed_booking_hours"];
  return <><Feedback error={error} notice={notice} /><div className="live-columns"><div><div className="live-section-head"><div><h2>Booking settings</h2><p>Control customer access and session duration.</p></div></div>{!settings && !error && <p>Loading settings…</p>}{settings && <form className="live-card live-form" onSubmit={save}><label className="live-check"><input type="checkbox" checked={settings.is_user_panel_visible} onChange={e => setSettings({ ...settings, is_user_panel_visible: e.target.checked })} /> Enable customer bookings</label><label className="live-check"><input type="checkbox" checked={settings.is_fixed_hours} onChange={e => setSettings({ ...settings, is_fixed_hours: e.target.checked })} /> Require a fixed duration</label><label>Fixed duration in hours<input type="number" min="1" max="24" required value={settings.fixed_booking_hours} onChange={e => setSettings({ ...settings, fixed_booking_hours: Number(e.target.value) })} /></label><button className="live-primary" disabled={busy}>Save settings</button></form>}<h2>Custom settings</h2>{items.filter(i => !core.includes(i.setting_key)).map(i => <article className="live-card" key={i.setting_key}><div className="live-card-heading"><h3>{i.setting_key}</h3><span className="live-status">{i.is_public ? "Public" : "Private"}</span></div><p>{JSON.stringify(i.value)}</p><p className="live-muted">{i.description}</p><div className="live-card-actions"><button className="live-secondary" onClick={() => setDraft({ setting_key: i.setting_key, value: i.value_type === "json" ? JSON.stringify(i.value) : String(i.value), value_type: i.value_type, description: i.description || "", is_public: Boolean(i.is_public) })}>Edit</button><button className="live-link danger" disabled={busy} onClick={() => void remove(i.setting_key)}>Delete</button></div></article>)}</div>
  <aside className="live-panel"><h2>Custom setting</h2><p className="live-muted">Create or update a setting by key.</p><form className="live-form" onSubmit={saveCustom}><label>Key<input required pattern="[a-z][a-z0-9_]{1,99}" value={draft.setting_key} onChange={e => setDraft({ ...draft, setting_key: e.target.value })} /></label><label>Type<select value={draft.value_type} onChange={e => setDraft({ ...draft, value_type: e.target.value })}>{["string", "number", "boolean", "json"].map(v => <option key={v}>{v}</option>)}</select></label><label>Value<textarea required value={draft.value} onChange={e => setDraft({ ...draft, value: e.target.value })} /></label><label>Description<input value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label><label className="live-check"><input type="checkbox" checked={draft.is_public} onChange={e => setDraft({ ...draft, is_public: e.target.checked })} /> Public</label><button className="live-primary" disabled={busy}>Save setting</button></form></aside></div></>;
}

