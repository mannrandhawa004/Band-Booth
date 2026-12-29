import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  DollarSign,
  DoorOpen,
  LayoutGrid,
  Music2,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react";
import { message, type PaginationMeta } from "../utils/api";
import { roomsApi } from "../api/rooms";
import { instrumentsApi } from "../api/instruments";
import { bookingsApi } from "../api/bookings";
import { settingsApi } from "../api/settings";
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
  instruments?: { name: string; quantity: number; unit_price?: number }[];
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
};
type Tab = "bookings" | "rooms" | "instruments" | "settings";

const TABS: Array<{ id: Tab; label: string; icon: typeof CalendarDays }> = [
  { id: "bookings", label: "Bookings", icon: CalendarDays },
  { id: "rooms", label: "Rooms", icon: DoorOpen },
  { id: "instruments", label: "Instruments", icon: Music2 },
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

/** Pending requests first, oldest submitted first (FIFO priority queue). */
function prioritySort(list: Booking[]) {
  return [...list].sort((a, b) => {
    const aPending = a.status === "pending" ? 0 : 1;
    const bPending = b.status === "pending" ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    if (aPending === 0) {
      const created = String(a.created_at || "").localeCompare(String(b.created_at || ""));
      return created || a.id - b.id;
    }
    const date = String(b.booking_date)
      .slice(0, 10)
      .localeCompare(String(a.booking_date).slice(0, 10));
    return date || hhmm(a.start_time).localeCompare(hhmm(b.start_time)) || a.id - b.id;
  });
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
  const [pendingQueue, setPendingQueue] = useState<Booking[]>([]);
  const [pendingTotal, setPendingTotal] = useState<number>(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [filter, setFilter] = useState({ date: "", status: "", query: "" });
  const { ask, view } = useAppDialog();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function loadPending() {
    const res = await bookingsApi.adminListPage<Booking>({
      status: "pending",
      page: 1,
      limit: 25,
    });
    setPendingQueue(prioritySort(res.items));
    setPendingTotal(res.pagination.total);
  }

  async function load(nextFilter = filter, targetPage = page) {
    const params: Record<string, string | number> = { page: targetPage, limit: 25 };
    if (nextFilter.date) params.date = nextFilter.date;
    if (nextFilter.status) params.status = nextFilter.status;
    const [res] = await Promise.all([
      bookingsApi.adminListPage<Booking>(params),
      loadPending(),
    ]);
    setItems(res.items);
    setPagination(res.pagination);
  }

  useEffect(() => {
    let active = true;
    const params: Record<string, string | number> = { page, limit: 25 };
    if (filter.date) params.date = filter.date;
    if (filter.status) params.status = filter.status;
    Promise.all([
      bookingsApi.adminListPage<Booking>(params),
      bookingsApi.adminListPage<Booking>({ status: "pending", page: 1, limit: 25 }),
    ])
      .then(([res, pendingRes]) => {
        if (!active) return;
        setItems(res.items);
        setPagination(res.pagination);
        setPendingQueue(prioritySort(pendingRes.items));
        setPendingTotal(pendingRes.pagination.total);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [filter.date, filter.status, page]);

  async function detail(id: number) {
    setError("");
    try {
      const r = await bookingsApi.adminDetail(id);
      setSelected(r.data.data);
    } catch (e) {
      setError(message(e));
    }
  }

  async function change(id: number, status: string) {
    const current =
      (items || []).find((b) => b.id === id) ||
      pendingQueue.find((b) => b.id === id) ||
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

  const priorityRank = useMemo(() => {
    const ranks = new Map<number, number>();
    pendingQueue.forEach((b, index) => ranks.set(b.id, index + 1));
    return ranks;
  }, [pendingQueue]);

  const visible = useMemo(() => {
    if (!items) return null;
    const q = filter.query.trim().toLowerCase();
    const list = q
      ? items.filter((b) =>
          `${b.booking_code} ${b.user_email} ${b.room_name}`.toLowerCase().includes(q),
        )
      : items;
    return prioritySort(list);
  }, [items, filter.query]);

  const stats = useMemo(() => {
    const list = visible || [];
    const confirmed = list.filter((b) => b.status === "confirmed").length;
    const pending = list.filter((b) => b.status === "pending").length;
    const revenue = list
      .filter((b) => b.status !== "cancelled")
      .reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    return { total: list.length, confirmed, pending, revenue };
  }, [visible]);

  const hasFilters = Boolean(filter.date || filter.status || filter.query);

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
            <span>Bookings shown</span>
            <CalendarDays size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : stats.total}</strong>
        </article>
        <article className="live-stat-card is-green">
          <div className="live-stat-head">
            <span>Confirmed</span>
            <CheckCircle2 size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : stats.confirmed}</strong>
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
            <span>Pending approval</span>
            <Clock3 size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : pendingTotal}</strong>
        </article>
        <article className="live-stat-card is-ink">
          <div className="live-stat-head">
            <span>Active value</span>
            <DollarSign size={16} aria-hidden="true" />
          </div>
          <strong>{items === null ? "—" : `${money(stats.revenue)}`}</strong>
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
          <label className="live-search-label">
            Search
            <span className="live-search-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                placeholder="Code, email, or room"
                value={filter.query}
                onChange={(e) => setFilter({ ...filter, query: e.target.value })}
              />
              {filter.query && (
                <button
                  type="button"
                  className="live-search-clear"
                  aria-label="Clear search"
                  onClick={() => setFilter({ ...filter, query: "" })}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </span>
          </label>
          <div className="live-filter-actions">
            {hasFilters && (
              <button
                type="button"
                className="live-secondary"
                onClick={() => { setPage(1); setFilter({ date: "", status: "", query: "" }); }}
              >
                Reset
              </button>
            )}
            <button
              type="button"
              className="live-secondary"
              disabled={busy}
              onClick={() => void load(filter)}
              title="Refresh bookings"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className={selected ? "live-columns" : undefined}>
        <div>
          <div className="live-section-head">
            <div>
              <h2>Bookings</h2>
              <p>Review reservations in priority order, inspect instrument add-ons, or update booking status.</p>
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

          <div className="live-priority-note">
            <Clock3 size={14} aria-hidden="true" />
            <span>
              Pending requests are shown first in priority order (earliest submitted first). Confirming one
              request blocks later overlapping requests for the same room.
            </span>
          </div>

          {pendingQueue.length > 0 && (!filter.status || filter.status === "pending") && (
            <section className="live-card live-pending-queue" aria-label="Pending approval queue">
              <div className="live-card-heading">
                <div>
                  <div className="live-pending-title-row">
                    <h3>Pending approval</h3>
                    <span className="live-pending-badge">
                      {pendingTotal} awaiting action
                    </span>
                  </div>
                  <p className="live-muted">
                    Oldest requests appear first. Accept to confirm the slot immediately or decline with a reason.
                  </p>
                </div>
                <button
                  type="button"
                  className="live-secondary live-table-btn"
                  onClick={() => {
                    setPage(1);
                    setFilter((prev) => ({
                      ...prev,
                      status: prev.status === "pending" ? "" : "pending",
                    }));
                  }}
                >
                  {filter.status === "pending" ? "Show all statuses" : "Filter pending only"}
                </button>
              </div>
              <div className="live-pending-list">
                {pendingQueue.slice(0, 6).map((b, idx) => (
                  <div
                    key={b.id}
                    className={`live-pending-item${selected?.id === b.id ? " is-selected" : ""}`}
                  >
                    <div className="live-pending-main">
                      <div className="live-pending-meta">
                        <span className="live-priority-tag">#{idx + 1}</span>
                        <span className="live-code-pill">{b.booking_code}</span>
                        <strong>{b.room_name}</strong>
                        <span className="live-muted">
                          {String(b.booking_date).slice(0, 10)} · {hhmm(b.start_time)} – {hhmm(b.end_time)}
                        </span>
                        <strong className="live-pending-price">{money(b.total_price)}</strong>
                      </div>
                      <div className="live-pending-sub">
                        <span>{b.user_email}</span>
                        {b.created_at && (
                          <span> · Submitted {String(b.created_at).replace("T", " ").slice(0, 16)}</span>
                        )}
                        {b.notes && <span className="live-pending-note-chip">Note: {b.notes}</span>}
                      </div>
                    </div>
                    <div className="live-pending-actions">
                      <button
                        type="button"
                        className="live-accept-btn live-table-btn"
                        disabled={busy}
                        onClick={() => void change(b.id, "confirmed")}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {busyId === b.id ? "Accepting…" : "Accept"}
                      </button>
                      <button
                        type="button"
                        className="live-secondary live-danger-btn live-table-btn"
                        disabled={busy}
                        onClick={() => void change(b.id, "cancelled")}
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        className="live-secondary live-table-btn"
                        onClick={() => void detail(b.id)}
                      >
                        {selected?.id === b.id ? "Selected" : "View"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {pendingTotal > 6 && (
                <p className="live-muted" style={{ marginTop: 10, fontSize: 12 }}>
                  Showing top 6 oldest pending requests.{" "}
                  {filter.status !== "pending" && (
                    <button
                      type="button"
                      className="live-inline-link"
                      onClick={() => {
                        setPage(1);
                        setFilter((prev) => ({ ...prev, status: "pending" }));
                      }}
                    >
                      View all {pendingTotal} pending bookings
                    </button>
                  )}
                </p>
              )}
            </section>
          )}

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
                      <th></th>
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
                          {priorityRank.has(b.id) && (
                            <small
                              className="live-priority-tag"
                              title={`Earliest submitted pending requests are confirmed first${b.created_at ? ` · submitted ${b.created_at}` : ""}`}
                            >
                              Priority #{priorityRank.get(b.id)}
                            </small>
                          )}
                        </td>
                        <td>
                          <strong>{b.room_name}</strong>
                        </td>
                        <td className="live-table-email">{b.user_email}</td>
                        <td>
                          <strong>{String(b.booking_date).slice(0, 10)}</strong>
                          <small className="live-table-sub">
                            {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
                          </small>
                        </td>
                        <td>
                          <strong>{money(b.total_price)}</strong>
                        </td>
                        <td>
                          <select
                            className={"live-table-select " + b.status}
                            aria-label={`Status for ${b.booking_code}`}
                            disabled={busy || b.status === "cancelled"}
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
                      {priorityRank.has(b.id) && (
                        <small className="live-priority-tag">Priority #{priorityRank.get(b.id)}</small>
                      )}
                      <h3>{b.room_name}</h3>
                    </div>
                    <strong className="live-price">{money(b.total_price)}</strong>
                  </div>
                  <p className="live-muted live-grid-email" title={b.user_email}>
                    {b.user_email}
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
                      disabled={busy || b.status === "cancelled"}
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
          <aside className="live-panel live-detail-panel" aria-label="Booking details">
            <div className="live-card-heading">
              <div>
                <span className="live-code-pill">{selected.booking_code}</span>
                {priorityRank.has(selected.id) && (
                  <small className="live-priority-tag">Priority #{priorityRank.get(selected.id)}</small>
                )}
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
                <span>Customer email</span>
                <strong>{selected.user_email}</strong>
              </div>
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
          </aside>
        )}
      </div>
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
      <div className="live-columns">
        <div>
          <div className="live-section-head">
            <div>
              <h2>{kind === "rooms" ? "Rooms" : "Instruments"}</h2>
              <p>
                Manage your {kind === "rooms" ? "rehearsal spaces and rates" : "equipment inventory and stock"}.
              </p>
            </div>
            {items && <span className="live-count-pill">{items.length} total</span>}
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
                className={`live-card${editing === item.id ? " is-selected" : ""}`}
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
                    {editing === item.id ? "Editing" : "Edit"}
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

        <aside className="live-panel">
          <div className="live-card-heading">
            <h2>
              {editing === null ? "Add" : "Edit"}{" "}
              {kind === "rooms" ? "room" : "instrument"}
            </h2>
            {editing !== null && (
              <button
                type="button"
                className="live-link"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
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
            <button className="live-primary is-full" disabled={busy}>
              {busy ? "Saving..." : editing === null ? "Create" : "Save changes"}
            </button>
          </form>
        </aside>
      </div>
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

  const core = ["is_user_panel_visible", "is_fixed_hours", "fixed_booking_hours"];
  const customItems = items.filter((i) => !core.includes(i.setting_key));

  return (
    <>
      {view}
      <Feedback error={error} notice={notice} />
      <div className="live-columns">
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
              <button className="live-primary" disabled={busy}>
                {busy ? "Saving…" : "Save settings"}
              </button>
            </form>
          )}

          <div className="live-section-head" style={{ marginTop: 28 }}>
            <div>
              <h2>Custom settings</h2>
              <p>Additional configuration keys stored for the studio.</p>
            </div>
            <span className="live-count-pill">{customItems.length} keys</span>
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
                      onClick={() =>
                        setDraft({
                          setting_key: i.setting_key,
                          value:
                            i.value_type === "json" ? JSON.stringify(i.value) : String(i.value),
                          value_type: i.value_type,
                          description: i.description || "",
                          is_public: Boolean(i.is_public),
                        })
                      }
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

        <aside className="live-panel">
          <h2>Custom setting</h2>
          <p className="live-muted">Create or update a setting by key.</p>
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
            <button className="live-primary" disabled={busy}>
              {busy ? "Saving…" : "Save setting"}
            </button>
          </form>
        </aside>
      </div>
    </>
  );
}
