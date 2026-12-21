import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, RefreshCw, Search, ShieldAlert, Table2, UserCheck, X } from "lucide-react";
import { api, message } from "../utils/api";
import { useAppDialog } from "../components/AppDialog";
import "./LiveAdmin.css";

type UserStatus = "active" | "suspended" | "archived";
type Customer = {
  user_id: number;
  email: string;
  status: string;
  bookings_count: number;
  total_hours: number;
  total_spent: number;
};

export default function AdminUsers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { ask, view } = useAppDialog();

  async function loadCustomers() {
    try {
      const res = await api.get("/admin/dashboard/analytics");
      setCustomers(res.data?.data?.top_customers || []);
    } catch {
      // Non-blocking; manual actions still work.
    }
  }

  useEffect(() => {
    void loadCustomers();
  }, []);

  async function applyStatus(id: number, nextStatus: UserStatus) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await api.patch(`/admin/users/${id}/flag`, { status: nextStatus });
      const updated = res.data?.data;
      setNotice(
        `User #${id} (${updated?.email || "account"}) marked as ${updated?.status || nextStatus}.`,
      );
      await loadCustomers();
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
      await api.delete(`/admin/users/${id}`);
      setNotice(`User #${id} deleted successfully.`);
      await loadCustomers();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.email.toLowerCase().includes(q) || String(c.user_id).includes(q),
    );
  }, [customers, query]);

  return (
    <section className="live-admin page-width">
      {view}
      <header className="live-header">
        <div>
          <p className="live-eyebrow">THE BAND BOOTH / ADMIN</p>
          <h1>Users</h1>
          <p>Review active customers and flag, suspend, archive, or remove accounts.</p>
        </div>
        <div className="live-header-actions">
          <button
            type="button"
            className="live-secondary"
            disabled={busy}
            onClick={() => void loadCustomers()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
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

      <div>
        <div className="live-section-head">
          <div>
            <h2>Known customers</h2>
            <p>Loaded from dashboard analytics. Activate, suspend, archive, or remove accounts.</p>
          </div>
            <div className="live-header-actions">
              <span className="live-count-pill">{filteredCustomers.length} users</span>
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
            <div className="live-filters live-users-filter">
              <label className="live-search-label">
                Search customers
                <span className="live-search-wrap">
                  <Search size={15} aria-hidden="true" />
                  <input
                    placeholder="Filter by email or user ID"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      type="button"
                      className="live-search-clear"
                      aria-label="Clear search"
                      onClick={() => setQuery("")}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </label>
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <p className="live-empty">
              {customers.length === 0 ? "No customer analytics yet." : "No customers match your search."}
            </p>
          ) : viewMode === "table" ? (
            <div className="live-card live-table-card">
              <div className="live-table-wrap">
                <table className="live-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Status</th>
                      <th className="is-num">Bookings</th>
                      <th className="is-num">Hours</th>
                      <th className="is-num">Spent</th>
                      <th className="live-table-action">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((c) => {
                      const initials = c.email.slice(0, 2).toUpperCase();
                      const statusTone =
                        c.status === "active"
                          ? "confirmed"
                          : c.status === "suspended"
                            ? "pending"
                            : "cancelled";
                      return (
                        <tr key={c.user_id}>
                          <td>
                            <div className="live-table-user">
                              <span className="live-table-avatar" aria-hidden="true">
                                {initials}
                              </span>
                              <div style={{ minWidth: 0 }}>
                                <strong className="live-table-email" title={c.email}>
                                  {c.email}
                                </strong>
                                <small className="live-table-sub">User #{c.user_id}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <select
                              className={"live-table-select " + statusTone}
                              aria-label={`Status for ${c.email}`}
                              disabled={busy}
                              value={c.status}
                              onChange={(e) => void applyStatus(c.user_id, e.target.value as UserStatus)}
                            >
                              <option value="active">Active</option>
                              <option value="suspended">Suspended</option>
                              <option value="archived">Archived</option>
                            </select>
                          </td>
                          <td className="is-num">{c.bookings_count}</td>
                          <td className="is-num">{c.total_hours}h</td>
                          <td className="is-num">
                            <strong>${Number(c.total_spent).toFixed(2)}</strong>
                          </td>
                          <td className="live-table-action">
                            <button
                              type="button"
                              className="live-secondary live-table-btn live-danger-btn"
                              disabled={busy}
                              onClick={() => void deleteUser(c.user_id)}
                            >
                              Delete
                            </button>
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
              {filteredCustomers.map((c) => {
                const initials = c.email.slice(0, 2).toUpperCase();
                return (
                  <article className="live-card live-booking-grid-card" key={c.user_id}>
                    <div className="live-card-heading">
                      <div className="live-item-lead">
                        <span className="live-user-avatar" aria-hidden="true">
                          {initials}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <h3 className="live-grid-email" title={c.email}>{c.email}</h3>
                          <span className="live-code-pill">User #{c.user_id}</span>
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
                      <span>{c.bookings_count} booking{c.bookings_count === 1 ? "" : "s"}</span>
                      <span>{c.total_hours}h</span>
                      <strong>${Number(c.total_spent).toFixed(2)}</strong>
                    </div>
                    <div className="live-card-actions">
                      <button
                        type="button"
                        className="live-secondary live-table-btn"
                        disabled={busy || c.status === "active"}
                        onClick={() => void applyStatus(c.user_id, "active")}
                      >
                        <UserCheck size={13} aria-hidden="true" />
                        Activate
                      </button>
                      <button
                        type="button"
                        className="live-secondary live-table-btn"
                        disabled={busy || c.status === "suspended"}
                        onClick={() => void applyStatus(c.user_id, "suspended")}
                      >
                        <ShieldAlert size={13} aria-hidden="true" />
                        Suspend
                      </button>
                      <button
                        type="button"
                        className="live-secondary live-table-btn"
                        disabled={busy || c.status === "archived"}
                        onClick={() => void applyStatus(c.user_id, "archived")}
                      >
                        Archive
                      </button>
                      <button
                        type="button"
                        className="live-link danger"
                        style={{ marginLeft: "auto" }}
                        disabled={busy}
                        onClick={() => void deleteUser(c.user_id)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      </div>
    </section>
  );
}
