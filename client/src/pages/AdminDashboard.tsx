import { useEffect, useId, useMemo, useState } from "react";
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
  Settings2,
  Users,
  X,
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
import { api, getAll, message } from "../utils/api";
import { bookingsApi } from "../api/bookings";
import { roomsApi } from "../api/rooms";
import { settingsApi } from "../api/settings";
import "./LiveAdmin.css";

type Room = {
  id: number;
  name: string;
  status: string;
};

type AdminBooking = {
  id: number;
  booking_code: string;
  room_id: number;
  room_name: string;
  user_id?: number | null;
  user_email?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  booking_source?: string;
  payment_status?: string;
  paid_amount?: number;
  refunded_amount?: number;
  net_collected?: number;
  payment_method?: string | null;
  payment_notes?: string | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  room_price: number | string;
  instruments_price: number | string;
  total_price: number | string;
  status: string;
  notes?: string | null;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  created_at?: string;
  updated_at?: string;
  instruments?: Array<{ instrument_id: number; name: string; quantity: number; unit_price?: number }>;
};

type SettingsMap = Record<string, unknown> & {
  is_user_panel_visible?: boolean | string;
  is_fixed_hours?: boolean | string;
  fixed_booking_hours?: number | string;
  studio_timezone?: string;
  opening_hour?: number | string;
  closing_hour?: number | string;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const REVENUE_STATUSES = ["confirmed", "completed"];
const num = (value: number | string | null | undefined) => Number(value || 0);
const isRevenueStatus = (status: string) => REVENUE_STATUSES.includes(status);
const dateDayOfWeek = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Mon = 0
};
const asBool = (value: unknown) => value === true || value === "true" || value === 1 || value === "1";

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
    created_today?: number;
    total_hours_booked: number;
    cancellation_rate_percent: number;
  };
  revenue: {
    total: number;
    today: number;
    this_month: number;
    earned_value?: number;
    upcoming_booked_value?: number;
    collected_revenue?: number;
    refunded_total?: number;
  };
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
    user_email?: string | null;
    customer_name?: string | null;
    customer_email?: string | null;
    booking_source?: string;
    payment_status?: string;
    room_name: string;
    booking_date: string;
    start_time: string;
    end_time: string;
    status: string;
    total_price: number | string;
  }>;
  recent_activity?: Array<{
    id?: number;
    booking_id?: number;
    booking_code?: string;
    from_status?: string | null;
    to_status: string;
    changed_by_email?: string | null;
    changed_by_role?: string | null;
    reason?: string | null;
    created_at?: string;
  }>;
};

type OccupancyReport = {
  settings_window: { opening_hour: number; closing_hour: number; daily_open_hours: number };
  summary: {
    rooms_count: number;
    total_bookings: number;
    total_capacity_hours: number;
    total_booked_hours: number;
    in_window_booked_hours: number;
    overall_occupancy_percent: number;
  };
  per_room_occupancy: Array<{
    room_id: number;
    room_name: string;
    status: string;
    capacity_hours: number;
    booked_hours: number;
    in_window_hours?: number;
    occupancy_percent: number;
  }>;
  weekday_occupancy?: Array<{
    weekday: number;
    label: string;
    booked_hours: number;
    occupancy_percent: number;
  }>;
};

type CancellationReport = {
  summary: {
    total_bookings_in_range: number;
    total_cancelled: number;
    cancellation_rate_percent: number;
    cancelled_value_lost: number;
    cancelled_hours_lost: number;
    refunded_total: number;
  };
  by_actor: { user: number; admin: number; unknown: number };
  notice_window: { under_24h: number; between_24h_48h: number; over_48h: number; unknown: number };
  top_reasons: Array<{ reason: string; count: number }>;
};

type Analytics = {
  range: { from_date: string; to_date: string; room_id: number | null };
  totals: {
    bookings_count: number;
    hours_booked: number;
    revenue: number;
    earned_value?: number;
    upcoming_booked_value?: number;
    booked_value_total?: number;
    collected_revenue?: number;
    refunded_total?: number;
  };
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

const money = (value: number | string | null | undefined) => `$${Number(value || 0).toFixed(2)}`;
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

type TrendMetric = "revenue" | "bookings_count" | "cancelled_count" | "hours_booked";
type RoomMetric = "revenue" | "hours_booked" | "bookings_count";

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [occupancy, setOccupancy] = useState<OccupancyReport | null>(null);
  const [cancellations, setCancellations] = useState<CancellationReport | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [settingsMap, setSettingsMap] = useState<SettingsMap | null>(null);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("revenue");
  const [roomMetric, setRoomMetric] = useState<RoomMetric>("revenue");
  const [roomFilter, setRoomFilter] = useState("");
  const [bookingSource, setBookingSource] = useState("");
  const [pricingMode, setPricingMode] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const gradientId = useId();

  async function openBookingDetail(id: number) {
    setDetailLoading(true);
    setError("");
    try {
      const res = await bookingsApi.adminDetail(id);
      setSelectedBooking(res.data.data as AdminBooking);
    } catch (e) {
      setError(message(e));
    } finally {
      setDetailLoading(false);
    }
  }

  function defaultRange() {
    const tz = "Australia/Melbourne";
    let today: string;
    try {
      today = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      today = new Date().toISOString().slice(0, 10);
    }
    const shift = (days: number) => {
      const [y, m, d] = today.split("-").map(Number);
      return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
    };
    return { from_date: shift(-7), to_date: shift(22) };
  }

  async function load(next?: {
    from_date?: string;
    to_date?: string;
    room_id?: string;
    booking_source?: string;
    pricing_mode?: string;
  }) {
    setLoading(true);
    setError("");
    const from = next?.from_date ?? fromDate;
    const to = next?.to_date ?? toDate;
    const roomId = next?.room_id ?? roomFilter;
    const source = next?.booking_source ?? bookingSource;
    const mode = next?.pricing_mode ?? pricingMode;
    const baseParams: Record<string, string> = {};
    if (from) baseParams.from_date = from;
    if (to) baseParams.to_date = to;
    if (roomId) baseParams.room_id = roomId;
    const analyticsParams: Record<string, string> = { ...baseParams };
    if (source) analyticsParams.booking_source = source;
    if (mode) analyticsParams.pricing_mode = mode;
    try {
      const [overviewRes, analyticsRes, occRes, cancelRes, bookingRows] = await Promise.all([
        api.get("/admin/dashboard/overview"),
        api.get("/admin/dashboard/analytics", { params: analyticsParams }),
        api.get("/admin/dashboard/occupancy", { params: baseParams }).catch(() => null),
        api.get("/admin/dashboard/cancellations", { params: baseParams }).catch(() => null),
        getAll<AdminBooking>("/admin/bookings", baseParams),
      ]);
      setOverview(overviewRes.data.data);
      setAnalytics(analyticsRes.data.data);
      setOccupancy(occRes?.data?.data || null);
      setCancellations(cancelRes?.data?.data || null);
      setBookings(bookingRows);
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
    let live = true;
    roomsApi.adminList<Room>()
      .then((items) => { if (live) setRooms(items); })
      .catch(() => undefined);
    settingsApi.admin()
      .then((response) => {
        if (live) setSettingsMap((response.data.data?.map || {}) as SettingsMap);
      })
      .catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const studioToday = overview?.studio_clock.date || "";
  const timezone = settingsMap?.studio_timezone || "Australia/Melbourne";

  function presetRange(kind: "this_month" | "last_month" | "last_30") {
    let base = studioToday;
    if (!base) {
      try {
        base = new Intl.DateTimeFormat("en-CA", {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
      } catch {
        base = new Date().toISOString().slice(0, 10);
      }
    }
    const [y, m, d] = base.split("-").map(Number);
    const iso = (dt: Date) => dt.toISOString().slice(0, 10);
    if (kind === "this_month") {
      return {
        from_date: iso(new Date(Date.UTC(y, m - 1, 1))),
        to_date: iso(new Date(Date.UTC(y, m, 0))),
      };
    }
    if (kind === "last_month") {
      return {
        from_date: iso(new Date(Date.UTC(y, m - 2, 1))),
        to_date: iso(new Date(Date.UTC(y, m - 1, 0))),
      };
    }
    return {
      from_date: iso(new Date(Date.UTC(y, m - 1, d - 29))),
      to_date: base,
    };
  }

  function applyPreset(kind: "this_month" | "last_month" | "last_30") {
    const next = presetRange(kind);
    setFromDate(next.from_date);
    setToDate(next.to_date);
    void load({ ...next, room_id: roomFilter });
  }

  const presetRanges = {
    this_month: presetRange("this_month"),
    last_month: presetRange("last_month"),
    last_30: presetRange("last_30"),
  };
  const filteredBookings = useMemo(
    () => bookings.filter((b) =>
      (!fromDate || b.booking_date >= fromDate) &&
      (!toDate || b.booking_date <= toDate) &&
      (!roomFilter || String(b.room_id) === roomFilter),
    ),
    [bookings, fromDate, toDate, roomFilter],
  );
  const revenueBookings = useMemo(
    () => filteredBookings.filter((b) => isRevenueStatus(b.status)),
    [filteredBookings],
  );
  const realisedRevenue = revenueBookings
    .filter((b) => !studioToday || b.booking_date < studioToday)
    .reduce((sum, b) => sum + num(b.total_price), 0);
  const upcomingRevenue = revenueBookings
    .filter((b) => studioToday && b.booking_date >= studioToday)
    .reduce((sum, b) => sum + num(b.total_price), 0);
  const avgBookingValue = revenueBookings.length
    ? revenueBookings.reduce((sum, b) => sum + num(b.total_price), 0) / revenueBookings.length
    : 0;
  const avgDuration = revenueBookings.length
    ? revenueBookings.reduce((sum, b) => sum + num(b.duration_hours), 0) / revenueBookings.length
    : 0;
  const revenuePerHour = analytics?.totals.hours_booked
    ? analytics.totals.revenue / analytics.totals.hours_booked
    : 0;

  const cancellationStats = useMemo(() => {
    const cancelled = filteredBookings.filter((b) => b.status === "cancelled");
    const trendCancelled = (analytics?.daily_trend || []).reduce((sum, d) => sum + d.cancelled_count, 0);
    const outcomes = (analytics?.totals.bookings_count || 0) + trendCancelled;
    const reasons = new Map<string, number>();
    const leadDays: number[] = [];
    cancelled.forEach((b) => {
      const reason = String(b.cancellation_reason || "").trim();
      if (reason) reasons.set(reason, (reasons.get(reason) || 0) + 1);
      const createdDay = String(b.created_at || "").slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(createdDay)) {
        const lead = (Date.parse(`${b.booking_date}T00:00:00Z`) - Date.parse(`${createdDay}T00:00:00Z`)) / 86_400_000;
        if (lead >= 0) leadDays.push(lead);
      }
    });
    return {
      count: trendCancelled || cancelled.length,
      rate: outcomes ? Number(((trendCancelled / outcomes) * 100).toFixed(1)) : 0,
      lostRevenue: cancelled.reduce((sum, b) => sum + num(b.total_price), 0),
      byUser: cancelled.filter((b) => b.cancelled_by === "user").length,
      byAdmin: cancelled.filter((b) => b.cancelled_by === "admin").length,
      avgLeadDays: leadDays.length
        ? Number((leadDays.reduce((sum, d) => sum + d, 0) / leadDays.length).toFixed(1))
        : null,
      topReasons: Array.from(reasons.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
    };
  }, [filteredBookings, analytics]);

  const addOnStats = useMemo(() => {
    const total = revenueBookings.length;
    const withGear = revenueBookings.filter((b) => num(b.instruments_price) > 0 || (b.instruments?.length || 0) > 0);
    const gearRevenue = revenueBookings.reduce((sum, b) => sum + num(b.instruments_price), 0);
    const byInstrument = new Map<string, { units: number; revenue: number }>();
    revenueBookings.forEach((b) => {
      (b.instruments || []).forEach((item) => {
        const current = byInstrument.get(item.name) || { units: 0, revenue: 0 };
        byInstrument.set(item.name, {
          units: current.units + num(item.quantity),
          revenue: current.revenue + num(item.quantity) * num(item.unit_price),
        });
      });
    });
    return {
      total,
      withGear: withGear.length,
      attachRate: total ? Math.round((withGear.length / total) * 100) : 0,
      gearRevenue,
      share: analytics?.totals.revenue ? Math.round((gearRevenue / analytics.totals.revenue) * 100) : 0,
      top: Array.from(byInstrument.entries())
        .map(([name, value]) => ({ name, ...value }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5),
    };
  }, [revenueBookings, analytics?.totals.revenue]);

  const calendarDemand = useMemo(() => {
    const sorted = [...(analytics?.daily_trend || [])].sort((a, b) => a.date.localeCompare(b.date));
    const leadingEmpty = sorted.length > 0 ? dateDayOfWeek(sorted[0].date) : 0;
    const maxHours = Math.max(1, ...sorted.map((d) => num(d.hours_booked)));
    const totalHours = sorted.reduce((sum, d) => sum + num(d.hours_booked), 0);
    const totalBookings = sorted.reduce((sum, d) => sum + num(d.bookings_count), 0);
    return { sorted, leadingEmpty, maxHours, totalHours, totalBookings };
  }, [analytics?.daily_trend]);

  const trendMeta: Record<TrendMetric, { label: string; format: (v: number) => string; extra: (d: Analytics["daily_trend"][number]) => string }> = {
    revenue: {
      label: "Revenue",
      format: (v) => money(v),
      extra: (d) => `${d.bookings_count} booking${d.bookings_count === 1 ? "" : "s"} · ${d.cancelled_count} cancelled · ${d.hours_booked}h`,
    },
    bookings_count: {
      label: "Bookings",
      format: (v) => `${v} bookings`,
      extra: (d) => `${money(d.revenue)} · ${d.hours_booked}h`,
    },
    cancelled_count: {
      label: "Cancellations",
      format: (v) => `${v} cancelled`,
      extra: (d) => `${d.bookings_count} bookings kept · ${money(d.revenue)}`,
    },
    hours_booked: {
      label: "Hours",
      format: (v) => `${v} hours`,
      extra: (d) => `${d.bookings_count} bookings · ${money(d.revenue)}`,
    },
  };

  const roomMeta: Record<RoomMetric, { label: string; format: (v: number) => string }> = {
    revenue: { label: "Revenue", format: (v) => money(v) },
    hours_booked: { label: "Hours", format: (v) => `${v}h` },
    bookings_count: { label: "Bookings", format: (v) => `${v} bookings` },
  };

  const trendData = (analytics?.daily_trend || []).map((d) => ({
    ...d,
    tick: shortDay(d.date),
    fullLabel: d.date,
    extra: trendMeta[trendMetric].extra(d),
  }));

  const roomData = (analytics?.room_performance || []).map((r) => ({
    ...r,
    shortName: r.room_name.replace(" Room", ""),
    color: roomColor(r.room_name),
    extra: `${r.hours_booked}h · ${r.bookings_count} bookings · ${r.revenue_share_percent}% revenue · ${r.bookings_share_percent}% bookings · ${r.status}`,
  }));

  const splitColors = ["#00b3c6", "#1b3030", "#6b8363"];
  const splitData = (analytics?.day_vs_night_split || []).map((s, idx) => ({
    ...s,
    color: splitColors[idx % splitColors.length],
    extra: `${money(s.revenue)} · ${s.hours_booked}h · ${s.share_percent}%`,
  }));
  const splitTotal = splitData.reduce((sum, s) => sum + s.bookings_count, 0);

  const peakHourTotal = (analytics?.peak_hours || []).reduce((sum, h) => sum + h.bookings_count, 0);
  const peakData = (analytics?.peak_hours || []).map((h) => ({
    ...h,
    extra: `${h.bookings_count} booking-hour${h.bookings_count === 1 ? "" : "s"} · ${peakHourTotal ? Math.round((h.bookings_count / peakHourTotal) * 100) : 0}% of demand`,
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
              {overview.studio_clock.date} · {overview.studio_clock.current_time} ({timezone.split("/").pop()?.replace("_", " ") || "Studio time"})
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
                <span>Revenue (booked)</span>
                <DollarSign size={16} aria-hidden="true" />
              </div>
              <strong>{money(overview.revenue.total)} AUD</strong>
              <div className="live-kpi-meta">
                <span>Today <b>{money(overview.revenue.today)}</b></span>
                <span>Month <b>{money(overview.revenue.this_month)}</b></span>
                {overview.revenue.earned_value != null && (
                  <span>Earned <b>{money(overview.revenue.earned_value)}</b></span>
                )}
                {overview.revenue.collected_revenue != null && (
                  <span>Collected <b>{money(overview.revenue.collected_revenue)}</b></span>
                )}
                {overview.revenue.upcoming_booked_value != null && (
                  <span>Upcoming <b>{money(overview.revenue.upcoming_booked_value)}</b></span>
                )}
                {Number(overview.revenue.refunded_total || 0) > 0 && (
                  <span>Refunded <b>{money(overview.revenue.refunded_total)}</b></span>
                )}
              </div>
            </article>

            <article className="live-stat-card is-ink">
              <div className="live-stat-head">
                <span>Bookings</span>
                <CalendarDays size={16} aria-hidden="true" />
              </div>
              <strong>{overview.bookings.total}</strong>
              <div className="live-kpi-meta">
                <span>Upcoming <b>{overview.bookings.upcoming}</b></span>
                <span>Active today <b>{overview.bookings.today_active}</b></span>
                <span>Hours <b>{overview.bookings.total_hours_booked}h</b></span>
                {overview.bookings.created_today != null && (
                  <span>New today <b>{overview.bookings.created_today}</b></span>
                )}
              </div>
            </article>

            <article className="live-stat-card is-green">
              <div className="live-stat-head">
                <span>Booking status</span>
                <CheckCircle2 size={16} aria-hidden="true" />
              </div>
              <strong>{overview.bookings.confirmed} confirmed</strong>
              <small className="live-stat-sub">
                Pending {overview.bookings.pending} · Completed {overview.bookings.completed} · Cancelled {overview.bookings.cancelled} ({overview.bookings.cancellation_rate_percent}%)
              </small>
            </article>

            <article className="live-stat-card is-cyan">
              <div className="live-stat-head">
                <span>Users</span>
                <Users size={16} aria-hidden="true" />
              </div>
              <strong>{overview.users.total}</strong>
              <small className="live-stat-sub">
                Active {overview.users.active} · Verified {overview.users.verified} · Suspended {overview.users.suspended} · Archived {overview.users.archived}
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
                {overview.instruments.active_types}/{overview.instruments.total_types} active types · {overview.instruments.total_units} units · {overview.instruments.maintenance_units} in maintenance · {overview.instruments.out_of_stock_types} out of stock
              </small>
            </article>
          </div>

          <div className="live-columns live-overview-cols" style={{ marginTop: 22 }}>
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
                <div className="live-card live-table-card">
                  <div className="live-table-wrap">
                    <table className="live-table live-recent-table">
                      <thead>
                        <tr>
                          <th>Booking</th>
                          <th>Customer</th>
                          <th>Date &amp; time</th>
                          <th className="is-num">Total</th>
                          <th>Status</th>
                          <th className="live-table-action">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.recent_bookings.map((b) => (
                          <tr key={b.id} className={selectedBooking?.id === b.id ? "is-selected" : undefined}>
                            <td>
                              <strong>{b.room_name}</strong>
                              <small className="live-table-sub">
                                {b.booking_code}
                                {b.booking_source && b.booking_source !== "web" && (
                                  <span className="live-source-tag">
                                    {b.booking_source === "walk_in" ? "Walk-in" : "Admin"}
                                  </span>
                                )}
                              </small>
                            </td>
                            <td className="live-table-email" title={b.customer_name || b.user_email || b.customer_email || ""}>
                              <span>{b.customer_name || b.user_email || b.customer_email || "Walk-in"}</span>
                              {b.customer_name && (b.user_email || b.customer_email) && (
                                <small className="live-table-sub">{b.user_email || b.customer_email}</small>
                              )}
                            </td>
                            <td>
                              <strong>{String(b.booking_date).slice(0, 10)}</strong>
                              <small className="live-table-sub">
                                {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)}
                              </small>
                            </td>
                            <td className="is-num">
                              <strong>{money(b.total_price)}</strong>
                              {b.payment_status && (
                                <small className={`live-pay-tag is-${b.payment_status}`} style={{ marginLeft: "auto" }}>
                                  {b.payment_status.replace("_", " ")}
                                </small>
                              )}
                            </td>
                            <td><span className={"live-status " + b.status}>{b.status}</span></td>
                            <td className="live-table-action">
                              <button
                                type="button"
                                className="live-secondary live-table-btn"
                                disabled={detailLoading}
                                onClick={() => void openBookingDetail(b.id)}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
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
          void load({ from_date: fromDate, to_date: toDate, room_id: roomFilter });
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
          <label>
            Room
            <select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}>
              <option value="">All rooms</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}{room.status !== "active" ? ` (${room.status})` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Source
            <select value={bookingSource} onChange={(e) => setBookingSource(e.target.value)}>
              <option value="">All sources</option>
              <option value="web">Web</option>
              <option value="walk_in">Walk-in</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            Pricing
            <select value={pricingMode} onChange={(e) => setPricingMode(e.target.value)}>
              <option value="">All modes</option>
              <option value="flat_session">Flat session</option>
              <option value="hourly">Hourly</option>
            </select>
          </label>
        </div>
        <div className="live-filters-foot">
          <div className="live-preset-row" role="group" aria-label="Quick date presets">
            {(
              [
                ["this_month", "This month"],
                ["last_month", "Last month"],
                ["last_30", "Last 30 days"],
              ] as const
            ).map(([key, label]) => {
              const r = presetRanges[key];
              const active = fromDate === r.from_date && toDate === r.to_date;
              return (
                <button
                  key={key}
                  type="button"
                  className={`live-preset-btn${active ? " is-active" : ""}`}
                  aria-pressed={active}
                  disabled={loading}
                  onClick={() => applyPreset(key)}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button className="live-primary" type="submit" disabled={loading}>
            {loading ? "Loading..." : "Apply filters"}
          </button>
        </div>
      </form>

      {analytics && (
        <>
          <div className="live-stats">
            <article className="live-stat-card is-cyan">
              <div className="live-stat-head">
                <span>Range revenue</span>
                <DollarSign size={16} aria-hidden="true" />
              </div>
              <strong>{money(analytics.totals.revenue)} AUD</strong>
              <div className="live-kpi-meta">
                <span>Earned <b>{money(analytics.totals.earned_value ?? realisedRevenue)}</b></span>
                <span>Upcoming <b>{money(analytics.totals.upcoming_booked_value ?? upcomingRevenue)}</b></span>
                {analytics.totals.collected_revenue != null && (
                  <span>Collected <b>{money(analytics.totals.collected_revenue)}</b></span>
                )}
                {Number(analytics.totals.refunded_total || 0) > 0 && (
                  <span>Refunded <b>{money(analytics.totals.refunded_total)}</b></span>
                )}
              </div>
            </article>
            <article className="live-stat-card is-green">
              <div className="live-stat-head">
                <span>Bookings</span>
                <CalendarDays size={16} aria-hidden="true" />
              </div>
              <strong>{analytics.totals.bookings_count}</strong>
              <small className="live-stat-sub">
                {cancellationStats.count} cancelled ({cancellationStats.rate}%) · Avg {money(avgBookingValue)}
              </small>
            </article>
            <article className="live-stat-card is-ink">
              <div className="live-stat-head">
                <span>Hours booked</span>
                <Clock3 size={16} aria-hidden="true" />
              </div>
              <strong>{analytics.totals.hours_booked}h</strong>
              <small className="live-stat-sub">Avg {avgDuration.toFixed(1)}h per booking</small>
            </article>
            <article className="live-stat-card is-amber">
              <div className="live-stat-head">
                <span>Revenue / hour</span>
                <BarChart3 size={16} aria-hidden="true" />
              </div>
              <strong>{money(revenuePerHour)}</strong>
              <small className="live-stat-sub">
                Add-ons {money(addOnStats.gearRevenue)} ({addOnStats.share}% of range)
              </small>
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
                  {(Object.keys(trendMeta) as TrendMetric[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={trendMetric === key}
                      onClick={() => setTrendMetric(key)}
                    >
                      {trendMeta[key].label}
                    </button>
                  ))}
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
                      content={<DashTooltip format={trendMeta[trendMetric].format} />}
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

            <section className="live-card live-chart-card live-chart-wide">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Room performance</h3>
                  <p className="live-muted">Compare rooms by {roomMeta[roomMetric].label.toLowerCase()}</p>
                </div>
                <div className="live-chart-switch" role="group" aria-label="Room metric">
                  {(Object.keys(roomMeta) as RoomMetric[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={roomMetric === key}
                      onClick={() => setRoomMetric(key)}
                    >
                      {roomMeta[key].label}
                    </button>
                  ))}
                </div>
              </div>
              {roomData.length === 0 ? (
                <p className="live-empty">No room data.</p>
              ) : (
                <div className="live-room-perf-split">
                  <ResponsiveContainer width="100%" height={220} minWidth={0}>
                    <BarChart data={roomData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#dce7e4" />
                      <XAxis
                        type="number"
                        tickFormatter={roomMetric === "revenue" ? (v) => `$${v}` : String}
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
                        content={<DashTooltip format={roomMeta[roomMetric].format} />}
                      />
                      <Bar
                        dataKey={roomMetric}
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
                  <div className="live-table-wrap">
                    <table className="live-mini-table">
                      <thead>
                        <tr><th>Room</th><th>Status</th><th>Hours</th><th>Bookings</th><th>Revenue share</th></tr>
                      </thead>
                      <tbody>
                        {roomData.map((r) => (
                          <tr key={r.room_id}>
                            <td><strong>{r.room_name}</strong></td>
                            <td><span className={`live-status ${r.status}`}>{r.status}</span></td>
                            <td>{r.hours_booked}h</td>
                            <td>{r.bookings_count} ({r.bookings_share_percent}%)</td>
                            <td>{r.revenue_share_percent}% · {money(r.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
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
                            {money(s.revenue)} · {s.hours_booked}h · {s.share_percent}%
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

            <section className="live-card live-chart-card live-chart-wide">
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
                          <span className="live-rank-copy">
                            <strong>{i.name}</strong>
                            <small>{i.category || "other"} · {i.bookings_count} bookings · {i.total_quantity - i.maintenance_quantity} usable</small>
                          </span>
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
                          <span className="live-rank-copy">
                            <strong title={c.email}>{c.email}</strong>
                            <small>{c.status} · {c.bookings_count} bookings · {c.total_hours}h</small>
                          </span>
                          <span>{money(c.total_spent)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>

          <div className="live-section-head" style={{ marginTop: 32 }}>
            <div>
              <h2>Operational insights</h2>
              <p>Cancellations, add-on revenue, demand patterns and studio rules for the selected range.</p>
            </div>
          </div>

          <div className="live-charts-grid">
            <section className="live-card live-chart-card">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Cancellations</h3>
                  <p className="live-muted">Lost value, who cancelled, and lead time</p>
                </div>
                <span className="live-count-pill">{cancellationStats.count} ({cancellationStats.rate}%)</span>
              </div>
              <div className="live-detail-grid live-detail-grid-3">
                <div>
                  <span>Lost revenue</span>
                  <strong>{money(cancellationStats.lostRevenue)}</strong>
                </div>
                <div>
                  <span>By customer</span>
                  <strong>{cancellationStats.byUser}</strong>
                </div>
                <div>
                  <span>By admin</span>
                  <strong>{cancellationStats.byAdmin}</strong>
                </div>
              </div>
              {cancellationStats.avgLeadDays != null && (
                <p className="live-muted" style={{ marginTop: 10 }}>
                  Average notice: {cancellationStats.avgLeadDays} day{cancellationStats.avgLeadDays === 1 ? "" : "s"} before the session.
                </p>
              )}
              {cancellationStats.topReasons.length > 0 ? (
                <div className="live-breakdown-list" style={{ marginTop: 12 }}>
                  {cancellationStats.topReasons.map(([reason, count]) => (
                    <div className="live-breakdown-row" key={reason}>
                      <strong>{reason}</strong>
                      <small className="live-muted">{count} cancellation{count === 1 ? "" : "s"}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="live-empty">No cancellation reasons recorded in this range.</p>
              )}
            </section>

            <section className="live-card live-chart-card">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Instrument add-ons</h3>
                  <p className="live-muted">Attach rate and revenue from hired gear</p>
                </div>
                <span className="live-count-pill">{addOnStats.attachRate}% attach rate</span>
              </div>
              <div className="live-detail-grid live-detail-grid-3">
                <div>
                  <span>With instruments</span>
                  <strong>{addOnStats.withGear} / {addOnStats.total}</strong>
                </div>
                <div>
                  <span>Add-on revenue</span>
                  <strong>{money(addOnStats.gearRevenue)}</strong>
                </div>
                <div>
                  <span>Of range revenue</span>
                  <strong>{addOnStats.share}%</strong>
                </div>
              </div>
              {addOnStats.top.length > 0 ? (
                <div className="live-breakdown-list" style={{ marginTop: 12 }}>
                  {addOnStats.top.map((item) => (
                    <div className="live-breakdown-row" key={item.name}>
                      <strong>{item.name}</strong>
                      <small className="live-muted">{item.units} units · {money(item.revenue)}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="live-empty">No instrument add-ons in this range.</p>
              )}
            </section>

            <section className="live-card live-chart-card live-chart-wide">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Room demand by weekday</h3>
                  <p className="live-muted">Calendar heatmap of booked hours across Monday – Sunday</p>
                </div>
                <span className="live-count-pill">
                  {calendarDemand.totalHours}h · {calendarDemand.totalBookings} bookings
                </span>
              </div>
              {calendarDemand.sorted.length === 0 ? (
                <p className="live-empty">No calendar demand data in this range.</p>
              ) : (
                <>
                  <div className="live-cal-grid">
                    {WEEKDAYS.map((day) => (
                      <div key={day} className="live-cal-head">
                        {day}
                      </div>
                    ))}
                    {Array.from({ length: calendarDemand.leadingEmpty }).map((_, idx) => (
                      <div key={`empty-${idx}`} className="live-cal-cell is-empty" aria-hidden="true" />
                    ))}
                    {calendarDemand.sorted.map((d) => {
                      const hours = num(d.hours_booked);
                      const intensity = hours > 0 ? 0.12 + (hours / calendarDemand.maxHours) * 0.42 : 0;
                      const isToday = Boolean(studioToday && d.date === studioToday);
                      return (
                        <div
                          key={d.date}
                          className={`live-cal-cell${isToday ? " is-today" : ""}`}
                          style={
                            hours > 0
                              ? {
                                  backgroundColor: `rgba(0, 179, 198, ${intensity.toFixed(2)})`,
                                  borderColor: "rgba(0, 179, 198, 0.34)",
                                }
                              : undefined
                          }
                          title={`${d.date} (${WEEKDAYS[dateDayOfWeek(d.date)]}): ${hours}h · ${d.bookings_count} booking${d.bookings_count === 1 ? "" : "s"} · ${money(d.revenue)}`}
                        >
                          <span className="live-cal-date">{shortDay(d.date)}</span>
                          <strong className="live-cal-hours">{hours}h</strong>
                          <small className="live-cal-meta">
                            {d.bookings_count}b
                          </small>
                        </div>
                      );
                    })}
                  </div>
                  <div className="live-cal-legend">
                    <div className="live-cal-swatches">
                      <span>Less</span>
                      {[0, 0.15, 0.28, 0.41, 0.54].map((alpha) => (
                        <span
                          key={alpha}
                          className="live-cal-swatch"
                          style={{
                            backgroundColor: alpha === 0 ? "#f3f7f6" : `rgba(0, 179, 198, ${alpha})`,
                          }}
                          aria-hidden="true"
                        />
                      ))}
                      <span>More</span>
                    </div>
                    <span className="live-muted">{calendarDemand.sorted.length} days shown</span>
                  </div>
                </>
              )}
            </section>

            <section className="live-card live-chart-card live-chart-wide">
              <div className="live-card-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h3>Studio rules &amp; attention</h3>
                  <p className="live-muted">Current customer-facing settings and items worth a look</p>
                </div>
                <Settings2 size={18} color="#00868b" aria-hidden="true" />
              </div>
              <div className="live-rule-grid">
                <div className={`live-rule-card${asBool(settingsMap?.is_user_panel_visible) ? "" : " is-alert"}`}>
                  <span>Customer booking panel</span>
                  <strong>{settingsMap ? asBool(settingsMap.is_user_panel_visible) ? "Visible" : "Hidden" : "—"}</strong>
                  <small className="live-muted">New customer bookings are blocked when hidden.</small>
                </div>
                <div className="live-rule-card">
                  <span>Booking mode</span>
                  <strong>{settingsMap ? asBool(settingsMap.is_fixed_hours) ? `Fixed ${settingsMap.fixed_booking_hours ?? 6}h` : "Flexible hours" : "—"}</strong>
                  <small className="live-muted">
                    Open {settingsMap?.opening_hour ?? 10}:00–{settingsMap?.closing_hour ?? 23}:00 · {timezone}
                  </small>
                </div>
                <div className={`live-rule-card${(overview?.bookings.pending || 0) > 0 ? " is-alert" : ""}`}>
                  <span>Pending bookings</span>
                  <strong>{overview?.bookings.pending ?? 0}</strong>
                  <small className="live-muted">Awaiting review or confirmation.</small>
                </div>
                <div className={`live-rule-card${(overview?.rooms.maintenance || 0) + (overview?.instruments.out_of_stock_types || 0) > 0 ? " is-alert" : ""}`}>
                  <span>Stock &amp; room alerts</span>
                  <strong>{(overview?.rooms.maintenance || 0) + (overview?.instruments.out_of_stock_types || 0)}</strong>
                  <small className="live-muted">
                    {overview?.rooms.maintenance || 0} rooms in maintenance · {overview?.instruments.out_of_stock_types || 0} out-of-stock gear types
                  </small>
                </div>
              </div>
            </section>

            {occupancy && (
              <section className="live-card live-chart-card">
                <div className="live-card-heading" style={{ marginBottom: 14 }}>
                  <div>
                    <h3>Room occupancy &amp; utilization</h3>
                    <p className="live-muted">
                      Studio window {occupancy.settings_window.opening_hour}:00–{occupancy.settings_window.closing_hour}:00 ({occupancy.summary.in_window_booked_hours}h / {occupancy.summary.total_capacity_hours}h)
                    </p>
                  </div>
                  <span className="live-count-pill">{occupancy.summary.overall_occupancy_percent}%</span>
                </div>
                <div className="live-breakdown-list">
                  {occupancy.per_room_occupancy.map((r) => (
                    <div key={r.room_id} className="live-breakdown-row">
                      <div style={{ flex: 1 }}>
                        <strong>{r.room_name}</strong>
                        <div className="live-occ-bar">
                          <span style={{ width: `${Math.min(100, r.occupancy_percent)}%` }} />
                        </div>
                      </div>
                      <small className="live-muted">
                        {r.in_window_hours ?? r.booked_hours}h / {r.capacity_hours}h · {r.occupancy_percent}%
                      </small>
                    </div>
                  ))}
                </div>
                {occupancy.weekday_occupancy && occupancy.weekday_occupancy.length > 0 && (
                  <div className="live-occ-weekdays" aria-label="Weekday occupancy">
                    {occupancy.weekday_occupancy.map((wd) => (
                      <div className="live-occ-wd" key={wd.weekday} title={`${wd.label}: ${wd.booked_hours}h (${wd.occupancy_percent}%)`}>
                        <div className="live-occ-wd-track">
                          <div className="live-occ-wd-fill" style={{ height: `${Math.min(100, wd.occupancy_percent)}%` }} />
                        </div>
                        <span>{wd.label.slice(0, 3)}</span>
                        <strong>{wd.occupancy_percent}%</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {cancellations && (
              <section className="live-card live-chart-card">
                <div className="live-card-heading" style={{ marginBottom: 14 }}>
                  <div>
                    <h3>Cancellation report</h3>
                    <p className="live-muted">
                      {cancellations.summary.total_cancelled} cancelled ({cancellations.summary.cancellation_rate_percent}%) · {money(cancellations.summary.cancelled_value_lost)} lost
                    </p>
                  </div>
                  <span className="live-count-pill">{cancellations.summary.cancelled_hours_lost}h lost</span>
                </div>
                <div className="live-detail-grid live-detail-grid-3">
                  <div>
                    <span>&lt;24h notice</span>
                    <strong>{cancellations.notice_window.under_24h}</strong>
                  </div>
                  <div>
                    <span>24–48h notice</span>
                    <strong>{cancellations.notice_window.between_24h_48h}</strong>
                  </div>
                  <div>
                    <span>&gt;48h notice</span>
                    <strong>{cancellations.notice_window.over_48h}</strong>
                  </div>
                  <div>
                    <span>By customer</span>
                    <strong>{cancellations.by_actor.user}</strong>
                  </div>
                  <div>
                    <span>By admin</span>
                    <strong>{cancellations.by_actor.admin}</strong>
                  </div>
                  <div>
                    <span>Refunded</span>
                    <strong>{money(cancellations.summary.refunded_total)}</strong>
                  </div>
                </div>
                {cancellations.top_reasons.length > 0 && (
                  <div className="live-breakdown-list" style={{ marginTop: 10 }}>
                    {cancellations.top_reasons.slice(0, 4).map((item) => (
                      <div className="live-breakdown-row" key={item.reason}>
                        <strong>{item.reason}</strong>
                        <small className="live-muted">{item.count}</small>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {overview?.recent_activity && overview.recent_activity.length > 0 && (
              <section className="live-card live-chart-card live-chart-wide">
                <div className="live-card-heading" style={{ marginBottom: 14 }}>
                  <div>
                    <h3>Recent booking activity</h3>
                    <p className="live-muted">Latest status &amp; payment audit trail</p>
                  </div>
                  <span className="live-count-pill">{overview.recent_activity.length} events</span>
                </div>
                <ul className="live-history-list">
                  {overview.recent_activity.map((act, idx) => (
                    <li key={act.id ?? idx}>
                      <strong>
                        {act.booking_code ? `${act.booking_code} · ` : ""}
                        {act.from_status ? `${act.from_status} → ${act.to_status}` : act.to_status}
                      </strong>
                      <small className="live-muted">
                        {act.changed_by_email || act.changed_by_role || "system"}
                        {act.created_at ? ` · ${String(act.created_at).replace("T", " ").slice(0, 16)}` : ""}
                        {act.reason ? ` · ${act.reason}` : ""}
                      </small>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}

      {selectedBooking && (
        <div
          className="live-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedBooking(null);
          }}
        >
          <div className="live-modal-card" role="dialog" aria-modal="true" aria-labelledby="dash-booking-title">
            <div className="live-card-heading">
              <div>
                <span className="live-code-pill">{selectedBooking.booking_code}</span>
                <h2 id="dash-booking-title">{selectedBooking.room_name}</h2>
              </div>
              <button
                type="button"
                className="live-icon-close"
                aria-label="Close booking details"
                onClick={() => setSelectedBooking(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="live-detail-grid">
              <div>
                <span>Status</span>
                <strong className={"live-status " + selectedBooking.status}>{selectedBooking.status}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{money(selectedBooking.total_price)} AUD</strong>
              </div>
              <div>
                <span>Payment</span>
                <strong style={{ textTransform: "capitalize" }}>
                  {(selectedBooking.payment_status || "unpaid").replace("_", " ")}
                </strong>
                <small className="live-detail-sub">
                  Paid {money(selectedBooking.paid_amount)}
                  {Number(selectedBooking.refunded_amount || 0) > 0 ? ` · Refunded ${money(selectedBooking.refunded_amount)}` : ""}
                  {selectedBooking.payment_method ? ` · ${selectedBooking.payment_method}` : ""}
                </small>
              </div>
              <div>
                <span>Source</span>
                <strong style={{ textTransform: "capitalize" }}>
                  {(selectedBooking.booking_source || "web").replace("_", " ")}
                </strong>
              </div>
              <div>
                <span>Date</span>
                <strong>{String(selectedBooking.booking_date).slice(0, 10)}</strong>
              </div>
              <div>
                <span>Time</span>
                <strong>
                  {String(selectedBooking.start_time).slice(0, 5)} – {String(selectedBooking.end_time).slice(0, 5)}
                </strong>
              </div>
              <div className="is-full">
                <span>Customer</span>
                <strong>
                  {selectedBooking.customer_name ? `${selectedBooking.customer_name} · ` : ""}
                  {selectedBooking.user_email || selectedBooking.customer_email || "Walk-in"}
                  {selectedBooking.customer_phone ? ` · ${selectedBooking.customer_phone}` : ""}
                </strong>
              </div>
              <div className="is-full">
                <span>Instruments</span>
                <strong>
                  {selectedBooking.instruments?.length
                    ? selectedBooking.instruments.map((i) => `${i.name} × ${i.quantity}`).join(", ")
                    : "None selected"}
                </strong>
              </div>
              <div className="is-full">
                <span>Notes</span>
                <strong>{selectedBooking.notes || "No notes"}</strong>
              </div>
              {selectedBooking.cancellation_reason && (
                <div className="is-full">
                  <span>Cancellation reason{selectedBooking.cancelled_by ? ` (${selectedBooking.cancelled_by})` : ""}</span>
                  <strong>{selectedBooking.cancellation_reason}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
