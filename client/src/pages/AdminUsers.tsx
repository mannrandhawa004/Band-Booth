import { useEffect, useState } from "react";
import { CheckCircle2, DollarSign, LayoutGrid, RefreshCw, Search, Table2, UserCheck, Users, X } from "lucide-react";
import { api, message, type PaginationMeta } from "../utils/api";
import { usersApi, type UserStatus } from "../api/users";
import { useAppDialog } from "../components/AppDialog";
import "./LiveAdmin.css";

type CustomerStats = {
  bookings_count: number;
  active_bookings: number;
  completed_bookings: number;
  cancelled_bookings: number;
  total_hours: number;
  total_booked_value: number;
  total_paid: number;
  total_refunded: number;
  net_collected: number;
  last_booking_date?: string | null;
  first_booking_date?: string | null;
  earned_value?: number;
  upcoming_booked_value?: number;
};

type Customer = {
  id: number;
  email: string;
  role: string;
  is_verified: boolean;
  status: UserStatus;
  created_at?: string;
  stats: CustomerStats;
};

type CustomerDetail = Customer & {
  recent_bookings?: Array<{
    id: number;
    booking_code: string;
    room_name: string;
    booking_date: string;
    start_time: string;
    end_time: string;
    status: string;
    total_price: number | string;
  }>;
};

function money(v: unknown) {
  return `$${Number(v || 0).toFixed(2)}`;
}

export default function AdminUsers() {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [summary, setSummary] = useState<{ total?: number; active?: number; verified?: number; collected?: number } | null>(null);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | UserStatus>("");
  const [verifiedFilter, setVerifiedFilter] = useState<"" | "true" | "false">("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [selected, setSelected] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { ask, view } = useAppDialog();

  async function loadCustomers(targetPage = page) {
    setError("");
    const params: Record<string, string | number> = {
      page: targetPage,
      limit: 25,
      sort_by: sortBy,
      sort_order: sortOrder,
    };
    if (query.trim()) params.search = query.trim();
    if (statusFilter) params.status = statusFilter;
    if (verifiedFilter) params.is_verified = verifiedFilter;

    try {
      const [res, ovRes] = await Promise.all([
        usersApi.adminListPage<Customer>(params),
        api.get("/admin/dashboard/overview").catch(() => null),
      ]);
      setCustomers(res.items);
      setPagination(res.pagination);
      const ov = ovRes?.data?.data;
      if (ov?.users) {
        setSummary({
          total: ov.users.total,
          active: ov.users.active,
          verified: ov.users.verified,
          collected: ov.revenue?.collected_revenue,
        });
      }
    } catch (e) {
      setError(message(e));
    }
  }

  useEffect(() => {
    void loadCustomers(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, query, statusFilter, verifiedFilter, sortBy, sortOrder]);

  async function openDetail(id: number) {
    setError("");
    try {
      const res = await usersApi.adminDetail(id);
      setSelected(res.data?.data as CustomerDetail);
    } catch (e) {
      setError(message(e));
    }
  }

  async function applyStatus(id: number, nextStatus: UserStatus) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await usersApi.flag(id, nextStatus);
      const updated = res.data?.data;
      setNotice(
        `User #${id} (${updated?.email || "account"}) marked as ${updated?.status || nextStatus}.`,
      );
      await loadCustomers(page);
      if (selected?.id === id) await openDetail(id);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(id: number) {
    const confirmed = await ask({
      title: `Delete user #${id}? This only works if the user has no bookings.`,
    });
    if (confirmed === null) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await usersApi.remove(id);
      setNotice(`User #${id} deleted successfully.`);
      if (selected?.id === id) setSelected(null);
      await loadCustomers(page);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  const list = customers || [];
  const hasFilters = Boolean(query || statusFilter || verifiedFilter);

  return (
    <section className="live-admin page-width">
      {view}
      <header className="live-header">
        <div>
          <p className="live-eyebrow">THE BAND BOOTH / ADMIN / USERS</p>
          <h1>User management</h1>
          <p>Review customer accounts, inspect lifetime booking value, suspend/archive accounts, or delete unused accounts.</p>
        </div>
        <div className="live-header-actions">
          <button
            type="button"
            className="live-secondary"
            disabled={busy}
            onClick={() => void loadCustomers(page)}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Refresh customers
          </button>
        </div>
      </header>

      {error && (
        <p className="live-feedback error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="live-feedback" role="status">
          {notice}
        </p>
      )}

      <div className="live-stats">
        <article className="live-stat-card is-cyan">
          <div className="live-stat-head">
            <span>Total customers</span>
            <Users size={16} aria-hidden="true" />
          </div>
          <strong>{customers === null ? "—" : (summary?.total ?? pagination?.total ?? list.length)}</strong>
        </article>
        <article className="live-stat-card is-green">
          <div className="live-stat-head">
            <span>Active</span>
            <UserCheck size={16} aria-hidden="true" />
          </div>
          <strong>{customers === null ? "—" : (summary?.active ?? list.filter((c) => c.status === "active").length)}</strong>
        </article>
        <article className="live-stat-card is-ink">
          <div className="live-stat-head">
            <span>Verified</span>
            <CheckCircle2 size={16} aria-hidden="true" />
          </div>
          <strong>{customers === null ? "—" : (summary?.verified ?? list.filter((c) => c.is_verified).length)}</strong>
        </article>
        <article className="live-stat-card is-amber">
          <div className="live-stat-head">
            <span>Net collected</span>
            <DollarSign size={16} aria-hidden="true" />
          </div>
          <strong>
            {customers === null
              ? "—"
              : money(summary?.collected ?? list.reduce((sum, c) => sum + Number(c.stats?.net_collected || 0), 0))}
          </strong>
        </article>
      </div>

      <div>
        <div>
          <div className="live-section-head">
            <div>
              <h2>Customers</h2>
              <p>All registered customer accounts with aggregated booking and payment stats.</p>
            </div>
            <div className="live-header-actions">
              <span className="live-count-pill">{pagination?.total ?? list.length} users</span>
              <div className="live-chart-switch" role="group" aria-label="Users layout">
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
          </div>

          <div className="live-card live-filter-bar">
            <div className="live-filters">
              <label>
                Status
                <select
                  value={statusFilter}
                  onChange={(e) => { setPage(1); setStatusFilter(e.target.value as "" | UserStatus); }}
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
              <label>
                Verified
                <select
                  value={verifiedFilter}
                  onChange={(e) => { setPage(1); setVerifiedFilter(e.target.value as "" | "true" | "false"); }}
                >
                  <option value="">All</option>
                  <option value="true">Verified</option>
                  <option value="false">Unverified</option>
                </select>
              </label>
              <label>
                Sort by
                <select
                  value={sortBy}
                  onChange={(e) => { setPage(1); setSortBy(e.target.value); }}
                >
                  <option value="created_at">Newest joined</option>
                  <option value="email">Email</option>
                  <option value="bookings_count">Bookings count</option>
                  <option value="total_booked_value">Booked value</option>
                  <option value="net_collected">Net collected</option>
                  <option value="last_booking_date">Last booking</option>
                </select>
              </label>
              <label>
                Order
                <select
                  value={sortOrder}
                  onChange={(e) => { setPage(1); setSortOrder(e.target.value as "asc" | "desc"); }}
                >
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                </select>
              </label>
              <label className="live-search-label">
                Search email
                <span className="live-search-wrap">
                  <Search size={15} aria-hidden="true" />
                  <input
                    placeholder="Search customer email…"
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
              </label>
              {hasFilters && (
                <div className="live-filter-actions">
                  <button
                    type="button"
                    className="live-secondary"
                    onClick={() => {
                      setPage(1);
                      setQuery("");
                      setStatusFilter("");
                      setVerifiedFilter("");
                    }}
                  >
                    Reset
                  </button>
                </div>
              )}
            </div>
          </div>

          {customers === null && !error ? (
            <div className="live-card">
              <p className="live-muted" role="status">Loading customers…</p>
            </div>
          ) : list.length === 0 ? (
            <p className="live-empty">No customers match your filters.</p>
          ) : viewMode === "table" ? (
            <div className="live-card live-table-card">
              <div className="live-table-wrap">
                <table className="live-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Verified</th>
                      <th>Status</th>
                      <th className="is-num">Bookings</th>
                      <th className="is-num">Hours</th>
                      <th className="is-num">Booked / Paid</th>
                      <th className="live-table-action">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((c) => {
                      const initials = c.email.slice(0, 2).toUpperCase();
                      const statusTone =
                        c.status === "active"
                          ? "confirmed"
                          : c.status === "suspended"
                            ? "pending"
                            : "cancelled";
                      return (
                        <tr key={c.id} className={selected?.id === c.id ? "is-selected" : undefined}>
                          <td>
                            <div className="live-table-user">
                              <span className="live-table-avatar" aria-hidden="true">
                                {initials}
                              </span>
                              <div style={{ minWidth: 0 }}>
                                <strong className="live-table-email" title={c.email}>
                                  {c.email}
                                </strong>
                                <small className="live-table-sub">
                                  User #{c.id}
                                  {c.stats?.last_booking_date ? ` · Last ${c.stats.last_booking_date}` : ""}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            {c.is_verified ? (
                              <span title="Verified" aria-label="Verified" style={{ display: "inline-flex", color: "#178259" }}>
                                <CheckCircle2 size={18} aria-hidden="true" />
                              </span>
                            ) : (
                              <span title="Unverified" aria-label="Unverified" style={{ color: "#9aa8a6", fontWeight: 600 }}>
                                —
                              </span>
                            )}
                          </td>
                          <td>
                            <select
                              className={"live-table-select " + statusTone}
                              aria-label={`Status for ${c.email}`}
                              disabled={busy}
                              value={c.status}
                              onChange={(e) => void applyStatus(c.id, e.target.value as UserStatus)}
                            >
                              <option value="active">Active</option>
                              <option value="suspended">Suspended</option>
                            </select>
                          </td>
                          <td className="is-num">
                            <strong>{c.stats?.bookings_count ?? 0}</strong>
                            <small className="live-table-sub">
                              {c.stats?.active_bookings ?? 0} act · {c.stats?.completed_bookings ?? 0} done · {c.stats?.cancelled_bookings ?? 0} canc
                            </small>
                          </td>
                          <td className="is-num">{c.stats?.total_hours ?? 0}h</td>
                          <td className="is-num">
                            <strong>{money(c.stats?.total_booked_value)}</strong>
                            <small className="live-table-sub">Paid {money(c.stats?.net_collected)}</small>
                          </td>
                          <td className="live-table-action">
                            <div className="live-table-actions">
                              <button
                                type="button"
                                className="live-secondary live-table-btn"
                                onClick={() => void openDetail(c.id)}
                              >
                                {selected?.id === c.id ? "Selected" : "View"}
                              </button>
                              <button
                                type="button"
                                className="live-secondary live-table-btn live-danger-btn"
                                disabled={busy}
                                onClick={() => void deleteUser(c.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="live-booking-grid">
              {list.map((c) => {
                const initials = c.email.slice(0, 2).toUpperCase();
                return (
                  <article className={`live-card live-booking-grid-card${selected?.id === c.id ? " is-selected" : ""}`} key={c.id}>
                    <div className="live-card-heading">
                      <div className="live-item-lead">
                        <span className="live-user-avatar" aria-hidden="true">
                          {initials}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <h3 className="live-grid-email" title={c.email}>{c.email}</h3>
                          <span className="live-code-pill">User #{c.id}</span>
                          {c.is_verified ? (
                            <span title="Verified" aria-label="Verified" style={{ display: "inline-flex", alignItems: "center", verticalAlign: "middle", marginLeft: 6, color: "#178259" }}>
                              <CheckCircle2 size={15} aria-hidden="true" />
                            </span>
                          ) : (
                            <span title="Unverified" aria-label="Unverified" style={{ marginLeft: 6, fontSize: 11, color: "#8a5612" }}>
                              Unverified
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={
                          "live-status " +
                          (c.status === "active"
                            ? "confirmed"
                            : c.status === "suspended"
                              ? "pending"
                              : "cancelled")
                        }
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="live-meta-row">
                      <span>{c.stats?.bookings_count ?? 0} bookings</span>
                      <span>{c.stats?.total_hours ?? 0}h</span>
                      <strong>{money(c.stats?.total_booked_value)}</strong>
                    </div>
                    <div className="live-kpi-meta">
                      <span>Active <b>{c.stats?.active_bookings ?? 0}</b></span>
                      <span>Done <b>{c.stats?.completed_bookings ?? 0}</b></span>
                      <span>Cancelled <b>{c.stats?.cancelled_bookings ?? 0}</b></span>
                      <span>Paid <b>{money(c.stats?.net_collected)}</b></span>
                    </div>
                    <div className="live-card-actions">
                      <button
                        type="button"
                        className="live-secondary live-table-btn"
                        onClick={() => void openDetail(c.id)}
                      >
                        {selected?.id === c.id ? "Selected" : "View"}
                      </button>
                      <select
                        className={
                          "live-table-select " +
                          (c.status === "active"
                            ? "confirmed"
                            : c.status === "suspended"
                              ? "pending"
                              : "cancelled")
                        }
                        aria-label={`Status for ${c.email}`}
                        disabled={busy}
                        value={c.status}
                        onChange={(e) => void applyStatus(c.id, e.target.value as UserStatus)}
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                      <button
                        type="button"
                        className="live-link danger"
                        style={{ marginLeft: "auto" }}
                        disabled={busy}
                        onClick={() => void deleteUser(c.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {pagination && pagination.total > 0 && (
            <div className="live-pagination" role="navigation" aria-label="Users pagination">
              <span className="live-muted">
                Page <strong>{pagination.page}</strong> of <strong>{pagination.total_pages}</strong> · {pagination.total} total
              </span>
              <div className="live-pagination-actions">
                <button
                  type="button"
                  className="live-secondary live-table-btn"
                  disabled={busy || !pagination.has_prev}
                  onClick={() => setPage(pagination.page - 1)}
                >
                  ‹ Previous
                </button>
                <button
                  type="button"
                  className="live-secondary live-table-btn"
                  disabled={busy || !pagination.has_next}
                  onClick={() => setPage(pagination.page + 1)}
                >
                  Next ›
                </button>
              </div>
            </div>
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
          <div className="live-modal-card" role="dialog" aria-modal="true" aria-label="Customer details">
            <div className="live-card-heading">
              <div>
                <span className="live-code-pill">User #{selected.id}</span>
                <h2 style={{ wordBreak: "break-word" }}>{selected.email}</h2>
              </div>
              <button
                type="button"
                className="live-icon-close"
                aria-label="Close customer details"
                onClick={() => setSelected(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="live-detail-grid">
              <div>
                <span>Status</span>
                <strong style={{ textTransform: "capitalize" }}>{selected.status}</strong>
              </div>
              <div>
                <span>Verification</span>
                <strong>{selected.is_verified ? "Verified" : "Unverified"}</strong>
              </div>
              {selected.created_at && (
                <div className="is-full">
                  <span>Joined</span>
                  <strong>{String(selected.created_at).replace("T", " ").slice(0, 16)}</strong>
                </div>
              )}
              <div>
                <span>Bookings</span>
                <strong>{selected.stats?.bookings_count ?? 0} ({selected.stats?.total_hours ?? 0}h)</strong>
                <small className="live-detail-sub">
                  {selected.stats?.active_bookings ?? 0} active · {selected.stats?.completed_bookings ?? 0} done · {selected.stats?.cancelled_bookings ?? 0} cancelled
                </small>
              </div>
              <div>
                <span>Total refunded</span>
                <strong>{money(selected.stats?.total_refunded)}</strong>
              </div>
              <div>
                <span>Earned value</span>
                <strong>{money(selected.stats?.earned_value)}</strong>
              </div>
              <div>
                <span>Upcoming booked</span>
                <strong>{money(selected.stats?.upcoming_booked_value)}</strong>
              </div>
              <div>
                <span>Total paid</span>
                <strong>{money(selected.stats?.total_paid)}</strong>
              </div>
              <div>
                <span>Net collected</span>
                <strong>{money(selected.stats?.net_collected)}</strong>
              </div>
              <div>
                <span>First booking</span>
                <strong>{selected.stats?.first_booking_date || "—"}</strong>
              </div>
              <div>
                <span>Last booking</span>
                <strong>{selected.stats?.last_booking_date || "—"}</strong>
              </div>
            </div>

            {selected.recent_bookings && selected.recent_bookings.length > 0 && (
              <div className="live-subpanel">
                <h3>Recent bookings ({selected.recent_bookings.length})</h3>
                <ul className="live-history-list">
                  {selected.recent_bookings.map((b) => (
                    <li key={b.id}>
                      <strong>{b.booking_code} · {b.room_name}</strong>
                      <small className="live-muted">
                        {String(b.booking_date).slice(0, 10)} {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)} · {b.status} · {money(b.total_price)}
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
    </section>
  );
}
