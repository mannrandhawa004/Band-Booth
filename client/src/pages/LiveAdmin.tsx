import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock3,
  DollarSign,
  DoorOpen,
  Download,
  LayoutGrid,
  Mail,
  Music2,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react";
import { api, message, type PaginationMeta } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { instrumentsApi } from "../api/instruments";
import { bookingsApi } from "../api/bookings";
import { settingsApi } from "../api/settings";
import { closuresApi } from "../api/closures";
import { contactsApi } from "../api/contacts";
import "./BookingWorkspace.css";
import "./LiveAdmin.css";
import { useAppDialog } from "../components/AppDialog";

type Item = { id: number; name: string; [key: string]: unknown };
type Booking = {
  id: number;
  booking_code: string;
  user_email: string;
  room_id?: number;
  room_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: string;
  room_price?: number;
  instruments_price?: number;
  total_price: number;
  notes?: string;
  created_at?: string;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  booking_source?: string;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  payment_status?: string;
  paid_amount?: number;
  refunded_amount?: number;
  net_collected?: number;
  payment_method?: string | null;
  payment_notes?: string | null;
  status_history?: Array<{
    id?: number;
    from_status?: string | null;
    to_status: string;
    changed_by_email?: string | null;
    changed_by_role?: string | null;
    reason?: string | null;
    created_at?: string;
  }>;
  instruments?: { name: string; quantity: number; unit_price?: number }[];
};
type Closure = {
  id: number;
  room_id: number | null;
  room_name?: string | null;
  start_date: string;
  end_date: string;
  start_time?: string | null;
  end_time?: string | null;
  reason: string;
  created_at?: string;
};
type ContactInquiry = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  created_at: string;
};
type Conflict = {
  booking: Booking;
  occupants: Booking[];
  message: string;
};
type Setting = {
  setting_key: string;
  value: unknown;
  value_type: string;
  is_public: boolean;
  description: string;
};
type Settings = {
  is_user_panel_visible: boolean;
  is_fixed_hours: boolean;
  fixed_booking_hours: number;
  studio_timezone: string;
  opening_hour: number;
  closing_hour: number;
};
type Tab = "bookings" | "rooms" | "instruments" | "closures" | "inquiries" | "settings";

const TABS: Array<{ id: Tab; label: string; icon: typeof CalendarDays }> = [
  { id: "bookings", label: "Bookings", icon: CalendarDays },
  { id: "rooms", label: "Rooms", icon: DoorOpen },
  { id: "instruments", label: "Instruments", icon: Music2 },
  { id: "closures", label: "Closures", icon: Ban },
  { id: "inquiries", label: "Inquiries", icon: Mail },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

function money(amount: unknown) {
  const num = Number(amount || 0);
  return `$${num.toFixed(2)}`;
}

function hhmm(time: string) {
  return String(time || "").slice(0, 5);
}

function sameRoom(a: Booking, b: Booking) {
  if (a.room_id && b.room_id) return a.room_id === b.room_id;
  return a.room_name === b.room_name;
}

function isOccupying(b: Booking) {
  return b.status === "confirmed" || b.status === "completed";
}

function overlaps(a: Booking, b: Booking) {
  return (
    sameRoom(a, b) &&
    String(a.booking_date).slice(0, 10) === String(b.booking_date).slice(0, 10) &&
    hhmm(a.start_time) < hhmm(b.end_time) &&
    hhmm(a.end_time) > hhmm(b.start_time)
  );
}

export default function LiveAdmin() {
  const [tab, setTab] = useState<Tab>("bookings");
  return (
    <section className="live-admin page-width">
      <header className="live-header">
        <div>
          <p className="live-eyebrow">THE BAND BOOTH / ADMIN</p>
          <h1>Studio management</h1>
          <p>Review bookings, manage rehearsal rooms, track equipment stock, and configure studio rules.</p>
        </div>
        <nav className="live-tabs" aria-label="Management sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>
      {tab === "bookings" ? (
        <Bookings />
      ) : tab === "closures" ? (
        <ClosuresPanel />
      ) : tab === "inquiries" ? (
        <ContactsPanel />
      ) : tab === "settings" ? (
        <SettingsPanel />
      ) : (
        <Catalog key={tab} kind={tab} />
      )}
    </section>
  );
}

function InlineFeedback({ error }: { error: string }) {
  if (!error) return null;
  return (
    <p className="live-feedback error is-full" role="alert">
      <AlertCircle size={16} aria-hidden="true" />
      <span>{error}</span>
    </p>
  );
}

function Feedback({ error, notice }: { error: string; notice?: string }) {
  if (!error && !notice) return null;
  return (
    <>
      <div className="live-feedback-stack">
        {error && (
          <p className="live-feedback error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {notice && (
          <p className="live-feedback" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}
      </div>
      <div className="live-toast-region" aria-live="polite">
        {error && (
          <div className="live-toast is-error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {!error && notice && (
          <div className="live-toast is-success" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
      </div>
    </>
  );
}

function PaginationBar({
  pagination,
  busy,
  onPage,
}: {
  pagination: PaginationMeta | null;
  busy?: boolean;
  onPage: (page: number) => void;
}) {
  if (!pagination || pagination.total === 0) return null;
  return (
    <div className="live-pagination" role="navigation" aria-label="Pagination">
      <span className="live-muted">
        Page <strong>{pagination.page}</strong> of <strong>{pagination.total_pages}</strong> · {pagination.total} total
      </span>
      <div className="live-pagination-actions">
        <button
          type="button"
          className="live-secondary live-table-btn"
          disabled={busy || !pagination.has_prev}
          onClick={() => onPage(pagination.page - 1)}
        >
          ‹ Previous
        </button>
        <button
          type="button"
          className="live-secondary live-table-btn"
          disabled={busy || !pagination.has_next}
          onClick={() => onPage(pagination.page + 1)}
        >
          Next ›
        </button>
      </div>
    </div>
  );
}

function Bookings() {
  const [items, setItems] = useState<Booking[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [overviewTotals, setOverviewTotals] = useState<{
    total?: number;
    confirmed?: number;
    pending?: number;
    revenue?: number;
  } | null>(null);
  const [rooms, setRooms] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [filter, setFilter] = useState({
    date: "",
    status: "",
    payment_status: "",
    booking_source: "",
    query: "",
  });
  const [showCreate, setShowCreate] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    room_id: "",
    booking_date: "",
    start_time: "10:00",
    end_time: "12:00",
    user_id: "",
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    status: "confirmed",
    payment_status: "unpaid",
    paid_amount: "0",
    payment_method: "",
    notes: "",
  });
  const [payDraft, setPayDraft] = useState({
    paid_amount: "0",
    refunded_amount: "0",
    payment_status: "",
    payment_method: "",
    payment_notes: "",
  });
  const { ask, view } = useAppDialog();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  function buildFilterParams(nextFilter = filter, targetPage = page) {
    const params: Record<string, string | number> = { page: targetPage, limit: 25 };
    if (nextFilter.date) params.date = nextFilter.date;
    if (nextFilter.status) params.status = nextFilter.status;
    if (nextFilter.payment_status) params.payment_status = nextFilter.payment_status;
    if (nextFilter.booking_source) params.booking_source = nextFilter.booking_source;
    if (nextFilter.query.trim()) params.search = nextFilter.query.trim();
    return params;
  }

  async function loadOverviewTotals() {
    const ovRes = await api.get("/admin/dashboard/overview").catch(() => null);
    const ov = ovRes?.data?.data;
    if (ov?.bookings) {
      setOverviewTotals({
        total: ov.bookings.total,
        confirmed: ov.bookings.confirmed,
        pending: ov.bookings.pending,
        revenue: ov.revenue?.booked_value_total ?? ov.revenue?.total,
      });
    }
  }

  async function load(nextFilter = filter, targetPage = page) {
    const params = buildFilterParams(nextFilter, targetPage);
    const [res] = await Promise.all([
      bookingsApi.adminListPage<Booking>(params),
      loadOverviewTotals(),
    ]);
    setItems(res.items);
    setPagination(res.pagination);
  }

  useEffect(() => {
    roomsApi.adminList<Item>().then(setRooms).catch(() => undefined);
    void loadOverviewTotals();
  }, []);

  useEffect(() => {
    let active = true;
    const params = buildFilterParams(filter, page);
    bookingsApi
      .adminListPage<Booking>(params)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setPagination(res.pagination);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [filter.date, filter.status, filter.payment_status, filter.booking_source, filter.query, page]);

  async function detail(id: number) {
    setError("");
    try {
      const r = await bookingsApi.adminDetail(id);
      const b = r.data.data as Booking;
      setSelected(b);
      setPayDraft({
        paid_amount: String(b.paid_amount ?? 0),
        refunded_amount: String(b.refunded_amount ?? 0),
        payment_status: b.payment_status || "",
        payment_method: b.payment_method || "",
        payment_notes: b.payment_notes || "",
      });
    } catch (e) {
      setError(message(e));
    }
  }

  async function handleExportCsv() {
    setBusy(true);
    setError("");
    try {
      const params = buildFilterParams(filter, 1);
      delete params.page;
      delete params.limit;
      const res = await bookingsApi.exportCsv(params);
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "bookings-export.csv";
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Bookings CSV exported.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = {
        room_id: Number(createDraft.room_id),
        booking_date: createDraft.booking_date,
        start_time: createDraft.start_time,
        end_time: createDraft.end_time,
        status: createDraft.status,
        payment_status: createDraft.payment_status,
        paid_amount: Number(createDraft.paid_amount || 0),
      };
      if (createDraft.user_id.trim()) payload.user_id = Number(createDraft.user_id);
      if (createDraft.customer_name.trim()) payload.customer_name = createDraft.customer_name.trim();
      if (createDraft.customer_email.trim()) payload.customer_email = createDraft.customer_email.trim();
      if (createDraft.customer_phone.trim()) payload.customer_phone = createDraft.customer_phone.trim();
      if (createDraft.payment_method.trim()) payload.payment_method = createDraft.payment_method.trim();
      if (createDraft.notes.trim()) payload.notes = createDraft.notes.trim();

      await bookingsApi.adminCreate(payload);
      setShowCreate(false);
      setNotice("Booking created successfully.");
      await load(filter, 1);
      setPage(1);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function savePayment(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = {
        paid_amount: Number(payDraft.paid_amount || 0),
        refunded_amount: Number(payDraft.refunded_amount || 0),
      };
      if (payDraft.payment_status) payload.payment_status = payDraft.payment_status;
      if (payDraft.payment_method.trim()) payload.payment_method = payDraft.payment_method.trim();
      if (payDraft.payment_notes.trim()) payload.payment_notes = payDraft.payment_notes.trim();
      await bookingsApi.setPayment(selected.id, payload);
      setNotice("Payment updated.");
      await detail(selected.id);
      await load(filter, page);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function change(id: number, status: string) {
    const current =
      (items || []).find((b) => b.id === id) ||
      (selected?.id === id ? selected : null);
    if (current?.status === "cancelled") {
      setError("Cancelled bookings cannot be changed.");
      return;
    }
    let reason = "";
    if (status === "cancelled") {
      const result = await ask({
        title: current?.status === "pending" ? "Decline this pending request?" : "Cancel this booking?",
        fields: [{ label: "Reason (optional)", value: "" }],
      });
      if (result === null) return;
      reason = result[0];
    }
    setBusy(true);
    setBusyId(id);
    setError("");
    setNotice("");
    setConflict(null);
    try {
      if (status === "confirmed" && current) {
        const date = String(current.booking_date).slice(0, 10);
        const verification = await bookingsApi.adminListPage<Booking>({
          date,
          page: 1,
          limit: 100,
        });
        if (verification.pagination.total > verification.items.length) {
          const msg = `Could not verify all bookings for ${date} (${verification.pagination.total} total, only ${verification.items.length} loaded). Confirmation blocked to prevent a double booking.`;
          setError(msg);
          return;
        }
        const occupants = verification.items.filter(
          (b) => b.id !== id && isOccupying(b) && overlaps(b, current),
        );
        if (occupants.length > 0) {
          const msg = `This time slot is already booked for ${current.room_name}. Booking ${current.booking_code} cannot be confirmed.`;
          setError(msg);
          setConflict({ booking: current, occupants, message: msg });
          return;
        }
      }
      await bookingsApi.setStatus(id, {
        status,
        ...(status === "cancelled" ? { cancellation_reason: reason } : {}),
      });
      setNotice(
        status === "confirmed"
          ? `Booking ${current?.booking_code || ""} accepted and confirmed.`.trim()
          : status === "cancelled"
            ? `Booking ${current?.booking_code || ""} cancelled.`.trim()
            : "Booking status updated.",
      );
      await load(filter, page);
      if (selected?.id === id) await detail(id);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      setBusyId(null);
    }
  }

  const visible = items;

  const stats = useMemo(() => {
    const list = visible || [];
    const confirmed = list.filter((b) => b.status === "confirmed").length;
    const pending = list.filter((b) => b.status === "pending").length;
    const revenue = list
      .filter((b) => b.status !== "cancelled")
      .reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    return { total: list.length, confirmed, pending, revenue };
  }, [visible]);

  const hasFilters = Boolean(
    filter.date || filter.status || filter.payment_status || filter.booking_source || filter.query,
  );

  return (
    <>
      {view}
      <Feedback error={error} notice={notice} />

      {conflict && (
        <section className="live-card live-conflict-card" role="alert" aria-live="assertive">
          <div className="live-conflict-head">
            <div>
              <span className="live-conflict-eyebrow">Slot already booked</span>
              <h3>{conflict.message}</h3>
              <p className="live-muted">
                Request <strong>{conflict.booking.booking_code}</strong> · {conflict.booking.room_name} ·{" "}
                {String(conflict.booking.booking_date).slice(0, 10)} ·{" "}
                {hhmm(conflict.booking.start_time)} – {hhmm(conflict.booking.end_time)} · quote{" "}
                <strong>{money(conflict.booking.total_price)}</strong> (
                {money(conflict.booking.room_price)} room + {money(conflict.booking.instruments_price)} instruments)
              </p>
            </div>
            <button
              type="button"
              className="live-icon-close"
              aria-label="Dismiss conflict details"
              onClick={() => { setConflict(null); setError(""); }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="live-conflict-bill">
            <h4>
              Occupying booking{conflict.occupants.length > 1 ? "s" : ""} for this room &amp; time
            </h4>
            <ul className="live-conflict-list">
              {conflict.occupants.map((o) => (
                <li key={o.id}>
                  <div className="live-conflict-row">
                    <span className="live-code-pill">{o.booking_code}</span>
                    <strong>{o.user_email}</strong>
                    <span className={"live-status " + o.status}>{o.status}</span>
                    <span className="live-conflict-time">
                      {String(o.booking_date).slice(0, 10)} · {hhmm(o.start_time)} – {hhmm(o.end_time)}
                    </span>
                  </div>
                  <div className="live-conflict-lines">
                    <span>Room ({o.room_name}): <strong>{money(o.room_price)}</strong></span>
                    <span>Instruments: <strong>{money(o.instruments_price)}</strong></span>
                    <span>Total bill: <strong>{money(o.total_price)}</strong></span>
                  </div>
                  {o.instruments?.length ? (
                    <p className="live-conflict-items">
                      Add-ons: {o.instruments.map((i) => `${i.name} × ${i.quantity}`).join(", ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="live-muted">
              Reject this request or choose another slot. The server must also enforce this check atomically.
            </p>
          </div>
        </section>
      )}

      <div className="live-stats">
        <article className="live-stat-card is-cyan">
          <div className="live-stat-head">
            <span>Total bookings</span>
            <CalendarDays size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : (overviewTotals?.total ?? pagination?.total ?? stats.total)}</strong>
          {items !== null && (
            <small className="live-stat-sub">{stats.total} on this page</small>
          )}
        </article>
        <article className="live-stat-card is-green">
          <div className="live-stat-head">
            <span>Confirmed</span>
            <CheckCircle2 size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : (overviewTotals?.confirmed ?? stats.confirmed)}</strong>
          {items !== null && (
            <small className="live-stat-sub">{stats.confirmed} on this page</small>
          )}
        </article>
        <article
          className={`live-stat-card is-amber live-stat-clickable${filter.status === "pending" ? " is-active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setPage(1);
            setFilter((prev) => ({ ...prev, status: prev.status === "pending" ? "" : "pending" }));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setPage(1);
              setFilter((prev) => ({ ...prev, status: prev.status === "pending" ? "" : "pending" }));
            }
          }}
          title="Click to filter pending bookings"
        >
          <div className="live-stat-head">
            <span>Pending</span>
            <Clock3 size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : (overviewTotals?.pending ?? stats.pending)}</strong>
          {items !== null && (
            <small className="live-stat-sub">{stats.pending} on this page</small>
          )}
        </article>
        <article className="live-stat-card is-ink">
          <div className="live-stat-head">
            <span>Active value</span>
            <DollarSign size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : money(overviewTotals?.revenue ?? stats.revenue)}</strong>
          {items !== null && (
            <small className="live-stat-sub">{money(stats.revenue)} on this page</small>
          )}
        </article>
      </div>

      <div className="live-card live-filter-bar">
        <div className="live-filters">
          <label>
            Date
            <input
              type="date"
              value={filter.date}
              onChange={(e) => { setPage(1); setFilter({ ...filter, date: e.target.value }); }}
            />
          </label>
          <label>
            Status
            <select
              value={filter.status}
              onChange={(e) => { setPage(1); setFilter({ ...filter, status: e.target.value }); }}
            >
              <option value="">All statuses</option>
              {["pending", "confirmed", "completed", "cancelled"].map((v) => (
                <option key={v} value={v}>
                  {v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Payment
            <select
              value={filter.payment_status}
              onChange={(e) => { setPage(1); setFilter({ ...filter, payment_status: e.target.value }); }}
            >
              <option value="">All payments</option>
              {["unpaid", "partial", "paid", "refunded", "partially_refunded"].map((v) => (
                <option key={v} value={v}>
                  {v.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            Source
            <select
              value={filter.booking_source}
              onChange={(e) => { setPage(1); setFilter({ ...filter, booking_source: e.target.value }); }}
            >
              <option value="">All sources</option>
              {["web", "walk_in", "admin"].map((v) => (
                <option key={v} value={v}>
                  {v.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="live-search-label">
            Search
            <span className="live-search-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                placeholder="Code, email, name, or room"
                value={filter.query}
                onChange={(e) => { setPage(1); setFilter({ ...filter, query: e.target.value }); }}
              />
              {filter.query && (
                <button
                  type="button"
                  className="live-search-clear"
                  aria-label="Clear search"
                  onClick={() => { setPage(1); setFilter({ ...filter, query: "" }); }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </span>
          </label>
        </div>
        <div className="live-filters-foot">
          <span className="live-muted">
            {pagination ? `${pagination.total} total booking${pagination.total === 1 ? "" : "s"}` : "Loading…"}
          </span>
          <div className="live-filter-actions">
            {hasFilters && (
              <button
                type="button"
                className="live-secondary"
                onClick={() => {
                  setPage(1);
                  setFilter({ date: "", status: "", payment_status: "", booking_source: "", query: "" });
                }}
              >
                Reset
              </button>
            )}
            <button
              type="button"
              className="live-secondary"
              disabled={busy}
              onClick={() => void handleExportCsv()}
              title="Export matching bookings as CSV"
            >
              <Download size={14} aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              className="live-primary"
              disabled={busy}
              onClick={() => {
                setCreateDraft((d) => ({
                  ...d,
                  room_id: d.room_id || String(rooms[0]?.id || ""),
                  booking_date: d.booking_date || new Date().toISOString().slice(0, 10),
                }));
                setShowCreate(true);
              }}
            >
              <Plus size={14} aria-hidden="true" />
              New booking
            </button>
            <button
              type="button"
              className="live-secondary"
              disabled={busy}
              onClick={() => void load(filter, page)}
              title="Refresh bookings"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div>
        <div>
          <div className="live-section-head">
            <div>
              <h2>Bookings</h2>
              <p>Review reservations, inspect instrument add-ons, or update booking status.</p>
            </div>
            <div className="live-chart-switch" role="group" aria-label="Bookings layout">
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
              >
                <Table2 size={14} aria-hidden="true" />
                Table
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid size={14} aria-hidden="true" />
                Grid
              </button>
            </div>
          </div>

          {items === null && !error && (
            <div className="live-card">
              <p role="status" className="live-muted">
                Loading bookings…
              </p>
            </div>
          )}
          {visible && visible.length === 0 && (
            <p className="live-empty">No bookings match your filters.</p>
          )}

          {visible && visible.length > 0 && viewMode === "table" && (
            <div className="live-card live-table-card">
              <div className="live-table-wrap">
                <table className="live-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Room</th>
                      <th>Customer</th>
                      <th>Date &amp; time</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th className="live-table-action">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((b) => (
                      <tr
                        key={b.id}
                        className={[
                          b.status === "pending" ? "is-pending" : "",
                          selected?.id === b.id ? "is-selected" : "",
                        ]
                          .filter(Boolean)
                          .join(" ") || undefined}
                      >
                        <td>
                          <span className="live-code-pill">{b.booking_code}</span>
                          {b.booking_source && b.booking_source !== "web" && (
                            <small className="live-source-tag">
                              {b.booking_source === "walk_in" ? "Walk-in" : "Admin"}
                            </small>
                          )}
                        </td>
                        <td>
                          <strong>{b.room_name}</strong>
                        </td>
                        <td className="live-table-email">
                          <span>{b.customer_name || b.user_email || b.customer_email || "Walk-in"}</span>
                          {b.customer_name && (b.user_email || b.customer_email) && (
                            <small className="live-table-sub">{b.user_email || b.customer_email}</small>
                          )}
                        </td>
                        <td>
                          <strong>{String(b.booking_date).slice(0, 10)}</strong>
                          <small className="live-table-sub">
                            {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
                          </small>
                        </td>
                        <td>
                          <strong>{money(b.total_price)}</strong>
                          {b.payment_status && (
                            <small className={`live-pay-tag is-${b.payment_status}`}>
                              {b.payment_status.replace("_", " ")}
                            </small>
                          )}
                        </td>
                        <td>
                          <select
                            className={"live-table-select " + b.status}
                            aria-label={`Status for ${b.booking_code}`}
                            disabled={busy || b.status === "cancelled" || b.status === "completed"}
                            value={b.status}
                            onChange={(e) => void change(b.id, e.target.value)}
                          >
                            {["pending", "confirmed", "completed", "cancelled"].map((v) => (
                              <option key={v} value={v}>
                                {v[0].toUpperCase() + v.slice(1)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="live-table-action">
                          <div className="live-table-actions">
                            {b.status === "pending" && (
                              <button
                                type="button"
                                className="live-accept-btn live-table-btn"
                                disabled={busy}
                                onClick={() => void change(b.id, "confirmed")}
                              >
                                <CheckCircle2 size={14} aria-hidden="true" />
                                {busyId === b.id ? "Accepting…" : "Accept"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="live-secondary live-table-btn"
                              onClick={() => void detail(b.id)}
                            >
                              {selected?.id === b.id ? "Selected" : "View"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {visible && visible.length > 0 && viewMode === "grid" && (
            <div className="live-booking-grid">
              {visible.map((b) => (
                <article
                  className={`live-card live-booking-grid-card${b.status === "pending" ? " is-pending" : ""}${selected?.id === b.id ? " is-selected" : ""}`}
                  key={b.id}
                >
                  <div className="live-card-heading">
                    <div>
                      <span className="live-code-pill">{b.booking_code}</span>
                      {b.booking_source && b.booking_source !== "web" && (
                        <small className="live-source-tag">
                          {b.booking_source === "walk_in" ? "Walk-in" : "Admin"}
                        </small>
                      )}
                      <h3>{b.room_name}</h3>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong className="live-price">{money(b.total_price)}</strong>
                      {b.payment_status && (
                        <small className={`live-pay-tag is-${b.payment_status}`} style={{ marginLeft: "auto" }}>
                          {b.payment_status.replace("_", " ")}
                        </small>
                      )}
                    </div>
                  </div>
                  <p className="live-muted live-grid-email" title={b.customer_name || b.user_email || b.customer_email || ""}>
                    {b.customer_name || b.user_email || b.customer_email || "Walk-in"}
                  </p>
                  <p className="live-muted">
                    {String(b.booking_date).slice(0, 10)} · {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
                  </p>
                  <div className="live-card-actions">
                    {b.status === "pending" && (
                      <button
                        type="button"
                        className="live-accept-btn live-table-btn"
                        disabled={busy}
                        onClick={() => void change(b.id, "confirmed")}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {busyId === b.id ? "Accepting…" : "Accept"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="live-secondary live-table-btn"
                      onClick={() => void detail(b.id)}
                    >
                      {selected?.id === b.id ? "Selected" : "View"}
                    </button>
                    <select
                      className={"live-table-select " + b.status}
                      style={{ marginLeft: "auto" }}
                      aria-label={`Status for ${b.booking_code}`}
                      disabled={busy || b.status === "cancelled" || b.status === "completed"}
                      value={b.status}
                      onChange={(e) => void change(b.id, e.target.value)}
                    >
                      {["pending", "confirmed", "completed", "cancelled"].map((v) => (
                        <option key={v} value={v}>
                          {v[0].toUpperCase() + v.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              ))}
            </div>
          )}
          {visible && visible.length > 0 && (
            <PaginationBar
              pagination={pagination}
              busy={busy}
              onPage={(nextPage) => setPage(nextPage)}
            />
          )}
        </div>

        {selected && (
          <div
            className="live-modal-backdrop"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
          <div className="live-modal-card" role="dialog" aria-modal="true" aria-label="Booking details">
            <div className="live-card-heading">
              <div>
                <span className="live-code-pill">{selected.booking_code}</span>
                <h2>{selected.room_name}</h2>
              </div>
              <button
                type="button"
                className="live-icon-close"
                aria-label="Close booking details"
                onClick={() => setSelected(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="live-detail-grid">
              <div>
                <span>Status</span>
                <strong className={"live-status " + selected.status}>{selected.status}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{money(selected.total_price)} AUD</strong>
                <small className="live-detail-sub">
                  {money(selected.room_price)} room + {money(selected.instruments_price)} instruments
                </small>
              </div>
              {selected.created_at && (
                <div>
                  <span>Submitted</span>
                  <strong>{String(selected.created_at).replace("T", " ").slice(0, 19)}</strong>
                </div>
              )}
              <div>
                <span>Date</span>
                <strong>{String(selected.booking_date).slice(0, 10)}</strong>
              </div>
              <div>
                <span>Time</span>
                <strong>
                  {selected.start_time.slice(0, 5)} – {selected.end_time.slice(0, 5)}
                </strong>
              </div>
              <div className="is-full">
                <span>Customer</span>
                <strong>
                  {selected.customer_name ? `${selected.customer_name} · ` : ""}
                  {selected.user_email || selected.customer_email || "Walk-in"}
                  {selected.customer_phone ? ` · ${selected.customer_phone}` : ""}
                </strong>
                {selected.booking_source && (
                  <small className="live-detail-sub" style={{ textTransform: "capitalize" }}>
                    Source: {selected.booking_source.replace("_", " ")}
                  </small>
                )}
              </div>
              {selected.cancellation_reason && (
                <div className="is-full">
                  <span>Cancellation reason{selected.cancelled_by ? ` (${selected.cancelled_by})` : ""}</span>
                  <strong>{selected.cancellation_reason}</strong>
                </div>
              )}
              <div className="is-full">
                <span>Instruments</span>
                <strong>
                  {selected.instruments?.length
                    ? selected.instruments.map((i) => `${i.name} × ${i.quantity}`).join(", ")
                    : "None selected"}
                </strong>
              </div>
              <div className="is-full">
                <span>Notes</span>
                <strong>{selected.notes || "No notes"}</strong>
              </div>
            </div>

            <InlineFeedback error={error} />
            {selected.status === "cancelled" || selected.status === "completed" ? (
              <p className="live-muted" role="status" style={{ marginTop: 12 }}>
                {selected.status === "cancelled"
                  ? "This booking is cancelled and can no longer be changed."
                  : "This booking is completed."}
              </p>
            ) : (
              <div className="live-detail-actions">
                {selected.status === "pending" && (
                  <button
                    type="button"
                    className="live-accept-btn"
                    disabled={busy}
                    onClick={() => void change(selected.id, "confirmed")}
                  >
                    <CheckCircle2 size={15} aria-hidden="true" />
                    {busyId === selected.id ? "Accepting…" : "Accept booking"}
                  </button>
                )}
                {selected.status === "confirmed" && (
                  <button
                    type="button"
                    className="live-primary"
                    disabled={busy}
                    onClick={() => void change(selected.id, "completed")}
                  >
                    Mark completed
                  </button>
                )}
                <button
                  type="button"
                  className="live-secondary live-danger-btn"
                  disabled={busy}
                  onClick={() => void change(selected.id, "cancelled")}
                >
                  {selected.status === "pending" ? "Decline booking" : "Cancel booking"}
                </button>
              </div>
            )}

            <form className="live-subpanel" onSubmit={savePayment}>
              <h3>Payment &amp; refunds</h3>
              <div className="live-detail-grid" style={{ marginBottom: 10 }}>
                <div>
                  <span>Payment status</span>
                  <strong style={{ textTransform: "capitalize" }}>
                    {(selected.payment_status || "unpaid").replace("_", " ")}
                  </strong>
                </div>
                <div>
                  <span>Net collected</span>
                  <strong>{money(selected.net_collected ?? (Number(selected.paid_amount || 0) - Number(selected.refunded_amount || 0)))}</strong>
                </div>
              </div>
              <div className="live-form-grid-2">
                <label>
                  Paid ($)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payDraft.paid_amount}
                    onChange={(e) => setPayDraft({ ...payDraft, paid_amount: e.target.value })}
                  />
                </label>
                <label>
                  Refunded ($)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payDraft.refunded_amount}
                    onChange={(e) => setPayDraft({ ...payDraft, refunded_amount: e.target.value })}
                  />
                </label>
                <label>
                  Status (auto if blank)
                  <select
                    value={payDraft.payment_status}
                    onChange={(e) => setPayDraft({ ...payDraft, payment_status: e.target.value })}
                  >
                    <option value="">Auto-derive</option>
                    {["unpaid", "partial", "paid", "refunded", "partially_refunded"].map((v) => (
                      <option key={v} value={v}>{v.replace("_", " ")}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Method
                  <input
                    placeholder="card, cash, transfer"
                    value={payDraft.payment_method}
                    onChange={(e) => setPayDraft({ ...payDraft, payment_method: e.target.value })}
                  />
                </label>
                <label className="is-full">
                  Payment notes
                  <input
                    placeholder="Optional receipt or refund note"
                    value={payDraft.payment_notes}
                    onChange={(e) => setPayDraft({ ...payDraft, payment_notes: e.target.value })}
                  />
                </label>
              </div>
              <button type="submit" className="live-secondary live-table-btn" disabled={busy}>
                Save payment
              </button>
            </form>

            {selected.status_history && selected.status_history.length > 0 && (
              <div className="live-subpanel">
                <h3>Status history</h3>
                <ul className="live-history-list">
                  {selected.status_history.map((h, i) => (
                    <li key={h.id ?? i}>
                      <strong>{h.from_status ? `${h.from_status} → ${h.to_status}` : h.to_status}</strong>
                      <small className="live-muted">
                        {h.changed_by_email || h.changed_by_role || "system"}
                        {h.created_at ? ` · ${String(h.created_at).replace("T", " ").slice(0, 16)}` : ""}
                        {h.reason ? ` · ${h.reason}` : ""}
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          </div>
        )}
      </div>

      {showCreate && (
        <div
          className="live-modal-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}
        >
          <div className="live-modal-card" role="dialog" aria-modal="true" aria-labelledby="admin-create-booking-title">
            <div className="live-card-heading">
              <h2 id="admin-create-booking-title">New admin / walk-in booking</h2>
              <button type="button" className="live-icon-close" aria-label="Close modal" onClick={() => setShowCreate(false)}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form className="live-form-grid-2" onSubmit={submitCreate} style={{ marginTop: 14 }}>
              <label>
                Room
                <select
                  required
                  value={createDraft.room_id}
                  onChange={(e) => setCreateDraft({ ...createDraft, room_id: e.target.value })}
                >
                  <option value="">Select room…</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <input
                  type="date"
                  required
                  value={createDraft.booking_date}
                  onChange={(e) => setCreateDraft({ ...createDraft, booking_date: e.target.value })}
                />
              </label>
              <label>
                Start time
                <input
                  type="text"
                  required
                  placeholder="10:00"
                  value={createDraft.start_time}
                  onChange={(e) => setCreateDraft({ ...createDraft, start_time: e.target.value })}
                />
              </label>
              <label>
                End time
                <input
                  type="text"
                  required
                  placeholder="12:00"
                  value={createDraft.end_time}
                  onChange={(e) => setCreateDraft({ ...createDraft, end_time: e.target.value })}
                />
              </label>
              <label>
                User ID (optional, blank = walk-in)
                <input
                  type="number"
                  min="1"
                  placeholder="Walk-in if empty"
                  value={createDraft.user_id}
                  onChange={(e) => setCreateDraft({ ...createDraft, user_id: e.target.value })}
                />
              </label>
              <label>
                Status
                <select
                  value={createDraft.status}
                  onChange={(e) => setCreateDraft({ ...createDraft, status: e.target.value })}
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                </select>
              </label>
              <label>
                Customer name
                <input
                  placeholder="Walk-in name"
                  value={createDraft.customer_name}
                  onChange={(e) => setCreateDraft({ ...createDraft, customer_name: e.target.value })}
                />
              </label>
              <label>
                Customer email
                <input
                  type="email"
                  placeholder="customer@example.com"
                  value={createDraft.customer_email}
                  onChange={(e) => setCreateDraft({ ...createDraft, customer_email: e.target.value })}
                />
              </label>
              <label>
                Customer phone
                <input
                  placeholder="0412 345 678"
                  value={createDraft.customer_phone}
                  onChange={(e) => setCreateDraft({ ...createDraft, customer_phone: e.target.value })}
                />
              </label>
              <label>
                Payment status
                <select
                  value={createDraft.payment_status}
                  onChange={(e) => setCreateDraft({ ...createDraft, payment_status: e.target.value })}
                >
                  {["unpaid", "partial", "paid"].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Paid amount ($)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={createDraft.paid_amount}
                  onChange={(e) => setCreateDraft({ ...createDraft, paid_amount: e.target.value })}
                />
              </label>
              <label>
                Payment method
                <input
                  placeholder="card, cash"
                  value={createDraft.payment_method}
                  onChange={(e) => setCreateDraft({ ...createDraft, payment_method: e.target.value })}
                />
              </label>
              <label className="is-full">
                Notes
                <textarea
                  rows={2}
                  value={createDraft.notes}
                  onChange={(e) => setCreateDraft({ ...createDraft, notes: e.target.value })}
                />
              </label>
              <div className="is-full" style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" className="live-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="live-primary" disabled={busy}>
                  {busy ? "Creating…" : "Create booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

const fields = {
  rooms: [
    "name",
    "dimensions",
    "capacity",
    "description",
    "included_equipment",
    "day_price",
    "night_weekend_price",
    "hourly_rate",
    "pricing_mode",
    "status",
  ],
  instruments: [
    "name",
    "category",
    "description",
    "total_quantity",
    "maintenance_quantity",
    "price",
    "status",
  ],
} as const;

const labels: Record<string, string> = {
  name: "Name",
  dimensions: "Dimensions",
  capacity: "Capacity",
  description: "Description",
  included_equipment: "Included equipment",
  day_price: "Day price ($)",
  night_weekend_price: "Night / weekend ($)",
  hourly_rate: "Hourly rate ($)",
  pricing_mode: "Pricing mode",
  status: "Status",
  category: "Category",
  total_quantity: "Total quantity",
  maintenance_quantity: "In maintenance",
  price: "Price ($)",
};

const numeric = new Set([
  "capacity",
  "day_price",
  "night_weekend_price",
  "hourly_rate",
  "total_quantity",
  "maintenance_quantity",
  "price",
]);

function Catalog({ kind }: { kind: "rooms" | "instruments" }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Record<string, string>>({
    status: "active",
    pricing_mode: "flat_session",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { ask, view } = useAppDialog();

  async function load(targetPage = page) {
    const res = await (kind === "rooms" ? roomsApi : instrumentsApi).adminListPage<Item>({
      page: targetPage,
      limit: 25,
    });
    setItems(res.items);
    setPagination(res.pagination);
  }

  useEffect(() => {
    setPage(1);
  }, [kind]);

  useEffect(() => {
    load(page).catch((e) => setError(message(e)));
  }, [kind, page]);

  function resetForm() {
    setEditing(null);
    setDraft({ status: "active", pricing_mode: "flat_session" });
    setImageFile(null);
    setShowForm(false);
  }

  function openCreate() {
    setEditing(null);
    setDraft({ status: "active", pricing_mode: "flat_session" });
    setImageFile(null);
    setError("");
    setShowForm(true);
  }

  async function edit(id: number) {
    setError("");
    try {
      const r = await (kind === "rooms" ? roomsApi : instrumentsApi).adminDetail(id);
      const item = r.data.data;
      setEditing(id);
      setImageFile(null);
      setDraft(
        Object.fromEntries(
          [...fields[kind], "image_url"].map((key) => [key, item[key] == null ? "" : String(item[key])]),
        ),
      );
      setShowForm(true);
    } catch (e) {
      setError(message(e));
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = new FormData();
      for (const key of fields[kind]) {
        const value = draft[key] ?? "";
        if (value === "" && !(editing !== null && (key === "hourly_rate" || key === "capacity"))) continue;
        payload.append(key, value);
      }
      if (imageFile) payload.append("image", imageFile);

      if (editing === null) await (kind === "rooms" ? roomsApi : instrumentsApi).create(payload);
      else await (kind === "rooms" ? roomsApi : instrumentsApi).update(editing, payload);
      resetForm();
      setNotice("Changes saved.");
      await load();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: Item) {
    if ((await ask({ title: "Delete " + item.name + "?" })) === null) return;
    setBusy(true);
    setError("");
    try {
      await (kind === "rooms" ? roomsApi : instrumentsApi).remove(item.id);
      setNotice("Deleted successfully.");
      if (editing === item.id) resetForm();
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function adjust(item: Item) {
    const result = await ask({
      title: "Adjust stock for " + item.name,
      fields: [
        { label: "Total quantity", value: String(item.total_quantity ?? 0), type: "number" },
        {
          label: "Quantity in maintenance",
          value: String(item.maintenance_quantity ?? 0),
          type: "number",
        },
      ],
    });
    if (!result) return;
    const [value, maintenance] = result;
    if (!/^\d+$/.test(value) || !/^\d+$/.test(maintenance)) {
      setError("Enter whole, non-negative quantities.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await instrumentsApi.stock(item.id, {
        total_quantity: Number(value),
        maintenance_quantity: Number(maintenance),
      });
      setNotice("Stock updated.");
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {view}
      <Feedback error={error} notice={notice} />
      <div>
        <div className="live-section-head">
          <div>
            <h2>{kind === "rooms" ? "Rooms" : "Instruments"}</h2>
            <p>
              Manage your {kind === "rooms" ? "rehearsal spaces and rates" : "equipment inventory and stock"}.
            </p>
          </div>
          <div className="live-table-actions">
            {items && <span className="live-count-pill">{items.length} total</span>}
            <button type="button" className="live-primary" onClick={openCreate}>
              <Plus size={15} aria-hidden="true" />
              Add {kind === "rooms" ? "room" : "instrument"}
            </button>
          </div>
        </div>

        {items === null && !error && (
          <div className="live-card">
            <p className="live-muted">Loading...</p>
          </div>
        )}
        {items?.length === 0 && <p className="live-empty">No {kind} found.</p>}

        <div className="live-list">
          {items?.map((item) => (
            <article
              className={`live-card${editing === item.id && showForm ? " is-selected" : ""}`}
              key={item.id}
            >
              <div className="live-card-heading">
                <div className="live-item-lead">
                  {item.image_url ? (
                    <img className="live-item-thumb" src={String(item.image_url)} alt="" loading="lazy" />
                  ) : (
                    <span className="live-item-placeholder" aria-hidden="true">
                      {kind === "rooms" ? <DoorOpen size={20} /> : <Music2 size={20} />}
                    </span>
                  )}
                  <div>
                    <h3>{item.name}</h3>
                    <span className="live-muted">
                      {kind === "rooms"
                        ? [
                            item.dimensions ? String(item.dimensions) : "Dimensions not set",
                            item.capacity ? `Up to ${String(item.capacity)} people` : "",
                            item.pricing_mode === "hourly" ? "Hourly" : "Session rate",
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : [
                            item.category ? String(item.category) : "Equipment",
                            `Available: ${Math.max(0, Number(item.total_quantity ?? 0) - Number(item.maintenance_quantity ?? 0))}/${String(item.total_quantity ?? 0)}`,
                            Number(item.maintenance_quantity ?? 0) > 0
                              ? `${String(item.maintenance_quantity)} in maintenance`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                  </div>
                </div>
                <div className="live-heading-right">
                  <strong className="live-price">
                    {kind === "rooms"
                      ? `${money(item.day_price)} / ${money(item.night_weekend_price)}`
                      : money(item.price)}
                  </strong>
                  <span className={"live-status " + String(item.status)}>
                    {String(item.status)}
                  </span>
                </div>
              </div>
              <div className="live-card-actions">
                <button
                  type="button"
                  className="live-secondary"
                  onClick={() => void edit(item.id)}
                >
                  Edit
                </button>
                {kind === "instruments" && (
                  <button
                    type="button"
                    className="live-secondary"
                    onClick={() => void adjust(item)}
                  >
                    Adjust stock
                  </button>
                )}
                <button
                  type="button"
                  className="live-link danger"
                  disabled={busy}
                  onClick={() => void remove(item)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
        <PaginationBar
          pagination={pagination}
          busy={busy}
          onPage={(nextPage) => setPage(nextPage)}
        />
      </div>

      {showForm && (
        <div
          className="live-modal-backdrop"
          onClick={() => !busy && resetForm()}
        >
          <div
            className="live-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={`${editing === null ? "Add" : "Edit"} ${kind === "rooms" ? "room" : "instrument"}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="live-card-heading" style={{ marginBottom: 14 }}>
              <h2>
                {editing === null ? "Add" : "Edit"}{" "}
                {kind === "rooms" ? "room" : "instrument"}
              </h2>
              <button
                type="button"
                className="live-secondary"
                aria-label="Close modal"
                disabled={busy}
                onClick={resetForm}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form className="live-form live-form-grid" onSubmit={save}>
              {fields[kind].map((key) => {
                const isFull =
                  key === "name" ||
                  key === "description" ||
                  key === "included_equipment" ||
                  (kind === "instruments" && key === "category");
                return (
                  <label key={key} className={isFull ? "is-full" : undefined}>
                    {labels[key]}
                    {key === "status" || key === "pricing_mode" ? (
                      <select
                        value={draft[key] || (key === "status" ? "active" : "flat_session")}
                        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                      >
                        {(key === "pricing_mode"
                          ? ["flat_session", "hourly"]
                          : kind === "rooms"
                            ? ["active", "maintenance", "inactive"]
                            : ["active", "inactive"]
                        ).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : key === "description" || key === "included_equipment" ? (
                      <textarea
                        value={draft[key] || ""}
                        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                      />
                    ) : (
                      <input
                        required={key === "name"}
                        type={numeric.has(key) ? "number" : "text"}
                        min={numeric.has(key) ? "0" : undefined}
                        step={
                          numeric.has(key)
                            ? key.includes("price") || key === "hourly_rate"
                              ? "0.01"
                              : "1"
                            : undefined
                        }
                        value={draft[key] || ""}
                        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                      />
                    )}
                  </label>
                );
              })}
              <label className="is-full">
                Image (JPG/PNG/WEBP, max 5MB)
                <input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
              </label>
              {imageFile ? (
                <p className="live-muted is-full">Selected: {imageFile.name}</p>
              ) : editing !== null && draft.image_url ? (
                <p className="live-muted is-full">Current image will be kept unless you upload a new one.</p>
              ) : null}
              <InlineFeedback error={error} />
              <div className="live-card-actions is-full" style={{ justifyContent: "flex-end", marginTop: 4, paddingTop: 12 }}>
                <button type="button" className="live-secondary" disabled={busy} onClick={resetForm}>
                  Cancel
                </button>
                <button className="live-primary" disabled={busy}>
                  {busy ? "Saving..." : editing === null ? "Create" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function SettingsPanel() {
  const { ask, view } = useAppDialog();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [items, setItems] = useState<Setting[]>([]);
  const [draft, setDraft] = useState({
    setting_key: "",
    value: "",
    value_type: "string",
    description: "",
    is_public: true,
  });
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await settingsApi.admin();
    setSettings(r.data.data.map);
    setItems(r.data.data.items);
  }

  useEffect(() => {
    load().catch((e) => setError(message(e)));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    setError("");
    try {
      await settingsApi.update({
        is_user_panel_visible: settings.is_user_panel_visible,
        is_fixed_hours: settings.is_fixed_hours,
        fixed_booking_hours: settings.fixed_booking_hours,
        studio_timezone: settings.studio_timezone || "Australia/Melbourne",
        opening_hour: Number(settings.opening_hour ?? 10),
        closing_hour: Number(settings.closing_hour ?? 23),
      });
      await load();
      setNotice("Booking settings saved.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function saveCustom(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      let value: unknown = draft.value;
      if (draft.value_type === "boolean") {
        if (!["true", "false"].includes(draft.value)) throw new Error("Enter true or false.");
        value = draft.value === "true";
      }
      if (draft.value_type === "number") {
        value = Number(draft.value);
        if (!draft.value.trim() || !Number.isFinite(value)) throw new Error("Enter a valid number.");
      }
      if (draft.value_type === "json") value = JSON.parse(draft.value);
      await settingsApi.upsert({ ...draft, value });
      await load();
      setDraft({
        setting_key: "",
        value: "",
        value_type: "string",
        description: "",
        is_public: true,
      });
      setShowCustomForm(false);
      setNotice("Setting saved.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(key: string) {
    if ((await ask({ title: "Delete setting " + key + "?" })) === null) return;
    setBusy(true);
    setError("");
    try {
      await settingsApi.remove(key);
      await load();
      setNotice("Setting deleted.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  const core = [
    "is_user_panel_visible",
    "is_fixed_hours",
    "fixed_booking_hours",
    "studio_timezone",
    "opening_hour",
    "closing_hour",
  ];
  const customItems = items.filter((i) => !core.includes(i.setting_key));

  return (
    <>
      {view}
      <Feedback error={error} notice={notice} />
      <div>
        <div className="live-section-head">
          <div>
            <h2>Booking settings</h2>
            <p>Control customer access and session duration rules.</p>
          </div>
          <span className="live-count-pill">
            <SlidersHorizontal size={13} aria-hidden="true" />
            Core rules
          </span>
        </div>

        {!settings && !error && (
          <div className="live-card">
            <p className="live-muted">Loading settings…</p>
          </div>
        )}

        {settings && (
          <form className="live-card live-form" onSubmit={save}>
            <label className="live-check-card">
              <input
                type="checkbox"
                checked={settings.is_user_panel_visible}
                onChange={(e) =>
                  setSettings({ ...settings, is_user_panel_visible: e.target.checked })
                }
              />
              <span>
                <strong>Enable customer bookings</strong>
                <small>Allow signed-in users to browse availability and create new bookings.</small>
              </span>
            </label>
            <label className="live-check-card">
              <input
                type="checkbox"
                checked={settings.is_fixed_hours}
                onChange={(e) =>
                  setSettings({ ...settings, is_fixed_hours: e.target.checked })
                }
              />
              <span>
                <strong>Require a fixed duration</strong>
                <small>Use fixed session blocks instead of flexible hourly booking.</small>
              </span>
            </label>
            <div className="live-form-grid-2">
              <label>
                Fixed duration in hours
                <input
                  type="number"
                  min="1"
                  max="24"
                  required
                  value={settings.fixed_booking_hours}
                  onChange={(e) =>
                    setSettings({ ...settings, fixed_booking_hours: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Studio timezone (IANA)
                <input
                  type="text"
                  list="studio-tz-list"
                  required
                  placeholder="Australia/Melbourne"
                  value={settings.studio_timezone || "Australia/Melbourne"}
                  onChange={(e) =>
                    setSettings({ ...settings, studio_timezone: e.target.value })
                  }
                />
                <datalist id="studio-tz-list">
                  <option value="Australia/Melbourne" />
                  <option value="Australia/Sydney" />
                  <option value="Australia/Brisbane" />
                  <option value="Australia/Adelaide" />
                  <option value="Australia/Perth" />
                  <option value="UTC" />
                </datalist>
              </label>
              <label>
                Opening hour (0–23)
                <input
                  type="number"
                  min="0"
                  max="23"
                  required
                  value={settings.opening_hour ?? 10}
                  onChange={(e) =>
                    setSettings({ ...settings, opening_hour: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Closing hour (1–24)
                <input
                  type="number"
                  min="1"
                  max="24"
                  required
                  value={settings.closing_hour ?? 23}
                  onChange={(e) =>
                    setSettings({ ...settings, closing_hour: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <div>
              <button className="live-primary" disabled={busy}>
                {busy ? "Saving…" : "Save settings"}
              </button>
            </div>
          </form>
        )}

        <div className="live-section-head" style={{ marginTop: 28 }}>
          <div>
            <h2>Custom settings</h2>
            <p>Additional configuration keys stored for the studio.</p>
          </div>
          <div className="live-table-actions">
            <span className="live-count-pill">{customItems.length} keys</span>
            <button
              type="button"
              className="live-primary"
              onClick={() => {
                setError("");
                setDraft({
                  setting_key: "",
                  value: "",
                  value_type: "string",
                  description: "",
                  is_public: true,
                });
                setShowCustomForm(true);
              }}
            >
              <Plus size={15} aria-hidden="true" />
              Add custom setting
            </button>
          </div>
        </div>

        {customItems.length === 0 ? (
          <p className="live-empty">No custom settings configured.</p>
        ) : (
          <div className="live-list">
            {customItems.map((i) => (
              <article className="live-card" key={i.setting_key}>
                <div className="live-card-heading">
                  <div>
                    <h3>{i.setting_key}</h3>
                    {i.description && <p className="live-muted">{i.description}</p>}
                  </div>
                  <span className="live-status">{i.is_public ? "Public" : "Private"}</span>
                </div>
                <pre className="live-code-block">{JSON.stringify(i.value)}</pre>
                <div className="live-card-actions">
                  <button
                    type="button"
                    className="live-secondary"
                    onClick={() => {
                      setError("");
                      setDraft({
                        setting_key: i.setting_key,
                        value:
                          i.value_type === "json" ? JSON.stringify(i.value) : String(i.value),
                        value_type: i.value_type,
                        description: i.description || "",
                        is_public: Boolean(i.is_public),
                      });
                      setShowCustomForm(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="live-link danger"
                    disabled={busy}
                    onClick={() => void remove(i.setting_key)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {showCustomForm && (
        <div
          className="live-modal-backdrop"
          onClick={() => !busy && setShowCustomForm(false)}
        >
          <div
            className="live-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Custom setting"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="live-card-heading" style={{ marginBottom: 8 }}>
              <div>
                <h2>Custom setting</h2>
                <p className="live-muted" style={{ margin: 0 }}>Create or update a setting by key.</p>
              </div>
              <button
                type="button"
                className="live-secondary"
                aria-label="Close modal"
                disabled={busy}
                onClick={() => setShowCustomForm(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form className="live-form" onSubmit={saveCustom}>
              <label>
                Key
                <input
                  required
                  pattern="[a-z][a-z0-9_]{1,99}"
                  placeholder="e.g. studio_notice"
                  value={draft.setting_key}
                  onChange={(e) => setDraft({ ...draft, setting_key: e.target.value })}
                />
              </label>
              <label>
                Type
                <select
                  value={draft.value_type}
                  onChange={(e) => setDraft({ ...draft, value_type: e.target.value })}
                >
                  {["string", "number", "boolean", "json"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Value
                <textarea
                  required
                  value={draft.value}
                  onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                />
              </label>
              <label>
                Description
                <input
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </label>
              <label className="live-check">
                <input
                  type="checkbox"
                  checked={draft.is_public}
                  onChange={(e) => setDraft({ ...draft, is_public: e.target.checked })}
                />
                Public
              </label>
              <InlineFeedback error={error} />
              <div className="live-card-actions" style={{ justifyContent: "flex-end", marginTop: 4, paddingTop: 12 }}>
                <button
                  type="button"
                  className="live-secondary"
                  disabled={busy}
                  onClick={() => setShowCustomForm(false)}
                >
                  Cancel
                </button>
                <button className="live-primary" disabled={busy}>
                  {busy ? "Saving…" : "Save setting"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function ClosuresPanel() {
  const { ask, view } = useAppDialog();
  const [items, setItems] = useState<Closure[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [rooms, setRooms] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [scopeFilter, setScopeFilter] = useState<"" | "studio" | "room">("");
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const [draft, setDraft] = useState({
    room_id: "",
    start_date: "",
    end_date: "",
    start_time: "",
    end_time: "",
    reason: "",
  });
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(targetPage = page) {
    const params: Record<string, string | number | boolean> = {
      page: targetPage,
      limit: 25,
      upcoming: upcomingOnly,
    };
    if (scopeFilter) params.scope = scopeFilter;
    const res = await closuresApi.listPage<Closure>(params);
    setItems(res.items);
    setPagination(res.pagination);
  }

  useEffect(() => {
    roomsApi.adminList<Item>().then(setRooms).catch(() => undefined);
  }, []);

  useEffect(() => {
    load(page).catch((e) => setError(message(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, scopeFilter, upcomingOnly]);

  async function createClosure(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload: {
        room_id?: number | null;
        start_date: string;
        end_date?: string;
        start_time?: string;
        end_time?: string;
        reason: string;
      } = {
        room_id: draft.room_id ? Number(draft.room_id) : null,
        start_date: draft.start_date,
        reason: draft.reason.trim(),
      };
      if (draft.end_date) payload.end_date = draft.end_date;
      if (draft.start_time && draft.end_time) {
        payload.start_time = draft.start_time;
        payload.end_time = draft.end_time;
      }
      await closuresApi.create(payload);
      setDraft({ room_id: "", start_date: "", end_date: "", start_time: "", end_time: "", reason: "" });
      setShowForm(false);
      setNotice("Closure created.");
      setPage(1);
      await load(1);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeClosure(c: Closure) {
    if ((await ask({ title: `Remove closure "${c.reason}"?` })) === null) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await closuresApi.remove(c.id);
      setNotice("Closure removed.");
      await load(page);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {view}
      <Feedback error={error} notice={notice} />
      <div>
        <div className="live-section-head">
          <div>
            <h2>Room blackouts &amp; closures</h2>
            <p>Block specific dates or hours for a room or the entire studio without changing room status.</p>
          </div>
          <div className="live-table-actions">
            <span className="live-count-pill">{pagination?.total ?? (items?.length || 0)} closures</span>
            <select
              aria-label="Filter scope"
              className="live-table-select"
              value={scopeFilter}
              onChange={(e) => { setPage(1); setScopeFilter(e.target.value as "" | "studio" | "room"); }}
            >
              <option value="">All scopes</option>
              <option value="studio">Studio-wide</option>
              <option value="room">Specific room</option>
            </select>
            <label className="live-check" style={{ margin: 0, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={upcomingOnly}
                onChange={(e) => { setPage(1); setUpcomingOnly(e.target.checked); }}
              />
              Upcoming only
            </label>
            <button
              type="button"
              className="live-primary"
              onClick={() => {
                setError("");
                setDraft({ room_id: "", start_date: "", end_date: "", start_time: "", end_time: "", reason: "" });
                setShowForm(true);
              }}
            >
              <Plus size={15} aria-hidden="true" />
              Add closure
            </button>
          </div>
        </div>

        {items === null && !error && (
          <div className="live-card"><p className="live-muted">Loading closures…</p></div>
        )}
        {items && items.length === 0 && (
          <p className="live-empty">No closures found for this filter.</p>
        )}
        {items && items.length > 0 && (
          <div className="live-card live-table-card">
            <div className="live-table-wrap">
              <table className="live-table">
                <thead>
                  <tr>
                    <th>Scope</th>
                    <th>Dates</th>
                    <th>Hours</th>
                    <th>Reason</th>
                    <th className="live-table-action">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className="live-code-pill">
                          {c.room_id ? c.room_name || `Room #${c.room_id}` : "Studio-wide"}
                        </span>
                      </td>
                      <td>
                        <strong>{String(c.start_date).slice(0, 10)}</strong>
                        {c.end_date && String(c.end_date).slice(0, 10) !== String(c.start_date).slice(0, 10) && (
                          <small className="live-table-sub">to {String(c.end_date).slice(0, 10)}</small>
                        )}
                      </td>
                      <td>
                        {c.start_time && c.end_time
                          ? `${hhmm(c.start_time)} – ${hhmm(c.end_time)}`
                          : "Full day"}
                      </td>
                      <td>{c.reason}</td>
                      <td className="live-table-action">
                        <button
                          type="button"
                          className="live-secondary live-danger-btn live-table-btn"
                          disabled={busy}
                          onClick={() => void removeClosure(c)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <PaginationBar pagination={pagination} busy={busy} onPage={(p) => setPage(p)} />
      </div>

      {showForm && (
        <div
          className="live-modal-backdrop"
          onClick={() => !busy && setShowForm(false)}
        >
          <div
            className="live-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Add closure"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="live-card-heading" style={{ marginBottom: 10 }}>
              <div>
                <h2>Add closure</h2>
                <p className="live-muted" style={{ margin: 0 }}>
                  Overlapping pending or confirmed bookings will block creation until cancelled or rescheduled.
                </p>
              </div>
              <button
                type="button"
                className="live-secondary"
                aria-label="Close modal"
                disabled={busy}
                onClick={() => setShowForm(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form className="live-form" onSubmit={createClosure}>
              <label>
                Scope / Room
                <select
                  value={draft.room_id}
                  onChange={(e) => setDraft({ ...draft, room_id: e.target.value })}
                >
                  <option value="">Studio-wide (all rooms)</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
              <div className="live-form-grid-2">
                <label>
                  Start date
                  <input
                    type="date"
                    required
                    value={draft.start_date}
                    onChange={(e) => setDraft({ ...draft, start_date: e.target.value })}
                  />
                </label>
                <label>
                  End date (optional)
                  <input
                    type="date"
                    value={draft.end_date}
                    onChange={(e) => setDraft({ ...draft, end_date: e.target.value })}
                  />
                </label>
                <label>
                  Start time (optional)
                  <input
                    type="text"
                    placeholder="10:00"
                    value={draft.start_time}
                    onChange={(e) => setDraft({ ...draft, start_time: e.target.value })}
                  />
                </label>
                <label>
                  End time (optional)
                  <input
                    type="text"
                    placeholder="16:00"
                    value={draft.end_time}
                    onChange={(e) => setDraft({ ...draft, end_time: e.target.value })}
                  />
                </label>
              </div>
              <label>
                Reason
                <input
                  type="text"
                  required
                  maxLength={255}
                  placeholder="e.g. Christmas Studio Holiday"
                  value={draft.reason}
                  onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                />
              </label>
              <InlineFeedback error={error} />
              <div className="live-card-actions" style={{ justifyContent: "flex-end", marginTop: 4, paddingTop: 12 }}>
                <button
                  type="button"
                  className="live-secondary"
                  disabled={busy}
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="live-primary" disabled={busy}>
                  {busy ? "Saving…" : "Create closure"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function ContactsPanel() {
  const [items, setItems] = useState<ContactInquiry[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function copyEmail(c: ContactInquiry) {
    try {
      await navigator.clipboard.writeText(c.email);
      setCopiedId(c.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === c.id ? null : prev)), 2000);
    } catch {
      setError(`Could not copy email. Email address: ${c.email}`);
    }
  }

  async function load(targetPage = page, search = query) {
    setBusy(true);
    setError("");
    try {
      const params: Record<string, string | number> = { page: targetPage, limit: 25 };
      if (search.trim()) params.search = search.trim();
      const res = await contactsApi.adminListPage<ContactInquiry>(params);
      setItems(res.items);
      setPagination(res.pagination);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load(page, query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, query]);

  return (
    <>
      <Feedback error={error} />
      <div className="live-section-head">
        <div>
          <h2>Contact inquiries</h2>
          <p>Messages submitted from the public Contact page, newest first.</p>
        </div>
        <div className="live-table-actions">
          <span className="live-count-pill">{pagination?.total ?? (items?.length || 0)} inquiries</span>
          <div className="live-chart-switch" role="group" aria-label="Inquiries layout">
            <button type="button" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}>
              <LayoutGrid size={14} aria-hidden="true" />
              Cards
            </button>
            <button type="button" aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}>
              <Table2 size={14} aria-hidden="true" />
              Table
            </button>
          </div>
          <span className="live-search-wrap">
            <Search size={15} aria-hidden="true" />
            <input
              placeholder="Search name, email, phone, or message"
              value={query}
              onChange={(e) => { setPage(1); setQuery(e.target.value); }}
            />
            {query && (
              <button
                type="button"
                className="live-search-clear"
                aria-label="Clear search"
                onClick={() => { setPage(1); setQuery(""); }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </span>
          <button type="button" className="live-secondary" disabled={busy} onClick={() => void load(page, query)}>
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {items === null && !error && (
        <div className="live-card"><p className="live-muted">Loading inquiries…</p></div>
      )}
      {items && items.length === 0 && (
        <p className="live-empty">No contact inquiries found.</p>
      )}
      {items && items.length > 0 && viewMode === "grid" && (
        <div className="live-inquiry-grid">
          {items.map((c) => (
            <article className="live-card live-inquiry-card" key={c.id}>
              <div className="live-card-heading">
                <div>
                  <h3>{c.name}</h3>
                  <small className="live-muted">
                    {c.email} · {String(c.created_at).replace("T", " ").slice(0, 16)}
                  </small>
                </div>
                <span className="live-code-pill">#{c.id}</span>
              </div>
              <p className="live-inquiry-msg">{c.message}</p>
              <div className="live-card-actions">
                <a
                  className="live-secondary live-table-btn"
                  href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(c.email)}&su=${encodeURIComponent("Re: Your inquiry at The Band Booth")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Reply in Gmail
                </a>
                <a
                  className="live-secondary live-table-btn"
                  href={`mailto:${c.email}?subject=${encodeURIComponent("Re: Your inquiry at The Band Booth")}`}
                >
                  Mail app
                </a>
                <button
                  type="button"
                  className="live-secondary live-table-btn"
                  onClick={() => void copyEmail(c)}
                >
                  {copiedId === c.id ? "Copied!" : "Copy email"}
                </button>
                {c.phone && (
                  <a className="live-secondary live-table-btn" href={`tel:${c.phone.replace(/\s+/g, "")}`}>
                    Call {c.phone}
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {items && items.length > 0 && viewMode === "table" && (
        <div className="live-card live-table-card">
          <div className="live-table-wrap">
            <table className="live-table">
              <thead>
                <tr>
                  <th>Sender</th>
                  <th>Contact</th>
                  <th>Message</th>
                  <th>Received</th>
                  <th className="live-table-action">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>
                      <a href={`mailto:${c.email}`}>{c.email}</a>
                      {c.phone && <small className="live-table-sub">{c.phone}</small>}
                    </td>
                    <td style={{ maxWidth: 420, whiteSpace: "normal" }}>{c.message}</td>
                    <td>{String(c.created_at).replace("T", " ").slice(0, 16)}</td>
                    <td className="live-table-action">
                      <a className="live-secondary live-table-btn" href={`mailto:${c.email}`}>
                        Reply
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <PaginationBar pagination={pagination} busy={busy} onPage={(p) => setPage(p)} />
    </>
  );
}
