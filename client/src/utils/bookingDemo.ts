import { useSyncExternalStore } from "react";

export type RoomId = "purple" | "aqua" | "pink" | "blue" | "green";
export type SessionId = "day" | "night";
export type BookingStatus = "held" | "pending_payment" | "confirmed" | "cancelled" | "completed" | "expired" | "refunded" | "blocked";

export type Room = {
  id: RoomId;
  spaceId: string;
  name: string;
  shortName: string;
  rate: number;
  size: string;
  widthM: number;
  depthM: number;
  color: string;
  description: string;
  equipment: string[];
  hasStageLighting: boolean;
};

export type BacklineOption = { id: string; label: string; price: number; detail: string };

export type Booking = {
  id: string;
  roomId: RoomId;
  date: string;
  session: SessionId;
  startAt: string;
  endAt: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  organisation: string;
  backline: string[];
  lighting: boolean;
  onlineTotal: number;
  backlineTotal: number;
  currency: "AUD";
  status: BookingStatus;
  paymentStatus: "unpaid" | "requires_payment" | "paid" | "refunded" | "failed";
  refund: number;
  notes: string;
  createdAt: string;
  cancelledAt?: string;
  source: "web" | "admin";
};

export type Profile = { name: string; email: string; phone: string };
type State = { bookings: Booking[]; profile: Profile; audit: string[] };

export const TIMEZONE = "Australia/Melbourne";
export const CURRENCY = "AUD";
export const BOOKING_WINDOW_DAYS = 28;
export const MIN_NOTICE_HOURS = 1;
export const LOCK_IN_HOURS = 48;
export const HOLD_MINUTES = 10;
export const SESSION_MINUTES = 390;
export const ADMIN_FEE = 2;

export const SESSIONS = [
  { id: "day" as const, name: "Day session", label: "10:00 am – 4:30 pm", start: "10:00", end: "16:30" },
  { id: "night" as const, name: "Night session", label: "5:00 pm – 11:30 pm", start: "17:00", end: "23:30" },
];

export const ROOMS: Room[] = [
  { id: "purple", spaceId: "309188", name: "Purple Room", shortName: "Purple", rate: 75, size: "5.5m × 6m", widthM: 5.5, depthM: 6, color: "#8a739e", hasStageLighting: false, equipment: ["12-channel mixing desk", "PA speakers", "5 microphones", "5 mic stands & 5 mic leads", "2 music stands", "3 instrument cables"], description: "An intimate room for working through the details and finding your sound. Drum kit, guitar and bass amps, and electric keyboard available for hire." },
  { id: "aqua", spaceId: "309186", name: "Aqua Room", shortName: "Aqua", rate: 80, size: "7m × 5.5m", widthM: 7, depthM: 5.5, color: "#568f8b", hasStageLighting: false, equipment: ["Mixing desk", "PA speakers", "5 microphones", "5 mic stands & 5 mic leads", "2 music stands", "3 instrument cables"], description: "A generous, comfortable space to get the whole band in sync." },
  { id: "pink", spaceId: "309184", name: "Pink Room", shortName: "Pink", rate: 80, size: "7m × 6.5m", widthM: 7, depthM: 6.5, color: "#bf7e8f", hasStageLighting: false, equipment: ["Mixing desk", "PA speakers", "5 microphones", "5 mic stands & 5 mic leads", "2 music stands", "3 instrument cables"], description: "Settle in and give that new song the time it deserves." },
  { id: "blue", spaceId: "309185", name: "Blue Room", shortName: "Blue", rate: 80, size: "7m × 6.5m", widthM: 7, depthM: 6.5, color: "#587da6", hasStageLighting: false, equipment: ["Mixing desk", "PA speakers", "5 microphones", "5 mic stands & 5 mic leads", "2 music stands", "3 instrument cables"], description: "More room to move. More space for your next big idea." },
  { id: "green", spaceId: "309187", name: "Green Room", shortName: "Green", rate: 85, size: "8m × 5.5m incl. stage", widthM: 8, depthM: 5.5, color: "#6b8363", hasStageLighting: true, equipment: ["Mixing desk", "PA speakers", "5 microphones", "5 mic stands & 5 mic leads", "2 music stands", "3 instrument cables", "Stage area"], description: "Our biggest room, with an in-room stage. Optional stage lighting is available as an online add-on." },
];

export const STAGE_LIGHTING = { id: "stage-lighting" as const, name: "Stage Lighting - Green Room", price: 15, maxQuantity: 1, roomId: "green" as RoomId };

export const BACKLINE_OPTIONS: BacklineOption[] = [
  { id: "cfFullDrumKit", label: "Full Drum Kit", price: 40, detail: "Includes all hardware and cymbals" },
  { id: "cfAddDrumKitHire", label: "Drums Only", price: 25, detail: "Shells and hardware incl. hi-hat stand, kick pedal and drum throne" },
  { id: "cfGuitarAmp", label: "Guitar Amp", price: 25, detail: "One amplifier" },
  { id: "cfBassAmp", label: "Bass Amp", price: 25, detail: "One amplifier" },
  { id: "cfElectricPiano", label: "Electric Piano", price: 25, detail: "For your session" },
  { id: "cfAddCymbalHire", label: "Cymbals", price: 15, detail: "Cymbals only" },
];

export const PREBOOKING_MESSAGE = "Please tick the box if you need drum kit, cymbal or amp hire. Payment will be separate to rehearsal bookings.";
export const POLICY_SUMMARY = "Changes and cancellations are available until 48 hours before your session. Changes made 48 hours or more before the booking can be rebooked or refunded in full, less a $2 administration fee. No refund is available inside 24 hours of the booking. One courtesy move may be offered inside 24 hours, subject to availability.";
export const CONTACT_PHONE = "0489 289 109";
export const CONTACT_PHONE_TEL = "+61489289109";
export const CONTACT_EMAIL = "thebandboothcreative@gmail.com";
export const VENUE_ADDRESS = "36 Hutton Street, Dandenong VIC 3175";

// Backward-compatible exports used by older code paths.
export const rooms = ROOMS.map(r => ({ id: r.id, name: r.shortName, rate: r.rate, size: r.size, color: r.color }));
export const extras = BACKLINE_OPTIONS.filter(o => o.id !== "cfAddCymbalHire").map(o => ({ name: o.label, price: o.price }));
export const times = SESSIONS.map(s => s.label.replace(" – ", "–"));

export function melbourneDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
export const today = melbourneDate;

export function day(offset: number, from = today()): string {
  const value = new Date(from + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

function wallMs(dateStr: string, hhmm: string): number {
  return Date.parse(`${dateStr}T${hhmm}:00Z`);
}

function melbourneOffsetMinutes(dateStr: string, hhmm: string): number {
  const wall = wallMs(dateStr, hhmm);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(wall));
  const h = Number(parts.find(p => p.type === "hour")?.value || 0);
  const m = Number(parts.find(p => p.type === "minute")?.value || 0);
  const [wantH, wantM] = hhmm.split(":").map(Number);
  let offset = (h * 60 + m) - (wantH * 60 + wantM);
  if (offset > 720) offset -= 1440;
  if (offset < -720) offset += 1440;
  return offset;
}

export function sessionStartMs(dateStr: string, session: SessionId): number {
  const s = SESSIONS.find(x => x.id === session)!;
  return wallMs(dateStr, s.start) - melbourneOffsetMinutes(dateStr, s.start) * 60_000;
}
export function sessionEndMs(dateStr: string, session: SessionId): number {
  const s = SESSIONS.find(x => x.id === session)!;
  return wallMs(dateStr, s.end) - melbourneOffsetMinutes(dateStr, s.end) * 60_000;
}

export function start(dateStr: string, slot: number): number {
  return sessionStartMs(dateStr, slot === 0 ? "day" : "night");
}

export function formatDateLong(dateStr: string): string {
  return new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
export function formatDateShort(dateStr: string): string {
  return new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export function formatDateCompact(dateStr: string): string {
  return new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
}
export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: amount % 1 === 0 ? 0 : 2 }).format(amount);
}
export const money = formatMoney;

export function isWeekday(dateStr: string): boolean {
  const dow = new Date(dateStr + "T12:00:00Z").getUTCDay();
  return dow >= 1 && dow <= 5;
}

export function isValidContactNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[+0-9 ()\-.]{7,24}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function sessionPrice(roomId: RoomId, dateStr: string, session: SessionId): number {
  if (session === "day" && isWeekday(dateStr)) return 70;
  return ROOMS.find(r => r.id === roomId)!.rate;
}
export function price(room: string, dateStr: string, slot: number): number {
  return sessionPrice(room as RoomId, dateStr, slot === 0 ? "day" : "night");
}

export function lightingPrice(roomId: RoomId, lighting: boolean): number {
  return lighting && roomId === "green" ? STAGE_LIGHTING.price : 0;
}
export function backlineTotal(ids: string[]): number {
  return BACKLINE_OPTIONS.filter(o => ids.includes(o.id)).reduce((s, o) => s + o.price, 0);
}
export function quoteTotal(roomId: RoomId, dateStr: string, session: SessionId, lighting: boolean): number {
  return sessionPrice(roomId, dateStr, session) + lightingPrice(roomId, lighting);
}

export function getRoom(roomId: RoomId): Room { return ROOMS.find(r => r.id === roomId)!; }
export function getSession(session: SessionId) { return SESSIONS.find(s => s.id === session)!; }
export function sessionLabel(session: SessionId): string { return getSession(session).label; }
export function sessionName(session: SessionId): string { return getSession(session).name; }

export function lockInTime(dateStr: string, session: SessionId): Date {
  return new Date(sessionStartMs(dateStr, session) - LOCK_IN_HOURS * 3600_000);
}
export function isLocked(dateStr: string, session: SessionId, now = Date.now()): boolean {
  return sessionStartMs(dateStr, session) - now <= LOCK_IN_HOURS * 3600_000;
}
export const locked = (b: Booking) => isLocked(b.date, b.session);

export function isPastCutoff(dateStr: string, session: SessionId, now = Date.now()): boolean {
  return sessionStartMs(dateStr, session) < now + MIN_NOTICE_HOURS * 3600_000;
}
export function isBeyondWindow(dateStr: string, now = Date.now()): boolean {
  return dateStr > day(BOOKING_WINDOW_DAYS, melbourneDate(new Date(now)));
}
export function isBeforeToday(dateStr: string, now = Date.now()): boolean {
  return dateStr < melbourneDate(new Date(now));
}

export function formatMelbourneDateTime(ms: number): string {
  return new Intl.DateTimeFormat("en-AU", { timeZone: TIMEZONE, dateStyle: "full", timeStyle: "short" }).format(new Date(ms));
}
export function formatMelbourneTime(ms: number): string {
  return new Intl.DateTimeFormat("en-AU", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(ms));
}

const STORAGE_KEY = "band-booth-booking-demo-v2";
const LEGACY_KEY = "band-booth-booking-demo-v1";
const listeners = new Set<() => void>();

function uid(prefix = "TBB") {
  return `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
}
function stamp() {
  return new Date().toLocaleString("en-AU", { timeZone: TIMEZONE, dateStyle: "medium", timeStyle: "short" });
}

function makeSeedBooking(i: number): Booking {
  const date = day(Math.floor(i / 3) - 5);
  const room = ROOMS[i % 5];
  const session: SessionId = i % 2 === 0 ? "day" : "night";
  const status: BookingStatus = i % 11 === 0 ? "cancelled" : "confirmed";
  const lighting = i % 9 === 0 && room.id === "green";
  const onlineTotal = sessionPrice(room.id, date, session) + lightingPrice(room.id, lighting);
  const backline = i % 4 === 0 ? ["cfGuitarAmp"] : [];
  return {
    id: "DEMO-" + (1001 + i),
    roomId: room.id,
    date,
    session,
    startAt: new Date(sessionStartMs(date, session)).toISOString(),
    endAt: new Date(sessionEndMs(date, session)).toISOString(),
    name: i % 7 === 0 ? "Alex Morgan" : ["Jamie Lee", "Sam Taylor", "Riley Chen"][i % 3],
    email: i % 7 === 0 ? "alex@example.com" : `band${i}@example.com`,
    phone: "+61 400 000 000",
    title: ["Midnight Radio", "The Sunday Set", "Studio rehearsal"][i % 3],
    organisation: "",
    backline,
    lighting,
    onlineTotal,
    backlineTotal: backlineTotal(backline),
    currency: "AUD",
    status,
    paymentStatus: status === "cancelled" ? "refunded" : "paid",
    refund: status === "cancelled" ? Math.max(0, onlineTotal - ADMIN_FEE) : 0,
    notes: "",
    createdAt: new Date(Date.now() - (20 - i) * 86400000).toISOString(),
    cancelledAt: status === "cancelled" ? new Date(Date.now() - (10 - (i % 5)) * 86400000).toISOString() : undefined,
    source: "web",
  };
}

function seed(): State {
  return {
    profile: { name: "Alex Morgan", email: "alex@example.com", phone: "+61 412 345 678" },
    bookings: Array.from({ length: 42 }, (_, i) => makeSeedBooking(i)),
    audit: [stamp() + " · Demo workspace created"],
  };
}

function migrateLegacy(raw: unknown): State | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as { bookings?: any[]; profile?: Profile; audit?: string[] };
  if (!Array.isArray(v.bookings) || !v.profile) return null;
  try {
    const bookings: Booking[] = v.bookings.map((b: any) => {
      const roomId = (b.room || "aqua") as RoomId;
      const session: SessionId = b.slot === 1 ? "night" : "day";
      const date = b.date || today();
      const backlineIds = Array.isArray(b.extras)
        ? b.extras.map((name: string) => BACKLINE_OPTIONS.find(o => o.label === name || o.label.startsWith(name))?.id).filter(Boolean) as string[]
        : [];
      return {
        id: b.id || uid("DEMO"),
        roomId,
        date,
        session,
        startAt: new Date(sessionStartMs(date, session)).toISOString(),
        endAt: new Date(sessionEndMs(date, session)).toISOString(),
        name: b.name || "Guest",
        email: b.email || "",
        phone: b.phone || "",
        title: b.title || "",
        organisation: b.organisation || "",
        backline: backlineIds,
        lighting: !!b.lighting,
        onlineTotal: typeof b.total === "number" ? b.total : sessionPrice(roomId, date, session),
        backlineTotal: backlineTotal(backlineIds),
        currency: "AUD",
        status: b.status === "cancelled" ? "cancelled" : b.status === "blocked" ? "blocked" : "confirmed",
        paymentStatus: b.status === "cancelled" ? "refunded" : "paid",
        refund: Number(b.refund) || 0,
        notes: b.notes || "",
        createdAt: new Date().toISOString(),
        source: b.status === "blocked" ? "admin" : "web",
      };
    });
    return { bookings, profile: v.profile, audit: Array.isArray(v.audit) ? v.audit : [stamp() + " · Migrated demo data"] };
  } catch {
    return null;
  }
}

function read(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const value = JSON.parse(raw);
      if (Array.isArray(value.bookings) && value.profile && Array.isArray(value.audit)) return value as State;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = migrateLegacy(JSON.parse(legacy));
      if (migrated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch { /* Use seed. */ }
  return seed();
}

let state = read();
function emit() { listeners.forEach(fn => fn()); }

export function save(next: State, action: string) {
  const updated = { ...next, audit: [stamp() + " · " + action, ...next.audit].slice(0, 120) };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  state = updated;
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", event => {
    if (event.key === STORAGE_KEY || event.key === LEGACY_KEY) { state = read(); emit(); }
  });
}

export function useDemo() {
  return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => state, () => state);
}

function conflict(roomId: RoomId, dateStr: string, session: SessionId, excludeId?: string) {
  return state.bookings.find(b => b.id !== excludeId && b.roomId === roomId && b.date === dateStr && b.session === session && b.status !== "cancelled" && b.status !== "expired");
}

export function availabilityReason(roomId: RoomId, dateStr: string, session: SessionId, excludeId?: string, now = Date.now()): string | null {
  if (isBeforeToday(dateStr, now)) return "Past date";
  if (isBeyondWindow(dateStr, now)) return "Outside the 28-day booking window";
  if (isPastCutoff(dateStr, session, now)) return "Too soon — 1 hour notice required";
  const found = conflict(roomId, dateStr, session, excludeId);
  if (found) return found.status === "blocked" ? "Blocked by venue" : "Unavailable";
  return null;
}

export function available(roomId: string, dateStr: string, slot: number, excludeId?: string): boolean {
  return availabilityReason(roomId as RoomId, dateStr, slot === 0 ? "day" : "night", excludeId) === null;
}
export function isSessionAvailable(roomId: RoomId, dateStr: string, session: SessionId, excludeId?: string): boolean {
  return availabilityReason(roomId, dateStr, session, excludeId) === null;
}

export function createBookingId() { return uid("TBB"); }
export function createBlockId() { return "BLOCK-" + crypto.randomUUID().slice(0, 8).toUpperCase(); }

export function upsertBooking(value: Booking, action: string) {
  const exists = state.bookings.some(b => b.id === value.id);
  save({ ...state, bookings: exists ? state.bookings.map(b => b.id === value.id ? value : b) : [...state.bookings, value] }, action);
}

export function book(value: Booking, replacingId?: string) {
  if (value.status === "blocked") {
    const found = conflict(value.roomId, value.date, value.session, replacingId);
    if (found) throw new Error(found.status === "blocked" ? "That session is already blocked." : "That session already has a booking or block.");
  } else {
    const reason = availabilityReason(value.roomId, value.date, value.session, replacingId);
    if (reason) throw new Error(reason === "Unavailable" || reason === "Blocked by venue" ? "This session is unavailable. Please choose another time." : reason + ".");
    if (value.lighting && value.roomId !== "green") throw new Error("Stage lighting is only available in the Green Room.");
    if (value.backline.includes("cfFullDrumKit") && value.backline.includes("cfAddDrumKitHire")) throw new Error("Full Drum Kit and Drums Only cannot both be selected.");
    const recomputed = quoteTotal(value.roomId, value.date, value.session, value.lighting);
    if (recomputed !== value.onlineTotal) throw new Error("The price changed. Please review your booking.");
  }
  const onlineTotal = value.status === "blocked" ? 0 : quoteTotal(value.roomId, value.date, value.session, value.lighting);
  const next = { ...state, bookings: [...state.bookings.filter(b => b.id !== replacingId), { ...value, onlineTotal, backlineTotal: backlineTotal(value.backline) }] };
  save(next, replacingId ? `Moved ${replacingId} to ${value.id} (${value.roomId} ${value.date} ${value.session})` : `Created booking ${value.id} (${value.roomId} ${value.date} ${value.session})`);
}

export function updateBooking(value: Booking) {
  save({ ...state, bookings: state.bookings.map(b => b.id === value.id ? value : b) }, `Updated ${value.id} · ${value.status}`);
}

export function cancelBooking(booking: Booking, reason = "Cancelled by holder") {
  if (isLocked(booking.date, booking.session)) throw new Error("This booking is locked within 48 hours of the session. Please contact the venue.");
  const refund = Math.max(0, booking.onlineTotal - ADMIN_FEE);
  updateBooking({ ...booking, status: "cancelled", paymentStatus: "refunded", refund, cancelledAt: new Date().toISOString(), notes: booking.notes ? booking.notes + "\n" + reason : reason });
}

export function adminCancelBooking(booking: Booking, reason: string, refundAmount: number) {
  if (!reason.trim()) throw new Error("An action reason is required.");
  updateBooking({ ...booking, status: "cancelled", paymentStatus: refundAmount > 0 ? "refunded" : booking.paymentStatus, refund: refundAmount, cancelledAt: new Date().toISOString(), notes: booking.notes ? booking.notes + "\n" + reason : reason });
}

export function setProfile(profile: Profile) {
  save({ ...state, profile }, "Updated demo holder profile");
}

export function bookingBacklineTotal(b: Booking): number { return backlineTotal(b.backline); }
export function backlineNames(ids: string[]): string[] { return BACKLINE_OPTIONS.filter(o => ids.includes(o.id)).map(o => o.label); }

export function canSelfService(booking: Booking, now = Date.now()) {
  return booking.status === "confirmed" && !isLocked(booking.date, booking.session, now);
}

export function statusLabel(status: BookingStatus) {
  switch (status) {
    case "confirmed": return "Confirmed";
    case "cancelled": return "Cancelled";
    case "blocked": return "Blocked";
    case "pending_payment": return "Pending payment";
    case "held": return "Held";
    case "completed": return "Completed";
    case "expired": return "Expired";
    case "refunded": return "Refunded";
  }
}
