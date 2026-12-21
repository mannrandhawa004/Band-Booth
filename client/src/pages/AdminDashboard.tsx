import { useEffect, useId, useState } from "react";
import {
  Activity,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  DollarSign,
  DoorOpen,
  Music2,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, message } from "../utils/api";
import "./LiveAdmin.css";

type Overview = {
  studio_clock: { date: string; current_hour: number; current_time: string };
  bookings: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    today_active: number;
    upcoming: number;
    total_hours_booked: number;
    cancellation_rate_percent: number;
  };
  revenue: { total: number; today: number; this_month: number };
  users: { total: number; active: number; suspended: number; archived: number; verified: number };
  rooms: { total: number; active: number; maintenance: number; inactive: number };
  instruments: {
    total_types: number;
    active_types: number;
    total_units: number;
    maintenance_units: number;
    usable_units: number;
    out_of_stock_types: number;
  };
  live_today: {
    active_now: Array<Record<string, unknown>>;
    upcoming_today: Array<Record<string, unknown>>;
  };
  recent_bookings: Array<{
    id: number;
    booking_code: string;
    user_email?: string;
    room_name: string;
    booking_date: string;
    start_time: string;
    end_time: string;
    status: string;
    total_price: number | string;
  }>;
};

type Analytics = {
  range: { from_date: string; to_date: string; room_id: number | null };
  totals: { bookings_count: number; hours_booked: number; revenue: number };
  daily_trend: Array<{
    date: string;
    bookings_count: number;
    cancelled_count: number;
    hours_booked: number;
    revenue: number;
  }>;
  room_performance: Array<{
    room_id: number;
    room_name: string;
    status: string;
    bookings_count: number;
    hours_booked: number;
    revenue: number;
    bookings_share_percent: number;
    revenue_share_percent: number;
  }>;
  day_vs_night_split: Array<{
    key: string;
    label: string;
    bookings_count: number;
    hours_booked: number;
    revenue: number;
    share_percent: number;
  }>;
  peak_hours: Array<{ hour: number; label: string; bookings_count: number }>;
  top_instruments: Array<{
    instrument_id: number;
    name: string;
    category: string;
    total_quantity: number;
    maintenance_quantity: number;
    bookings_count: number;
    total_units_booked: number;
  }>;
  top_customers: Array<{
    user_id: number;
    email: string;
    status: string;
    bookings_count: number;
    total_hours: number;
    total_spent: number;
  }>;
};

const money = (value: number | string) => `$${Number(value || 0).toFixed(2)}`;
const shortDay = (iso: string) => {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(parts[2])} ${months[Number(parts[1]) - 1] || parts[1]}`;
};

function roomColor(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("purple")) return "#8a739e";
  if (lower.includes("aqua")) return "#568f8b";
  if (lower.includes("pink")) return "#bf7e8f";
  if (lower.includes("blue")) return "#587da6";
  if (lower.includes("green")) return "#6b8363";
  return "#00b3c6";
}

type TooltipPayload = {
  value?: number | string;
  name?: string;
  color?: string;
  payload?: Record<string, unknown>;
};

function DashTooltip({
  active,
  payload,
  label,
  format = String,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
  format?: (val: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const val = Number(item.value ?? 0);
  const title =
    (item.payload?.fullLabel as string) ||
    (item.payload?.room_name as string) ||
    (item.payload?.label as string) ||
    label ||
    item.name ||
    "";
  const extra = item.payload?.extra as string | undefined;

  return (
    <div className="live-chart-tooltip">
      <div className="live-chart-tooltip-title">{title}</div>
      <strong>{format(val)}</strong>
      {extra && <div className="live-chart-tooltip-sub">{extra}</div>}
    </div>
  );
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [trendMetric, setTrendMetric] = useState<"revenue" | "bookings_count">("revenue");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const gradientId = useId();

  function defaultRange() {
    const now = new Date();
    const from = new Date(now); from.setDate(from.getDate() - 7);
    const to = new Date(now); to.setDate(to.getDate() + 22);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    return { from_date: fmt(from), to_date: fmt(to) };
  }

  async function load(next?: { from_date?: string; to_date?: string }) {
    setLoading(true);
    setError("");
    try {
      const params: Record<string, string> = {};
      const from = next?.from_date ?? fromDate;
      const to = next?.to_date ?? toDate;
      if (from) params.from_date = from;
      if (to) params.to_date = to;
      const [overviewRes, analyticsRes] = await Promise.all([
        api.get("/admin/dashboard/overview"),
        api.get("/admin/dashboard/analytics", { params }),
      ]);
      setOverview(overviewRes.data.data);
      setAnalytics(analyticsRes.data.data);
      const range = analyticsRes.data.data?.range;
      if (range?.from_date) setFromDate(range.from_date);
      if (range?.to_date) setToDate(range.to_date);
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const d = defaultRange();
    setFromDate(d.from_date);
    setToDate(d.to_date);
    void load(d);
  }, []);

  const trendData = (analytics?.daily_trend || []).map((d) => ({
    ...d,
    tick: shortDay(d.date),
    fullLabel: d.date,
    extra:
      trendMetric === "revenue"
        ? `${d.bookings_count} booking${d.bookings_count === 1 ? "" : "s"} · ${d.hours_booked}h`
        : `${money(d.revenue)} · ${d.hours_booked}h`,
  }));

  const roomData = (analytics?.room_performance || []).map((r) => ({
    ...r,
    shortName: r.room_name.replace(" Room", ""),
    color: roomColor(r.room_name),
    extra: `${r.bookings_count} bookings · ${r.revenue_share_percent}% share`,
  }));

  const splitColors = ["#00b3c6", "#1b3030", "#6b8363"];
  const splitData = (analytics?.day_vs_night_split || []).map((s, idx) => ({
    ...s,
    color: splitColors[idx % splitColors.length],
    extra: `${money(s.revenue)} · ${s.share_percent}%`,
  }));
  const splitTotal = splitData.reduce((sum, s) => sum + s.bookings_count, 0);

  const peakData = (analytics?.peak_hours || []).map((h) => ({
    ...h,
    extra: `${h.bookings_count} booking${h.bookings_count === 1 ? "" : "s"}`,
  }));

  return (
    <section className="live-admin page-width">
      <header className="live-header">
        <div>
          <p className="live-eyebrow">THE BAND BOOTH / ADMIN</p>
          <h1>Dashboard</h1>
          <p>Studio performance, live schedule, and revenue analytics.</p>
        </div>
        <div className="live-header-actions">
          {overview && (
            <span className="live-clock-pill">
              <Clock3 size={14} aria-hidden="true" />
              {overview.studio_clock.date} · {overview.studio_clock.current_time} (Melbourne)
            </span>
          )}
          <button
            type="button"
            className="live-secondary"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      {error && (
        <p className="live-feedback error" role="alert">
          {error}
        </p>
      )}
      {loading && !overview && (
        <div className="live-card">
          <p role="status" className="live-muted">
            Loading dashboard…
          </p>
        </div>
      )}

      {overview && (
        <>
          <div className="live-section-head">
            <div>
              <h2>Overview</h2>
              <p>Live snapshot across revenue, bookings, accounts, rooms, and gear.</p>
            </div>
          </div>

          <div className="live-dash-kpis">
            <article className="live-stat-card is-cyan">
              <div className="live-stat-head">
                <span>Revenue (total)</span>
                <DollarSign size={16} aria-hidden="true" />
              </div>
              <strong>{money(overview.revenue.total)} AUD</strong>
              <small className="live-stat-sub">
                Today: {money(overview.revenue.today)} · Month: {money(overview.revenue.this_month)}
              </small>
            </article>

            <article className="live-stat-card is-ink">
              <div className="live-stat-head">
                <span>Bookings</span>
                <CalendarDays size={16} aria-hidden="true" />
              </div>
              <strong>{overview.bookings.total}</strong>
              <small className="live-stat-sub">
                Upcoming: {overview.bookings.upcoming} · Active today: {overview.bookings.today_active}
              </small>
            </article>

            <article className="live-stat-card is-green">
              <div className="live-stat-head">
                <span>Booking status</span>
                <CheckCircle2 size={16} aria-hidden="true" />
              </div>
              <strong>{overview.bookings.confirmed} confirmed</strong>
              <small className="live-stat-sub">
                Pending {overview.bookings.pending} · Completed {overview.bookings.completed} · Cancelled {overview.bookings.cancelled}
              </small>
            </article>

            <article className="live-stat-card is-cyan">
              <div className="live-stat-head">
                <span>Users</span>
                <Users size={16} aria-hidden="true" />
              </div>
              <strong>{overview.users.total}</strong>
              <small className="live-stat-sub">
                Active {overview.users.active} · Suspended {overview.users.suspended} · Archived {overview.users.archived}
              </small>
            </article>

            <article className="live-stat-card is-green">
              <div className="live-stat-head">
                <span>Rooms</span>
                <DoorOpen size={16} aria-hidden="true" />
              </div>
              <strong>{overview.rooms.total}</strong>
              <small className="live-stat-sub">
                Active {overview.rooms.active} · Maintenance {overview.rooms.maintenance} · Inactive {overview.rooms.inactive}
              </small>
            </article>

            <article className="live-stat-card is-amber">
              <div className="live-stat-head">
                <span>Instruments</span>
                <Music2 size={16} aria-hidden="true" />
              </div>
              <strong>{overview.instruments.usable_units} usable</strong>
              <small className="live-stat-sub">
                {overview.instruments.total_types} types · {overview.instruments.maintenance_units} maintenance · {overview.instruments.out_of_stock_types} out of stock
              </small>
            </article>
          </div>

          <div className="live-columns" style={{ marginTop: 22 }}>
            <div>
              <div className="live-section-head">
                <div>
                  <h2>Recent bookings</h2>
                  <p>Latest reservations across all rooms</p>
                </div>
                <span className="live-count-pill">{overview.recent_bookings.length} shown</span>
              </div>
              {overview.recent_bookings.length === 0 ? (
                <p className="live-empty">No bookings yet.</p>
              ) : (
                <div className="live-list">
                  {overview.recent_bookings.map((b) => (
                    <article className="live-card" key={b.id}>
                      <div className="live-card-heading">
                        <div>
                          <span className="live-code-pill">{b.booking_code}</span>
                          <h3>{b.room_name}</h3>
                        </div>
                        <div className="live-heading-right">
                          <strong className="live-price">{money(b.total_price)}</strong>
                          <span className={"live-status " + b.status}>{b.status}</span>
                        </div>
                      </div>
                      <p className="live-muted" style={{ marginTop: 8 }}>
                        {b.user_email || "—"} · {String(b.booking_date).slice(0, 10)} · {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <aside className="live-panel">
              <div className="live-card-heading" style={{ marginBottom: 12 }}>
                <h2>Live today</h2>
                <Activity size={18} color="#00868b" aria-hidden="true" />
              </div>
              <div className="live-detail-grid" style={{ margin: "0 0 14px" }}>
                <div>
                  <span>Active now</span>
                  <strong>{overview.live_today.active_now.length}</strong>
                </div>
                <div>
                  <span>Upcoming today</span>
                  <strong>{overview.live_today.upcoming_today.length}</strong>
                </div>
              </div>
              {overview.live_today.active_now.length === 0 &&
                overview.live_today.upcoming_today.length === 0 && (
                  <p className="live-muted">No active or upcoming sessions remaining today.</p>
                )}
              {overview.live_today.active_now.length > 0 && (
                <div className="live-today-group">
                  <span className="live-code-pill">Active now</span>
                  {overview.live_today.active_now.map((b: Record<string, unknown>, i) => (
                    <p key={i} className="live-muted">
                      <strong>{String(b.room_name || "Room")}</strong> · {String(b.start_time || "").slice(0, 5)}–{String(b.end_time || "").slice(0, 5)} · {String(b.user_email || "")}
                    </p>
                  ))}
                </div>
              )}
              {overview.live_today.upcoming_today.length > 0 && (
                <div className="live-today-group">
                  <span className="live-code-pill">Upcoming</span>
                  {overview.live_today.upcoming_today.map((b: Record<string, unknown>, i) => (
                    <p key={i} className="live-muted">
                      <strong>{String(b.room_name || "Room")}</strong> · {String(b.start_time || "").slice(0, 5)}–{String(b.end_time || "").slice(0, 5)} · {String(b.user_email || "")}
                    </p>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </>
      )}

      <div className="live-section-head" style={{ marginTop: 32 }}>
        <div>
          <h2>Analytics</h2>
          <p>Revenue, occupancy, and customer trends for the selected date range.</p>
        </div>
        <span className="live-count-pill">
          <BarChart3 size={13} aria-hidden="true" />
          Range metrics
        </span>
      </div>

      <form
        className="live-card live-filter-bar"
        onSubmit={(e) => {
          e.preventDefault();
          void load({ from_date: fromDate, to_date: toDate });
        }}
      >
        <div className="live-filters live-analytics-filters">
          <label>
            From
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </label>
          <div className="live-filter-actions">
            <button className="live-primary" type="submit" disabled={loading}>
              {loading ? "Loading..." : "Apply range"}
            </button>
          </div>
        </div>
      </form>

      {analytics && (
        <>
          <div className="live-stats live-stats-3">
            <article className="live-stat-card is-cyan">
              <div className="live-stat-head">
                <span>Range revenue</span>
                <DollarSign size={16} aria-hidden="true" />
              </div>
              <strong>{money(analytics.totals.revenue)} AUD</strong>
            </article>
            <article className="live-stat-card is-green">
              <div className="live-stat-head">
                <span>Bookings</span>
                <CalendarDays size={16} aria-hidden="true" />
              </div>
              <strong>{analytics.totals.bookings_count}</strong>
            </article>
            <article className="live-stat-card is-ink">
              <div className="live-stat-head">
                <span>Hours booked</span>
                <Clock3 size={16} aria-hidden="true" />
              </div>
              <strong>{analytics.totals.hours_booked}h</strong>
            </article>
          </div>

          <div className="live-charts-grid">
            <section className="live-card live-chart-card live-chart-wide">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Daily trend</h3>
                  <p className="live-muted">{trendData.length} days in range</p>
                </div>
                <div className="live-chart-switch" role="group" aria-label="Trend metric">
                  <button
                    type="button"
                    aria-pressed={trendMetric === "revenue"}
                    onClick={() => setTrendMetric("revenue")}
                  >
                    Revenue
                  </button>
                  <button
                    type="button"
                    aria-pressed={trendMetric === "bookings_count"}
                    onClick={() => setTrendMetric("bookings_count")}
                  >
                    Bookings
                  </button>
                </div>
              </div>
              {trendData.length === 0 ? (
                <p className="live-empty">No data in this range.</p>
              ) : (
                <ResponsiveContainer width="100%" height={240} minWidth={0}>
                  <AreaChart data={trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00b3c6" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#00b3c6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#dce7e4" />
                    <XAxis
                      dataKey="tick"
                      minTickGap={22}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#5d6f6d", fontSize: 11 }}
                    />
                    <YAxis
                      width={56}
                      tickFormatter={trendMetric === "revenue" ? (v) => `$${v}` : String}
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#5d6f6d", fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ stroke: "#00868b", strokeWidth: 1, strokeDasharray: "4 4" }}
                      content={
                        <DashTooltip
                          format={trendMetric === "revenue" ? (v) => money(v) : (v) => `${v} bookings`}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={trendMetric}
                      stroke="#00868b"
                      strokeWidth={2.5}
                      fill={`url(#${gradientId})`}
                      dot={false}
                      activeDot={{ r: 5, fill: "#00b3c6", stroke: "#fff", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </section>

            <section className="live-card live-chart-card">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Room performance</h3>
                  <p className="live-muted">Revenue by rehearsal room</p>
                </div>
                <span className="live-count-pill">{roomData.length} rooms</span>
              </div>
              {roomData.length === 0 ? (
                <p className="live-empty">No room data.</p>
              ) : (
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                  <BarChart data={roomData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#dce7e4" />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `$${v}`}
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#5d6f6d", fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={62}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#1b3030", fontSize: 12, fontWeight: 600 }}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(220, 239, 235, 0.45)" }}
                      content={<DashTooltip format={(v) => money(v)} />}
                    />
                    <Bar
                      dataKey="revenue"
                      radius={[0, 6, 6, 0]}
                      barSize={18}
                      background={{ fill: "#f2f6f5", radius: 6 }}
                      isAnimationActive={false}
                    >
                      {roomData.map((entry) => (
                        <Cell key={entry.room_id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </section>

            <section className="live-card live-chart-card">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Day vs night / weekend</h3>
                  <p className="live-muted">Session timing breakdown</p>
                </div>
                <span className="live-count-pill">{splitTotal} bookings</span>
              </div>
              {splitData.length === 0 ? (
                <p className="live-empty">No session split data.</p>
              ) : (
                <div className="live-donut-grid">
                  <div className="live-donut-box">
                    <ResponsiveContainer width="100%" height={180} minWidth={0}>
                      <PieChart>
                        <Tooltip content={<DashTooltip format={(v) => `${v} bookings`} />} />
                        <Pie
                          data={splitData}
                          dataKey="bookings_count"
                          nameKey="label"
                          innerRadius={48}
                          outerRadius={74}
                          paddingAngle={3}
                          strokeWidth={0}
                          isAnimationActive={false}
                        >
                          {splitData.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="live-donut-center" aria-hidden="true">
                      <strong>{splitTotal}</strong>
                      <span>total</span>
                    </div>
                  </div>
                  <ul className="live-donut-legend">
                    {splitData.map((s) => (
                      <li key={s.key}>
                        <span className="live-dot" style={{ background: s.color }} aria-hidden="true" />
                        <div>
                          <strong>{s.label}</strong>
                          <small>
                            {money(s.revenue)} · {s.share_percent}%
                          </small>
                        </div>
                        <b>{s.bookings_count}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="live-card live-chart-card">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Peak hours</h3>
                  <p className="live-muted">Bookings by start hour</p>
                </div>
              </div>
              {peakData.length === 0 ? (
                <p className="live-empty">No peak-hour data.</p>
              ) : (
                <ResponsiveContainer width="100%" height={210} minWidth={0}>
                  <BarChart data={peakData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#dce7e4" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#5d6f6d", fontSize: 11 }}
                    />
                    <YAxis
                      width={36}
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#5d6f6d", fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(220, 239, 235, 0.45)" }}
                      content={<DashTooltip format={(v) => `${v} bookings`} />}
                    />
                    <Bar
                      dataKey="bookings_count"
                      fill="#00868b"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </section>

            <section className="live-card live-chart-card">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Top instruments &amp; customers</h3>
                  <p className="live-muted">Most booked gear and highest-value accounts</p>
                </div>
              </div>
              <div className="live-top-lists">
                <div>
                  <span className="live-code-pill">Top instruments</span>
                  {analytics.top_instruments.length === 0 ? (
                    <p className="live-muted">No instrument bookings yet.</p>
                  ) : (
                    <ul className="live-rank-list">
                      {analytics.top_instruments.slice(0, 5).map((i, idx) => (
                        <li key={i.instrument_id}>
                          <span className="live-rank-num">{idx + 1}</span>
                          <strong>{i.name}</strong>
                          <span>{i.total_units_booked} units</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <span className="live-code-pill">Top customers</span>
                  {analytics.top_customers.length === 0 ? (
                    <p className="live-muted">No customer bookings yet.</p>
                  ) : (
                    <ul className="live-rank-list">
                      {analytics.top_customers.slice(0, 5).map((c, idx) => (
                        <li key={c.user_id}>
                          <span className="live-rank-num">{idx + 1}</span>
                          <strong title={c.email}>{c.email}</strong>
                          <span>{money(c.total_spent)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </section>
  );
}
