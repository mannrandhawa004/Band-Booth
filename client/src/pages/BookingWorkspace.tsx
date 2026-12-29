import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ADMIN_FEE, BACKLINE_OPTIONS, BOOKING_WINDOW_DAYS, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_TEL,
  HOLD_MINUTES, LOCK_IN_HOURS, POLICY_SUMMARY, PREBOOKING_MESSAGE, ROOMS, SESSIONS, STAGE_LIGHTING, TIMEZONE,
  type Booking, type RoomId, type SessionId,
  availabilityReason, backlineNames, backlineTotal, book, canSelfService, createBlockId, createBookingId,
  day, formatDateCompact, formatDateLong, formatDateShort, formatMelbourneDateTime, getRoom,
  isLocked, isSessionAvailable, isValidContactNumber, lockInTime, money, quoteTotal, sessionEndMs, sessionLabel, sessionPrice,
  sessionStartMs, setProfile, statusLabel, today, updateBooking, useDemo,
} from "../utils/bookingDemo";
import "./BookingWorkspace.css";
import AdminCharts, { netOnline } from "./AdminCharts";
import { useAuthSession, signOutAuth } from "../utils/auth";
import { api, message as apiMessage } from "../utils/api";
import {
  Activity,
  ArrowUpRight,
  Ban,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  DollarSign,
  LockKeyhole,
  LogOut,
  MapPin,
  Percent,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

type Step = "board" | "email" | "details" | "payment" | "confirmation";
type Draft = {
  id: string;
  roomId: RoomId;
  date: string;
  session: SessionId;
  name: string;
  email: string;
  phone: string;
  title: string;
  organisation: string;
  backline: string[];
  lighting: boolean;
  onlineTotal: number;
};

function makeDraft(roomId: RoomId, date: string, session: SessionId, profile: { name: string; email: string; phone: string }, existing?: Booking): Draft {
  const lighting = existing?.lighting && roomId === "green" ? true : false;
  return {
    id: existing?.id || createBookingId(),
    roomId, date, session,
    name: existing?.name || profile.name || "",
    email: existing?.email || profile.email || "",
    phone: existing?.phone || profile.phone || "",
    title: existing?.title || "",
    organisation: existing?.organisation || "",
    backline: existing?.backline || [],
    lighting,
    onlineTotal: quoteTotal(roomId, date, session, lighting),
  };
}

function toBooking(d: Draft): Booking {
  return {
    id: d.id,
    roomId: d.roomId,
    date: d.date,
    session: d.session,
    startAt: new Date(sessionStartMs(d.date, d.session)).toISOString(),
    endAt: new Date(sessionEndMs(d.date, d.session)).toISOString(),
    name: d.name.trim(),
    email: d.email.trim(),
    phone: d.phone.trim(),
    title: d.title.trim(),
    organisation: d.organisation.trim(),
    backline: d.backline,
    lighting: d.lighting && d.roomId === "green",
    onlineTotal: quoteTotal(d.roomId, d.date, d.session, d.lighting && d.roomId === "green"),
    backlineTotal: backlineTotal(d.backline),
    currency: "AUD",
    status: "confirmed",
    paymentStatus: "paid",
    refund: 0,
    notes: "",
    createdAt: new Date().toISOString(),
    source: "web",
  };
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close(); }, []);
  return <dialog className="bw-modal" ref={ref} onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}><header><h2>{title}</h2><button aria-label="Close dialog" onClick={close}>×</button></header>{children}</dialog>;
}

export function ProfilePopup({ close }: { close: () => void }) {
  const session = useAuthSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwPending, setPwPending] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwNotice, setPwNotice] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = previous; };
  }, []);
  if (!session) return null;
  async function signOut() {
    setPending(true);
    try { await signOutAuth(); close(); }
    catch { setMessage("Could not sign out. Please try again."); setPending(false); }
  }
  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setPwError("");
    setPwNotice("");
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    if (newPassword === oldPassword) {
      setPwError("New password must be different from old password.");
      return;
    }
    setPwPending(true);
    try {
      const res = await api.patch<{ message?: string }>("/user/auth/change-password", {
        old_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setPwNotice(res.data?.message || "Password changed successfully.");
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPwError(apiMessage(err));
    } finally {
      setPwPending(false);
    }
  }
  return createPortal(<dialog ref={dialog} className="booking-dialog profile-dialog" aria-labelledby="profile-title" onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="profile-heading">
      <div><p className="section-label">YOUR ACCOUNT</p><h2 id="profile-title">Your profile.</h2></div>
      <button type="button" className="profile-close" aria-label="Close profile" onClick={close}><X size={22} /></button>
    </div>
    <div className="profile-identity"><span className="auth-avatar" aria-hidden="true">{session.user.email.slice(0, 2).toUpperCase()}</span><div><strong>Account email</strong><p>{session.user.email}</p></div></div>
    {session.user.role === "user" && (
      <div style={{ margin: "10px 0", padding: "11px 13px", borderRadius: 10, border: "1px solid #d5e2df", background: "#f7faf9" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div>
            <strong style={{ fontSize: 13.5 }}>Password</strong>
            <p style={{ margin: "1px 0 0", fontSize: 12, color: "#5d6f6d" }}>Update your account password.</p>
          </div>
          <button
            type="button"
            className="auth-signout"
            style={{ padding: "6px 11px", fontSize: 12.5 }}
            onClick={() => {
              setPwOpen((prev) => !prev);
              setPwError("");
              setPwNotice("");
            }}
          >
            <LockKeyhole size={13} aria-hidden="true" />
            {pwOpen ? "Close" : "Change password"}
          </button>
        </div>
        {pwOpen && (
          <form onSubmit={handleChangePassword} style={{ display: "grid", gap: 8, marginTop: 10 }}>
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Current password
              <input
                type="password"
                required
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                style={{ padding: "7px 10px", borderRadius: 7, border: "1px solid #c5d4d0", background: "#fff", font: "inherit", fontSize: 13 }}
              />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                New password
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{ padding: "7px 10px", borderRadius: 7, border: "1px solid #c5d4d0", background: "#fff", font: "inherit", fontSize: 13, minWidth: 0 }}
                />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Confirm new password
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ padding: "7px 10px", borderRadius: 7, border: "1px solid #c5d4d0", background: "#fff", font: "inherit", fontSize: 13, minWidth: 0 }}
                />
              </label>
            </div>
            {pwError && <p role="alert" style={{ margin: 0, color: "#9b2828", fontSize: 12 }}>{pwError}</p>}
            {pwNotice && <p role="status" style={{ margin: 0, color: "#176846", fontSize: 12, fontWeight: 600 }}>{pwNotice}</p>}
            <button type="submit" className="button button-coral" disabled={pwPending} style={{ padding: "9px 14px", fontSize: 13, minHeight: 0 }}>
              {pwPending ? "Updating..." : "Update password"}
            </button>
          </form>
        )}
      </div>
    )}
    {message && <p role="alert" className="profile-status">{message}</p>}
    <div className="profile-footer"><Link className="text-link" to="/account" onClick={close}>Account</Link>{session.user.role === "user" && <Link className="text-link" to="/account/bookings" onClick={close}>My bookings <ArrowUpRight size={16} /></Link>}<button className="auth-signout" disabled={pending} onClick={signOut}><LogOut size={16} />{pending ? "Signing out..." : "Sign out"}</button></div>
  </dialog>, document.body);
}

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <section className="bw page-width">
    <div className="bw-banner">Frontend demo · No real payments are taken · Bookings and availability are stored on this device until the API is connected.</div>
    <div className="bw-heading"><div><p className="bw-eyebrow">THE BAND BOOTH / REHEARSALS</p><h1>{title}</h1><p>{subtitle}</p></div><nav><Link to="/book">Book a session</Link><Link to="/account/bookings">My bookings</Link></nav></div>
    {children}
  </section>;
}

function Summary({ value }: { value: Pick<Booking, "roomId" | "date" | "session" | "onlineTotal" | "backline" | "lighting"> }) {
  const room = getRoom(value.roomId);
  const backline = backlineTotal(value.backline);
  return <div className="bw-summary">
    <strong>{room.name}</strong>
    <span>{formatDateShort(value.date)} · {sessionLabel(value.session)}</span>
    <span>Room session <b>{money(sessionPrice(value.roomId, value.date, value.session))}</b></span>
    {value.lighting && value.roomId === "green" && <span>Stage lighting <b>{money(STAGE_LIGHTING.price)}</b></span>}
    <span>Online total <b>{money(value.onlineTotal)} AUD</b></span>
    <span>Backline hire (payable separately) <b>{money(backline)}</b></span>
  </div>;
}

function StatusPill({ status }: { status: Booking["status"] }) {
  return <span className={"bw-pill bw-pill-" + status}>{statusLabel(status)}</span>;
}

type SlotAvailability = { available: boolean; kind: "available" | "booked" | "blocked" | "too-soon" | "outside-window" | "past"; label: string; hint: string; reason: string | null };

function slotAvailability(roomId: RoomId, dateStr: string, session: SessionId, excludeId?: string): SlotAvailability {
  const reason = availabilityReason(roomId, dateStr, session, excludeId);
  if (!reason) return { available: true, kind: "available", label: "Available", hint: "Tap to select", reason: null };
  if (reason === "Unavailable") return { available: false, kind: "booked", label: "Booked", hint: "Already booked", reason };
  if (reason === "Blocked by venue") return { available: false, kind: "blocked", label: "Blocked", hint: "Blocked by venue", reason };
  if (reason.startsWith("Too soon")) return { available: false, kind: "too-soon", label: "Too soon", hint: "Needs 1 hour notice", reason };
  if (reason.startsWith("Outside")) return { available: false, kind: "outside-window", label: "Outside window", hint: "Beyond 28-day window", reason };
  return { available: false, kind: "past", label: "Past", hint: "Session has passed", reason };
}

function SlotStatusPill({ slot, selected }: { slot: SlotAvailability; selected?: boolean }) {
  if (selected) return <span className="bw-status-pill is-selected-pill"><Check size={13} aria-hidden="true" /> Selected</span>;
  if (slot.available) return <span className="bw-status-pill is-available-pill"><span className="bw-status-dot" aria-hidden="true" />Available</span>;
  return <span className={"bw-status-pill is-unavailable-pill is-" + slot.kind}><X size={12} aria-hidden="true" />{slot.label}</span>;
}

export function BookingPage() {
  const state = useDemo();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const original = state.bookings.find(b => b.id === params.get("move"));
  const [date, setDate] = useState(() => {
    const q = params.get("date");
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : today();
  });
  const [filter, setFilter] = useState<RoomId | "">(() => {
    const room = params.get("room");
    return room && ROOMS.some(r => r.id === room) ? room as RoomId : "";
  });
  const [view, setView] = useState<"Day" | "Month" | "Grid" | "List">("Day");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState<Step>("board");
  const [error, setError] = useState("");
  const [infoRoom, setInfoRoom] = useState<RoomId | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [paying, setPaying] = useState(false);
  const autoSelected = useRef(false);

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  useEffect(() => {
    if (autoSelected.current) return;
    const roomParam = params.get("room") as RoomId | null;
    const sessionParam = params.get("session") as SessionId | null;
    if (!roomParam || !sessionParam) return;
    if (!ROOMS.some(r => r.id === roomParam)) return;
    if (sessionParam !== "day" && sessionParam !== "night") return;
    autoSelected.current = true;
    const reason = availabilityReason(roomParam, date, sessionParam, original?.id);
    if (reason) { setError(reason + ". Please choose another time."); return; }
    setDraft(makeDraft(roomParam, date, sessionParam, state.profile, original));
    setHoldExpiresAt(Date.now() + HOLD_MINUTES * 60_000);
  }, [params, date, original, state.profile]);

  const shownRooms = useMemo(() => ROOMS.filter(r => !filter || filter === r.id), [filter]);
  const daySummary = useMemo(() => {
    let free = 0;
    shownRooms.forEach(r => { SESSIONS.forEach(s => { if (slotAvailability(r.id, date, s.id, original?.id).available) free += 1; }); });
    return { free, total: shownRooms.length * SESSIONS.length };
  }, [shownRooms, date, original]);

  function selectSession(roomId: RoomId, session: SessionId) {
    const reason = availabilityReason(roomId, date, session, original?.id);
    if (reason) { setError(reason + "."); return; }
    const next = makeDraft(roomId, date, session, state.profile, original);
    if (draft && step !== "board") {
      next.name = draft.name; next.email = draft.email; next.phone = draft.phone;
      next.title = draft.title; next.organisation = draft.organisation; next.backline = draft.backline;
      next.lighting = roomId === "green" ? draft.lighting : false;
      next.onlineTotal = quoteTotal(roomId, date, session, next.lighting);
    }
    setDraft(next);
    setError("");
    setHoldExpiresAt(Date.now() + HOLD_MINUTES * 60_000);
  }

  function beginBooking() {
    if (!draft) return;
    if (availabilityReason(draft.roomId, draft.date, draft.session, original?.id)) {
      setError("That session is no longer available. Please choose another time.");
      return;
    }
    setHoldExpiresAt(Date.now() + HOLD_MINUTES * 60_000);
    setStep(original ? "details" : "email");
    setError("");
  }

  function updateDraft(patch: Partial<Draft>) {
    setDraft(prev => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (next.roomId !== "green") next.lighting = false;
      next.onlineTotal = quoteTotal(next.roomId, next.date, next.session, next.lighting);
      return next;
    });
  }

  function toggleBackline(id: string) {
    if (!draft) return;
    const has = draft.backline.includes(id);
    let next = draft.backline.filter(x => x !== id);
    if (!has) {
      if (id === "cfFullDrumKit") next = next.filter(x => x !== "cfAddDrumKitHire");
      if (id === "cfAddDrumKitHire") next = next.filter(x => x !== "cfFullDrumKit");
      next.push(id);
    }
    updateDraft({ backline: next });
  }

  function confirmPayment() {
    if (!draft) return;
    setPaying(true);
    setError("");
    window.setTimeout(() => {
      try {
        if (Date.now() >= holdExpiresAt) throw new Error("Your selection expired. Please return to availability and choose a session again.");
        if (original && isLocked(original.date, original.session)) throw new Error("This booking is locked within 48 hours of the session. Please contact the venue.");
        const booking = toBooking(draft);
        book(booking, original?.id);
        setProfile({ name: booking.name, email: booking.email, phone: booking.phone });
        setStep("confirmation");
      } catch (e) { setError((e as Error).message); }
      finally { setPaying(false); }
    }, 900);
  }

  const holdRemaining = Math.max(0, holdExpiresAt - now);
  const holdMinutes = Math.ceil(holdRemaining / 60000);
  const holdExpired = holdExpiresAt > 0 && holdRemaining <= 0;

  const monthDays = useMemo(() => Array.from({ length: BOOKING_WINDOW_DAYS + 1 }, (_, i) => day(i)), []);

  return <Shell title={original ? "Move your session." : "Make room for music."} subtitle="Two 6.5-hour sessions, five rooms. All times are shown in Melbourne local time.">
    {step === "board" ? <>
      <div className="bw-toolbar">
        <label>Session date<input type="date" min={today()} max={day(BOOKING_WINDOW_DAYS)} value={date} onChange={e => { setDate(e.target.value); setDraft(null); setError(""); }} /></label>
        <label>Room<select value={filter} onChange={e => setFilter(e.target.value as RoomId | "")}><option value="">All rooms</option>{ROOMS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <div className="bw-tabs" aria-label="Calendar view">{(["Day", "Month", "Grid", "List"] as const).map(v => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}</div>
      </div>
      <p className="bw-muted" style={{ marginTop: -8, marginBottom: 14 }}>{SESSIONS.map(s => `${s.name} ${s.label}`).join(" · ")} · Up to {BOOKING_WINDOW_DAYS} days ahead · 1 hour notice · Melbourne time.</p>

      <div className="bw-availability-summary" aria-live="polite">
        <p className="bw-availability-count">
          <strong>{daySummary.free} of {daySummary.total} session{daySummary.total === 1 ? "" : "s"} available</strong>
          <span className="bw-summary-date"><CalendarDays size={14} aria-hidden="true" />{formatDateShort(date)}</span>
          {daySummary.free === 0 && <span className="bw-availability-none">— try another date or room</span>}
        </p>
        <ul className="bw-legend" aria-label="Availability legend">
          <li><span className="bw-legend-swatch is-available" aria-hidden="true" />Available — tap to select</li>
          <li><span className="bw-legend-swatch is-selected" aria-hidden="true" />Selected</li>
          <li><span className="bw-legend-swatch is-unavailable" aria-hidden="true" />Unavailable</li>
        </ul>
        <button type="button" className="bw-available-toggle" aria-pressed={availableOnly} onClick={() => setAvailableOnly(v => !v)}>
          <span className="bw-toggle-track" aria-hidden="true"><span className="bw-toggle-thumb" /></span>
          Available only
        </button>
      </div>

      {view === "Month" && <div className="bw-month">{monthDays.map(d => {
        const free = shownRooms.reduce((n, r) => n + SESSIONS.filter(s => isSessionAvailable(r.id, d, s.id, original?.id)).length, 0);
        const total = shownRooms.length * SESSIONS.length;
        const isSelected = d === date;
        const classes = ["bw-month-cell", free === 0 ? "is-full" : "has-free", isSelected ? "bw-month-selected" : ""].filter(Boolean).join(" ");
        return <button key={d} className={classes} aria-pressed={isSelected} aria-label={`${formatDateLong(d)}, ${free === 0 ? "fully booked" : free + " of " + total + " sessions available"}`} onClick={() => { setDate(d); setView("Day"); setDraft(null); }}>
          <strong>{formatDateCompact(d)}</strong>
          <span>{new Date(d + "T12:00:00Z").toLocaleDateString("en-AU", { weekday: "short", timeZone: "UTC" })}</span>
          <span className="bw-month-status">{free === 0 ? "Fully booked" : `${free} of ${total} free`}</span>
          <span className="bw-month-bar" aria-hidden="true"><span style={{ width: `${total ? Math.round(free / total * 100) : 0}%` }} /></span>
        </button>;
      })}</div>}

      {view === "Grid" && <article className="bw-card" style={{ overflowX: "auto" }}><table className="bw-grid-table"><thead><tr><th>Session</th>{shownRooms.map(r => <th key={r.id}><button className="bw-room-title" onClick={() => setInfoRoom(r.id)} style={{ color: r.color }}>{r.shortName}</button></th>)}</tr></thead><tbody>{SESSIONS.map(s => <tr key={s.id}><th><div>{s.name}</div><small>{s.label}</small></th>{shownRooms.map(r => { const slot = slotAvailability(r.id, date, s.id, original?.id); const selected = draft?.roomId === r.id && draft.session === s.id && draft.date === date; const hidden = availableOnly && !slot.available; return <td key={r.id}><button className={"bw-cell" + (selected ? " is-selected bw-cell--selected" : slot.available ? " bw-cell--available" : " bw-cell--unavailable is-" + slot.kind)} disabled={!slot.available} aria-pressed={selected} aria-label={`${r.name}, ${s.name} ${s.label}, ${selected ? "selected" : slot.available ? "available, " + money(sessionPrice(r.id, date, s.id)) : slot.label + ". " + (slot.reason || "")}`} data-state={selected ? "selected" : slot.kind} onClick={() => selectSession(r.id, s.id)}>{hidden ? <span aria-hidden="true">—</span> : selected ? <span className="bw-cell-main"><Check size={15} aria-hidden="true" />{money(sessionPrice(r.id, date, s.id))}</span> : slot.available ? <span className="bw-cell-main">{money(sessionPrice(r.id, date, s.id))}<small>Available</small></span> : <span className="bw-cell-main"><X size={13} aria-hidden="true" />{slot.label}</span>}</button></td>; })}</tr>)}</tbody></table></article>}

      {view === "List" && <div className="bw-list-view">{shownRooms.map(r => {
        const roomSlots = SESSIONS.map(s => slotAvailability(r.id, date, s.id, original?.id));
        const roomFree = roomSlots.filter(x => x.available).length;
        return <article className="bw-card" key={r.id}><div className="bw-list-head"><div><button className="bw-room-title" onClick={() => setInfoRoom(r.id)}><span className="room-dot" style={{ background: r.color }} /> {r.name}</button><p className="bw-muted">{r.size}</p></div><span className={"bw-room-availability" + (roomFree ? "" : " is-none")}>{roomFree ? `${roomFree} of 2 available` : "Fully booked"}</span></div><div className="bw-list-slots">{SESSIONS.map((s, idx) => { const slot = roomSlots[idx]; const selected = draft?.roomId === r.id && draft.session === s.id && draft.date === date; if (availableOnly && !slot.available) return null; return <button key={s.id} className={"bw-slot bw-slot-row" + (selected ? " is-selected bw-slot--selected" : slot.available ? " bw-slot--available" : " bw-slot--unavailable is-" + slot.kind)} disabled={!slot.available} aria-pressed={selected} aria-label={`${r.name}, ${s.name} ${s.label}, ${selected ? "selected" : slot.available ? "available, " + money(sessionPrice(r.id, date, s.id)) + ". Tap to select" : slot.label + ". " + (slot.reason || "")}`} data-state={selected ? "selected" : slot.kind} onClick={() => selectSession(r.id, s.id)}><span className="bw-slot-row-main"><strong>{s.name} · {s.label}</strong><small>6.5 hours · {selected ? "Ready to book" : slot.available ? "Tap to select this session" : slot.hint}</small></span><span className="bw-slot-right"><SlotStatusPill slot={slot} selected={selected} /><span className="bw-slot-price">{money(sessionPrice(r.id, date, s.id))}</span></span></button>; })}{availableOnly && roomFree === 0 && <p className="bw-muted bw-list-none">No available sessions in this room on {formatDateShort(date)}.</p>}</div></article>;
      })}</div>}

      {view === "Day" && <div className="bw-room-grid">{shownRooms.map(r => {
        const roomSlots = SESSIONS.map(s => slotAvailability(r.id, date, s.id, original?.id));
        const roomFree = roomSlots.filter(x => x.available).length;
        return <article className={"bw-room" + (draft?.roomId === r.id ? " bw-room--selected" : "")} key={r.id} style={{ borderTopColor: r.color }}>
        <div className="bw-room-head">
          <button className="bw-room-title" onClick={() => setInfoRoom(r.id)}>{r.name} <span aria-hidden="true">↗</span></button>
          <span className={"bw-room-availability" + (roomFree ? "" : " is-none")}>{roomFree ? `${roomFree} of 2 available` : "Fully booked"}</span>
        </div>
        <p>{r.size}</p>
        {SESSIONS.map((s, idx) => {
          const slot = roomSlots[idx];
          const selected = draft?.roomId === r.id && draft.session === s.id && draft.date === date;
          if (availableOnly && !slot.available) return null;
          return <div key={s.id}>
            {idx === 1 && !availableOnly && <p className="bw-gap" aria-hidden="true"><Clock3 size={12} aria-hidden="true" /> 4:30–5:00 pm · Changeover</p>}
            <button className={"bw-slot" + (selected ? " is-selected bw-slot--selected" : slot.available ? " bw-slot--available" : " bw-slot--unavailable is-" + slot.kind)} disabled={!slot.available} aria-pressed={selected} aria-label={`${r.name}, ${formatDateShort(date)}, ${s.name} ${s.label}, ${selected ? "selected, " + money(sessionPrice(r.id, date, s.id)) : slot.available ? "available, " + money(sessionPrice(r.id, date, s.id)) + ". Tap to select" : slot.label + ". " + (slot.reason || "Unavailable")}`} data-state={selected ? "selected" : slot.kind} onClick={() => selectSession(r.id, s.id)}>
              <span className="bw-slot-top"><strong>{s.name}</strong><SlotStatusPill slot={slot} selected={selected} /></span>
              <span className="bw-slot-time">{s.label}</span>
              <span className="bw-slot-bottom">
                <span className="bw-slot-price">{money(sessionPrice(r.id, date, s.id))}</span>
                <span className="bw-slot-cta">{selected ? "Ready to book →" : slot.available ? "Tap to select →" : slot.hint}</span>
              </span>
              <small>6.5-hour session · Melbourne time</small>
            </button>
          </div>;
        })}
        {availableOnly && roomFree === 0 && <p className="bw-room-none">No available sessions<br />on {formatDateShort(date)}</p>}
      </article>;
      })}</div>}

      {error && <p role="alert" className="bw-error" style={{ marginTop: 16 }}>{error}</p>}

      {draft && <div className="bw-selection" aria-live="polite">
        <span><strong>{getRoom(draft.roomId).name}</strong> · {formatDateShort(draft.date)} · {sessionLabel(draft.session)} · {money(draft.onlineTotal)}</span>
        <div className="bw-selection-actions"><button onClick={() => { setDraft(null); setError(""); }}>Cancel</button><button className="bw-primary" onClick={beginBooking}>{original ? "Continue" : "Book"} →</button></div>
      </div>}
    </> : draft && <div className="bw-checkout">
      <aside>
        <p className="bw-eyebrow">YOUR SESSION</p>
        <Summary value={draft} />
        <div className="bw-aside-meta">
          <p><CalendarDays size={14} aria-hidden="true" /> {formatDateLong(draft.date)}</p>
          <p><Clock3 size={14} aria-hidden="true" /> {sessionLabel(draft.session)} (Australia/Melbourne)</p>
          <p><MapPin size={14} aria-hidden="true" /> {getRoom(draft.roomId).name} · {getRoom(draft.roomId).size}</p>
          <p><ShieldCheck size={14} aria-hidden="true" /> Lock-in: {formatMelbourneDateTime(lockInTime(draft.date, draft.session).getTime())}</p>
        </div>
        {step !== "confirmation" && <p className={holdExpired ? "bw-error" : "bw-muted"}>Selection hold {holdExpired ? "expired" : `expires in ${holdMinutes} minute${holdMinutes === 1 ? "" : "s"}`}.</p>}
        <p className="bw-muted">Full payment is taken now to confirm the booking. Backline hire is selected here but paid separately at the venue.</p>
      </aside>
      <article className="bw-card">
        {step === "email" && <form onSubmit={e => { e.preventDefault(); setStep("details"); setError(""); }}>
          <p className="bw-eyebrow">NEW BOOKING</p>
          <h2>Who's booking?</h2>
          <p>To start, please enter your email address. You'll be the holder of this new booking.</p>
          <label>Email<input type="email" required autoComplete="email" value={draft.email} onChange={e => updateDraft({ email: e.target.value })} placeholder="you@example.com" /></label>
          <p className="bw-muted">If you already have an account, you'll be signed in. If not, you'll complete your details on the next step. (Frontend demo: no real account is created.)</p>
          <div className="bw-actions"><button type="button" onClick={() => { setStep("board"); setError(""); }}>Back</button><button className="bw-primary" type="submit">Next →</button></div>
        </form>}

        {step === "details" && <form onSubmit={e => {
          e.preventDefault();
          if (!draft.email.trim()) { setError("Email is required."); return; }
          if (!draft.name.trim()) { setError("Name is required."); return; }
          if (!draft.phone.trim()) { setError("Contact number is required."); return; }
          if (!isValidContactNumber(draft.phone)) { setError("Enter a valid contact number (7–15 digits; spaces, brackets, + and - are fine)."); return; }
          if (draft.backline.includes("cfFullDrumKit") && draft.backline.includes("cfAddDrumKitHire")) { setError("Full Drum Kit and Drums Only cannot both be selected."); return; }
          setError(""); setStep("payment");
        }}>
          <p className="bw-eyebrow">BOOKING DETAILS</p>
          <h2>Add your details & extras.</h2>
          <div className="bw-field-grid">
            <label>Email<input type="email" required value={draft.email} onChange={e => updateDraft({ email: e.target.value })} /></label>
            <label>Contact number<input required type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="+61 4xx xxx xxx" value={draft.phone} onChange={e => updateDraft({ phone: e.target.value })} /></label>
            <label>Name<input required type="text" autoComplete="name" value={draft.name} onChange={e => updateDraft({ name: e.target.value })} /></label>
            <label>Booking title <span className="bw-optional">(optional)</span><input type="text" value={draft.title} onChange={e => updateDraft({ title: e.target.value })} placeholder="e.g. Band rehearsal" /></label>
            <label className="bw-span-2">Organisation <span className="bw-optional">(optional)</span><input type="text" autoComplete="organization" value={draft.organisation} onChange={e => updateDraft({ organisation: e.target.value })} /></label>
          </div>

          <fieldset className="bw-fieldset"><legend>Backline hire</legend>
            <p className="bw-muted">{PREBOOKING_MESSAGE}</p>
            <div className="bw-check-list">{BACKLINE_OPTIONS.map(option => {
              const checked = draft.backline.includes(option.id);
              const conflict = (option.id === "cfFullDrumKit" && draft.backline.includes("cfAddDrumKitHire")) || (option.id === "cfAddDrumKitHire" && draft.backline.includes("cfFullDrumKit"));
              return <label className={"bw-check" + (conflict && !checked ? " is-disabled-note" : "")} key={option.id}>
                <input type="checkbox" checked={checked} onChange={() => toggleBackline(option.id)} />
                <span className="bw-check-copy"><span className="bw-check-label">{option.label} <strong>{money(option.price)}</strong></span><small>{option.detail}</small></span>
              </label>;
            })}</div>
            <p className="bw-muted">Backline total (payable separately at the venue): <strong>{money(backlineTotal(draft.backline))}</strong></p>
          </fieldset>

          {draft.roomId === "green" && <fieldset className="bw-fieldset"><legend>Online add-on</legend>
            <label className="bw-check"><input type="checkbox" checked={draft.lighting} onChange={e => updateDraft({ lighting: e.target.checked })} />
              <span className="bw-check-copy"><span className="bw-check-label">{STAGE_LIGHTING.name} <strong>{money(STAGE_LIGHTING.price)}</strong></span><small>Charged online with your booking. Green Room only. Max 1 per booking.</small></span>
            </label>
          </fieldset>}

          <div className="bw-policy"><strong>Before you continue</strong><p>{POLICY_SUMMARY}</p><p>This booking will be <strong>locked {LOCK_IN_HOURS} hours before the session</strong> ({formatMelbourneDateTime(lockInTime(draft.date, draft.session).getTime())}). After lock-in, contact the venue to change or cancel.</p></div>

          <div className="bw-total-row"><span>Online total (charged now)</span><strong>{money(draft.onlineTotal)} AUD</strong></div>
          <div className="bw-total-row bw-total-row-muted"><span>Backline hire (payable separately)</span><strong>{money(backlineTotal(draft.backline))}</strong></div>

          {error && <p role="alert" className="bw-error">{error}</p>}
          <div className="bw-actions"><button type="button" onClick={() => { setStep(original ? "board" : "email"); setError(""); }}>Back</button><button className="bw-primary" type="submit">Confirm your booking →</button></div>
        </form>}

        {step === "payment" && <div>
          <p className="bw-eyebrow">PAYMENT</p>
          <h2>Pay and lock it in.</h2>
          <p>You are paying the full booking amount now. The booking is only confirmed after payment succeeds.</p>
          <div className="bw-payment-card">
            <div className="bw-total-row"><span>{getRoom(draft.roomId).name} · {formatDateShort(draft.date)} · {sessionLabel(draft.session)}</span><strong>{money(sessionPrice(draft.roomId, draft.date, draft.session))}</strong></div>
            {draft.lighting && draft.roomId === "green" && <div className="bw-total-row"><span>Stage lighting</span><strong>{money(STAGE_LIGHTING.price)}</strong></div>}
            <div className="bw-total-row bw-total-row-grand"><span>Total charged now</span><strong>{money(draft.onlineTotal)} AUD</strong></div>
            <p className="bw-muted">Backline hire is not included in this payment ({money(backlineTotal(draft.backline))} payable separately at the venue).</p>
          </div>
          {isLocked(draft.date, draft.session) && <p className="bw-banner" style={{ marginTop: 16 }}>This session starts within {LOCK_IN_HOURS} hours. Once confirmed, it will be locked immediately and changes will require contacting the venue.</p>}
          <div className="bw-payment-methods" aria-label="Payment methods"><span>Card</span><span>Apple Pay</span><span>Google Pay</span><span className="bw-muted">(simulated)</span></div>
          <p className="bw-muted">Demo mode: no real card is collected and no Stripe charge is made. The real build will use Stripe Payment Element / Stripe Connect.</p>
          {error && <p role="alert" className="bw-error">{error}</p>}
          <div className="bw-actions bw-actions-stack">
            <button className="bw-primary" disabled={paying || holdExpired} onClick={confirmPayment}>{paying ? "Processing payment..." : `Simulate successful payment · ${money(draft.onlineTotal)}`}</button>
            <button disabled={paying} onClick={() => setError("Payment declined (demo). Your selection is still held for a moment — you can retry.")}>Simulate declined payment</button>
            <button type="button" onClick={() => { setStep("details"); setError(""); }}>Back to details</button>
          </div>
        </div>}

        {step === "confirmation" && <div className="bw-confirmation">
          <p className="bw-eyebrow">BOOKING CONFIRMED</p>
          <h2>See you in the room.</h2>
          <p className="bw-confirm-ref">Reference <strong>{draft.id}</strong></p>
          <Summary value={toBooking(draft)} />
          <div className="bw-confirm-details">
            <p><strong>Holder</strong><span>{draft.name} · {draft.email} · {draft.phone}</span></p>
            {draft.title && <p><strong>Booking title</strong><span>{draft.title}</span></p>}
            {draft.organisation && <p><strong>Organisation</strong><span>{draft.organisation}</span></p>}
            <p><strong>Amount paid online</strong><span>{money(draft.onlineTotal)} AUD</span></p>
            <p><strong>Backline hire</strong><span>{draft.backline.length ? backlineNames(draft.backline).join(", ") + ` (${money(backlineTotal(draft.backline))} payable separately)` : "None selected"}</span></p>
            <p><strong>Lock-in time</strong><span>{formatMelbourneDateTime(lockInTime(draft.date, draft.session).getTime())} (Melbourne)</span></p>
            <p><strong>Need help?</strong><span><a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE}</a> · <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></span></p>
          </div>
          <p className="bw-muted">A confirmation email would be sent to {draft.email} (simulated in this frontend demo).</p>
          <div className="bw-actions"><button className="bw-primary" onClick={() => navigate("/account/bookings")}>Manage booking →</button><button onClick={() => { setDraft(null); setStep("board"); setError(""); }}>Book another session</button></div>
        </div>}
      </article>
    </div>}

    {infoRoom && (() => { const r = getRoom(infoRoom); return <Modal title={r.name} close={() => setInfoRoom(null)}>
      <p><strong>{r.size}</strong></p>
      <p>{r.description}</p>
      <p><strong>Included equipment</strong></p>
      <ul className="bw-equipment">{r.equipment.map(item => <li key={item}>{item}</li>)}</ul>
      <p>Each session lasts 6.5 hours. Available sessions: 10:00 am – 4:30 pm and 5:00 pm – 11:30 pm.</p>
      {r.hasStageLighting && <p>Stage lighting is available for this room as a ${STAGE_LIGHTING.price} online add-on.</p>}
      <p className="bw-muted">Backline hire is available separately and is paid at the venue.</p>
    </Modal>; })()}
  </Shell>;
}

export function MyBookings() {
  const state = useDemo();
  const [tab, setTab] = useState<"Upcoming" | "History">("Upcoming");
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const now = Date.now();
  const bookings = state.bookings
    .filter(b => b.email === state.profile.email && b.status !== "blocked")
    .filter(b => tab === "Upcoming" ? (b.status === "confirmed" && sessionStartMs(b.date, b.session) > now) : (b.status !== "confirmed" || sessionStartMs(b.date, b.session) <= now))
    .sort((a, b) => sessionStartMs(a.date, a.session) - sessionStartMs(b.date, b.session));

  return <Shell title="Your next session." subtitle={state.profile.name + " · " + state.profile.email}>
    <div className="bw-tabs">{(["Upcoming", "History"] as const).map(t => <button aria-pressed={tab === t} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div className="bw-bookings">{bookings.map(b => {
      const lockedNow = b.status === "confirmed" && isLocked(b.date, b.session);
      return <article className="bw-card" key={b.id}>
        <div className="bw-card-head"><p className="bw-eyebrow">{b.id}</p><StatusPill status={b.status} /></div>
        <Summary value={b} />
        {b.title && <p><strong>{b.title}</strong>{b.organisation ? ` · ${b.organisation}` : ""}</p>}
        <p className="bw-muted">Lock-in: {formatMelbourneDateTime(lockInTime(b.date, b.session).getTime())}</p>
        {b.status === "confirmed" && (lockedNow
          ? <p className="bw-locked-msg">Changes are locked within {LOCK_IN_HOURS} hours of the session. <a href={`tel:${CONTACT_PHONE_TEL}`}>Call {CONTACT_PHONE}</a> or <a href={`mailto:${CONTACT_EMAIL}`}>email the venue</a>.</p>
          : <div className="bw-links"><Link to={"/book?move=" + b.id + "&room=" + b.roomId + "&date=" + b.date}>Move session →</Link><button onClick={() => { setError(""); setCancel(b); }}>Cancel booking</button></div>)}
        {b.refund > 0 && <p>Simulated refund: {money(b.refund)} (after ${ADMIN_FEE} admin fee where applicable)</p>}
        {b.backline.length > 0 && <p className="bw-muted">Backline: {backlineNames(b.backline).join(", ")} (payable separately)</p>}
      </article>;
    })}</div>
    {!bookings.length && <div className="bw-card"><h2>{tab === "Upcoming" ? "No upcoming bookings yet." : "No booking history yet."}</h2><p className="bw-muted">When you make a booking, it will appear here.</p><Link to="/book" className="bw-primary" style={{ display: "inline-block", marginTop: 12, textDecoration: "none" }}>Find a session →</Link></div>}
    {cancel && <Modal title="Cancel this session?" close={() => setCancel(null)}>
      <Summary value={cancel} />
      <p>Your simulated refund is <strong>{money(Math.max(0, cancel.onlineTotal - ADMIN_FEE))}</strong> ({money(cancel.onlineTotal)} less the ${ADMIN_FEE} administration fee), in line with the published policy for changes made 48+ hours before the session.</p>
      <p className="bw-muted">No refund is available inside 24 hours. This demo applies the 48-hour self-service rule.</p>
      {error && <p role="alert" className="bw-error">{error}</p>}
      <div className="bw-actions"><button onClick={() => setCancel(null)}>Keep booking</button><button className="bw-primary" onClick={() => { try { if (!canSelfService(cancel)) throw new Error("This booking is locked and cannot be cancelled here."); const refund = Math.max(0, cancel.onlineTotal - ADMIN_FEE); updateBooking({ ...cancel, status: "cancelled", paymentStatus: "refunded", refund, cancelledAt: new Date().toISOString() }); setCancel(null); } catch (e) { setError((e as Error).message); } }}>Confirm cancellation</button></div>
    </Modal>}
  </Shell>;
}

export function AdminDashboard() {
  const state = useDemo();
  const [tab, setTab] = useState<"Overview" | "Bookings" | "Calendar" | "Customers" | "Rules" | "Activity">("Overview");
  const [from, setFrom] = useState(day(-7));
  const [to, setTo] = useState(day(7));
  const [query, setQuery] = useState("");
  const [room, setRoom] = useState<RoomId | "">("");
  const [selected, setSelected] = useState<Booking | null>(null);
  const [blockDate, setBlockDate] = useState(day(1));
  const [blockRoom, setBlockRoom] = useState<RoomId>("purple");
  const [blockSession, setBlockSession] = useState<SessionId>("day");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const filtered = state.bookings.filter(
    b =>
      b.date >= from &&
      b.date <= to &&
      (!room || b.roomId === room) &&
      (b.name + b.email + b.id + b.title + b.organisation).toLowerCase().includes(query.toLowerCase()),
  );
  const paid = filtered.filter(b => b.paymentStatus === "paid" || b.paymentStatus === "refunded");
  const net = paid.reduce((s, b) => s + netOnline(b), 0);
  const active = filtered.filter(b => b.status === "confirmed");
  const days = Math.max(1, (Date.parse(to) - Date.parse(from)) / 86400000 + 1) || 1;
  const possibleSlots = days * (room ? 1 : 5) * 2;
  const occupancy = Math.round((active.length / possibleSlots) * 100);
  const totalRefunds = paid.reduce((s, b) => s + b.refund, 0);
  const refundedCount = paid.filter(b => b.refund > 0).length;
  const backlinePayable = active.reduce((sum, booking) => sum + booking.backlineTotal, 0);
  const avgPerSession = active.length ? Math.round(net / active.length) : 0;

  const isDefaultRange = from === day(-7) && to === day(7) && !room && !query;
  function applyPreset(startOffset: number, endOffset: number) {
    setFrom(day(startOffset));
    setTo(day(endOffset));
  }
  function resetFilters() {
    setFrom(day(-7));
    setTo(day(7));
    setRoom("");
    setQuery("");
  }

  const tabMeta: Array<{ id: typeof tab; label: string; badge?: number }> = [
    { id: "Overview", label: "Overview" },
    { id: "Bookings", label: "Bookings", badge: filtered.length },
    { id: "Calendar", label: "Calendar" },
    { id: "Customers", label: "Customers" },
    { id: "Rules", label: "Rules" },
    { id: "Activity", label: "Activity", badge: state.audit.length },
  ];

  const uniqueCustomers = [...new Set(filtered.filter(b => b.email).map(b => b.email))];

  return (
    <Shell title="The studio, at a glance." subtitle="Admin workspace · All metrics and registers reflect the selected date range and filters.">
      <div className="bw-admin-nav-row">
        <div className="bw-tabs" role="tablist" aria-label="Dashboard views">
          {tabMeta.map(item => (
            <button key={item.id} role="tab" aria-selected={tab === item.id} aria-pressed={tab === item.id} onClick={() => setTab(item.id)}>
              {item.label}
              {typeof item.badge === "number" && <span className="bw-tab-count">{item.badge}</span>}
            </button>
          ))}
        </div>
        <div className="bw-presets" role="group" aria-label="Quick date presets">
          <button type="button" className={from === day(-7) && to === day(7) ? "is-active" : ""} onClick={() => applyPreset(-7, 7)}>
            ±7 days
          </button>
          <button type="button" className={from === day(-13) && to === day(0) ? "is-active" : ""} onClick={() => applyPreset(-13, 0)}>
            Last 14d
          </button>
          <button type="button" className={from === day(-29) && to === day(0) ? "is-active" : ""} onClick={() => applyPreset(-29, 0)}>
            Last 30d
          </button>
          <button type="button" className={from === day(0) && to === day(14) ? "is-active" : ""} onClick={() => applyPreset(0, 14)}>
            Next 14d
          </button>
        </div>
      </div>

      <section className="bw-card bw-admin-filter-card" aria-label="Filters">
        <div className="bw-toolbar bw-admin-toolbar">
          <label>
            From
            <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} />
          </label>
          <label>
            Room
            <select value={room} onChange={e => setRoom(e.target.value as RoomId | "")}>
              <option value="">All rooms</option>
              {ROOMS.map(r => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="bw-search-field">
            Search
            <span className="bw-search-wrap">
              <Search size={15} aria-hidden="true" />
              <input placeholder="Holder, email or reference" value={query} onChange={e => setQuery(e.target.value)} />
              {query && (
                <button type="button" className="bw-search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </span>
          </label>
        </div>
        <div className="bw-filter-meta">
          <span className="bw-muted">
            Showing <strong>{filtered.length}</strong> record{filtered.length === 1 ? "" : "s"} across <strong>{days}</strong> day{days === 1 ? "" : "s"}
          </span>
          {!isDefaultRange && (
            <button type="button" className="bw-reset-link" onClick={resetFilters}>
              Reset filters
            </button>
          )}
        </div>
      </section>

      {tab === "Overview" && (
        <>
          <div className="bw-stats">
            <article className="bw-card bw-stat-card bw-stat--cyan">
              <div className="bw-stat-head">
                <p>Net online revenue</p>
                <span className="bw-stat-icon" aria-hidden="true">
                  <DollarSign size={16} />
                </span>
              </div>
              <strong>{money(net)}</strong>
              <small className="bw-stat-sub">Avg {money(avgPerSession)} per confirmed session</small>
            </article>

            <article className="bw-card bw-stat-card bw-stat--teal">
              <div className="bw-stat-head">
                <p>Confirmed sessions</p>
                <span className="bw-stat-icon" aria-hidden="true">
                  <CalendarDays size={16} />
                </span>
              </div>
              <strong>{active.length}</strong>
              <small className="bw-stat-sub">Venue backline: {money(backlinePayable)}</small>
            </article>

            <article className="bw-card bw-stat-card bw-stat--ink">
              <div className="bw-stat-head">
                <p>Session occupancy</p>
                <span className="bw-stat-icon" aria-hidden="true">
                  <Percent size={16} />
                </span>
              </div>
              <strong>{occupancy}%</strong>
              <small className="bw-stat-sub">
                {active.length} of {possibleSlots} possible slots
              </small>
            </article>

            <article className="bw-card bw-stat-card bw-stat--amber">
              <div className="bw-stat-head">
                <p>Refunds</p>
                <span className="bw-stat-icon" aria-hidden="true">
                  <RotateCcw size={16} />
                </span>
              </div>
              <strong>{money(totalRefunds)}</strong>
              <small className="bw-stat-sub">
                {refundedCount} refunded booking{refundedCount === 1 ? "" : "s"}
              </small>
            </article>
          </div>
          <AdminCharts confirmed={active} paid={paid} from={from} to={to} room={room} />
        </>
      )}

      {(tab === "Bookings" || tab === "Overview" || tab === "Calendar") && (
        <article className="bw-card bw-register-card">
          <div className="bw-card-head bw-register-head">
            <div>
              <h2>{tab === "Calendar" ? "Session calendar" : "Booking register"}</h2>
              <p className="bw-muted">Chronological list of bookings and venue blocks</p>
            </div>
            <span className="admin-chart-badge">{filtered.length} shown</span>
          </div>
          <div className="bw-table">
            <table>
              <thead>
                <tr>
                  <th>Date / session</th>
                  <th>Room</th>
                  <th>Holder</th>
                  <th>Status</th>
                  <th>Online</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {[...filtered]
                  .sort((a, b) => sessionStartMs(a.date, a.session) - sessionStartMs(b.date, b.session))
                  .map(b => {
                    const roomInfo = getRoom(b.roomId);
                    return (
                      <tr key={b.id}>
                        <td>
                          <strong>{formatDateShort(b.date)}</strong>
                          <small>{sessionLabel(b.session)}</small>
                        </td>
                        <td>
                          <span className="bw-room-chip">
                            <span className="bw-room-chip-dot" style={{ background: roomInfo.color }} aria-hidden="true" />
                            {roomInfo.shortName}
                          </span>
                        </td>
                        <td>
                          <strong>{b.name || "—"}</strong>
                          <small>{b.title || b.email || "Blocked"}</small>
                        </td>
                        <td>
                          <StatusPill status={b.status} />
                        </td>
                        <td>
                          <strong>{money(b.onlineTotal)}</strong>
                          {b.backlineTotal > 0 && <small>+{money(b.backlineTotal)} venue</small>}
                        </td>
                        <td className="bw-table-action">
                          <button className="bw-view-btn" onClick={() => setSelected(b)}>
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            {!filtered.length && <p className="bw-muted bw-empty-state">No sessions match these filters.</p>}
          </div>
        </article>
      )}

      {tab === "Calendar" && (
        <form
          className="bw-card bw-block-form"
          onSubmit={e => {
            e.preventDefault();
            try {
              if (!reason.trim()) throw new Error("A reason is required for admin blocks.");
              const conflict = state.bookings.find(
                b =>
                  b.roomId === blockRoom &&
                  b.date === blockDate &&
                  b.session === blockSession &&
                  b.status !== "cancelled" &&
                  b.status !== "expired",
              );
              if (conflict) throw new Error("That session already has a booking or block.");
              const booking: Booking = {
                id: createBlockId(),
                roomId: blockRoom,
                date: blockDate,
                session: blockSession,
                startAt: new Date(sessionStartMs(blockDate, blockSession)).toISOString(),
                endAt: new Date(sessionEndMs(blockDate, blockSession)).toISOString(),
                name: "Venue block",
                email: "",
                phone: "",
                title: reason.trim(),
                organisation: "",
                backline: [],
                lighting: false,
                onlineTotal: 0,
                backlineTotal: 0,
                currency: "AUD",
                status: "blocked",
                paymentStatus: "unpaid",
                refund: 0,
                notes: reason.trim(),
                createdAt: new Date().toISOString(),
                source: "admin",
              };
              book(booking);
              setReason("");
              setError("");
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          <div className="bw-card-head">
            <div>
              <h2>Block a session</h2>
              <p className="bw-muted">Create an admin block for maintenance, private use, or an out-of-hours override record.</p>
            </div>
            <span className="bw-stat-icon" aria-hidden="true">
              <Ban size={16} />
            </span>
          </div>
          <div className="bw-toolbar">
            <label>
              Date
              <input required type="date" value={blockDate} onChange={e => setBlockDate(e.target.value)} />
            </label>
            <label>
              Room
              <select value={blockRoom} onChange={e => setBlockRoom(e.target.value as RoomId)}>
                {ROOMS.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Session
              <select value={blockSession} onChange={e => setBlockSession(e.target.value as SessionId)}>
                {SESSIONS.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reason
              <input required value={reason} onChange={e => setReason(e.target.value)} placeholder="Maintenance, private event..." />
            </label>
          </div>
          <button className="bw-primary" type="submit">
            Create block
          </button>
          {error && (
            <p role="alert" className="bw-error">
              {error}
            </p>
          )}
        </form>
      )}

      {tab === "Customers" && (
        <div className="bw-bookings">
          {uniqueCustomers.map(email => {
            const customer = filtered.filter(b => b.email === email);
            const displayName = customer[0].name || "Unknown";
            const customerNet = customer.reduce((s, b) => s + b.onlineTotal - b.refund, 0);
            const initials = displayName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map(p => p[0]?.toUpperCase())
              .join("");

            return (
              <article className="bw-card bw-customer-card" key={email}>
                <div className="bw-customer-head">
                  <span className="bw-customer-avatar" aria-hidden="true">
                    {initials || <Users size={16} />}
                  </span>
                  <div>
                    <h2>{displayName}</h2>
                    <p className="bw-muted">{email}</p>
                  </div>
                </div>
                <div className="bw-customer-meta">
                  <span>{customer[0].phone || "No phone on file"}</span>
                  <strong>
                    {customer.length} booking{customer.length === 1 ? "" : "s"} · {money(customerNet)} net
                  </strong>
                </div>
              </article>
            );
          })}
          {!uniqueCustomers.length && (
            <div className="bw-card">
              <p className="bw-muted">No customers in this period.</p>
            </div>
          )}
        </div>
      )}

      {tab === "Rules" && (
        <div className="bw-rules-grid">
          <article className="bw-card">
            <div className="bw-card-head">
              <h2>Sessions & window</h2>
              <span className="bw-stat-icon" aria-hidden="true">
                <Clock3 size={16} />
              </span>
            </div>
            <ul className="bw-rule-list">
              <li>
                <strong>Timezone & currency:</strong> Australia/Melbourne · AUD (full upfront via Stripe Connect in production).
              </li>
              <li>
                <strong>Daily sessions:</strong> 10:00–16:30 and 17:00–23:30 (6.5 hours). 16:30–17:00 changeover is not bookable.
              </li>
              <li>
                <strong>Booking window:</strong> Minimum 1 hour notice, maximum 28 days ahead.
              </li>
            </ul>
          </article>

          <article className="bw-card">
            <div className="bw-card-head">
              <h2>Room pricing & add-ons</h2>
              <span className="bw-stat-icon" aria-hidden="true">
                <DollarSign size={16} />
              </span>
            </div>
            <ul className="bw-rule-list">
              <li>
                <strong>Weekday day rate:</strong> Monday–Friday day session $70 for any room.
              </li>
              <li>
                <strong>Standard sessions:</strong> Purple $75 · Aqua $80 · Pink $80 · Blue $80 · Green $85.
              </li>
              <li>
                <strong>Online add-on:</strong> Stage Lighting (Green Room only) $15 online, max 1.
              </li>
            </ul>
          </article>

          <article className="bw-card">
            <div className="bw-card-head">
              <h2>Backline hire (venue)</h2>
              <span className="bw-stat-icon" aria-hidden="true">
                <BookOpen size={16} />
              </span>
            </div>
            <ul className="bw-rule-list">
              <li>
                <strong>Drums:</strong> Full Drum Kit $40 · Drums Only $25 · Cymbals $15.
              </li>
              <li>
                <strong>Amps & keys:</strong> Guitar Amp $25 · Bass Amp $25 · Electric Piano $25.
              </li>
              <li>
                <strong>Settlement:</strong> Payable separately at the venue on arrival.
              </li>
            </ul>
          </article>

          <article className="bw-card">
            <div className="bw-card-head">
              <h2>Lock-in & cancellation policy</h2>
              <span className="bw-stat-icon" aria-hidden="true">
                <ShieldCheck size={16} />
              </span>
            </div>
            <ul className="bw-rule-list">
              <li>
                <strong>Lock-in:</strong> Strict, 48 hours before session start. No self-service changes/cancellations after lock-in.
              </li>
              <li>
                <strong>Policy:</strong> {POLICY_SUMMARY}
              </li>
              <li className="bw-muted">Rules are shown for review in this frontend demo. Configuration editing will connect to the venue API.</li>
            </ul>
          </article>
        </div>
      )}

      {tab === "Activity" && (
        <article className="bw-card">
          <div className="bw-card-head">
            <div>
              <h2>Activity log</h2>
              <p className="bw-muted">Recent booking, block, and admin actions</p>
            </div>
            <span className="bw-stat-icon" aria-hidden="true">
              <Activity size={16} />
            </span>
          </div>
          <div className="bw-audit">
            {state.audit.map((entry, i) => (
              <p key={i} className="bw-audit-row">
                <span className="bw-audit-dot" aria-hidden="true" />
                <span>{entry}</span>
              </p>
            ))}
          </div>
        </article>
      )}

      {selected && (
        <Modal title={selected.id} close={() => setSelected(null)}>
          <div className="bw-card-head" style={{ marginBottom: 12 }}>
            <p className="bw-eyebrow">{getRoom(selected.roomId).name}</p>
            <StatusPill status={selected.status} />
          </div>
          <Summary value={selected} />
          <p>
            <strong>Holder:</strong> {selected.name || "—"} · {selected.email || "—"} · {selected.phone || "—"}
          </p>
          {selected.title && (
            <p>
              <strong>Title:</strong> {selected.title}
            </p>
          )}
          {selected.organisation && (
            <p>
              <strong>Organisation:</strong> {selected.organisation}
            </p>
          )}
          <p>
            <strong>Backline:</strong> {selected.backline.length ? backlineNames(selected.backline).join(", ") : "None"}{" "}
            {selected.backline.length ? `(${money(selected.backlineTotal)} payable separately)` : ""}
          </p>
          <p>
            <strong>Created:</strong> {new Date(selected.createdAt).toLocaleString("en-AU", { timeZone: TIMEZONE })}
          </p>
          {selected.cancelledAt && (
            <p>
              <strong>Cancelled:</strong> {new Date(selected.cancelledAt).toLocaleString("en-AU", { timeZone: TIMEZONE })}
            </p>
          )}
          <label>
            Admin notes / action reason
            <textarea value={selected.notes} onChange={e => setSelected({ ...selected, notes: e.target.value })} />
          </label>
          <div className="bw-actions">
            <button
              onClick={() => {
                updateBooking(selected);
                setSelected(null);
              }}
            >
              Save notes
            </button>
            {selected.status !== "cancelled" && (
              <button
                className="bw-danger"
                disabled={!selected.notes.trim()}
                onClick={() => {
                  try {
                    const refund = selected.status === "blocked" ? 0 : selected.onlineTotal;
                    updateBooking({
                      ...selected,
                      status: "cancelled",
                      paymentStatus: refund > 0 ? "refunded" : selected.paymentStatus,
                      refund,
                      cancelledAt: new Date().toISOString(),
                    });
                    setSelected(null);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                {selected.status === "blocked" ? "Release block" : "Cancel & simulate full refund"}
              </button>
            )}
          </div>
          <p className="bw-muted">Enter an action reason to cancel or release. Admin actions are recorded in the activity log.</p>
          {error && (
            <p role="alert" className="bw-error">
              {error}
            </p>
          )}
        </Modal>
      )}
    </Shell>
  );
}
