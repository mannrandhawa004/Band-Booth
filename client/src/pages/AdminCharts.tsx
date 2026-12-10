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
import { useId, useState } from "react";
import { day, formatDateCompact, money, ROOMS, type Booking, type RoomId } from "../utils/bookingDemo";
import "./AdminCharts.css";

type ChartPoint = {
  id: string;
  label: string;
  value: number;
  color: string;
  share: number;
};
type Formatter = (value: number) => string;

type TooltipPayloadItem = {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: {
    label?: string;
    share?: number;
    color?: string;
  };
};

function ChartTooltip({
  active,
  payload,
  label,
  format = String,
  showShare = false,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  format?: Formatter;
  showShare?: boolean;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const numericValue = Number(item.value ?? 0);
  const resolvedLabel = item.payload?.label || label || item.name || "";
  const dotColor = item.payload?.color || item.color || "var(--color-coral)";
  const share = item.payload?.share;

  return (
    <div className="admin-tooltip">
      <div className="admin-tooltip-title">
        <span className="admin-tooltip-dot" style={{ background: dotColor }} aria-hidden="true" />
        <span>{resolvedLabel}</span>
      </div>
      <div className="admin-tooltip-value">
        <strong>{format(numericValue)}</strong>
        {showShare && typeof share === "number" && (
          <span className="admin-tooltip-share">{share}% of total</span>
        )}
      </div>
    </div>
  );
}

function RoomChart({
  title,
  subtitle,
  totalLabel,
  points,
  format = String,
}: {
  title: string;
  subtitle: string;
  totalLabel: string;
  points: ChartPoint[];
  format?: Formatter;
}) {
  const titleId = useId();
  const hasData = points.some(point => point.value > 0);

  return (
    <section className="bw-card admin-chart" aria-labelledby={titleId}>
      <div className="admin-chart-heading">
        <div>
          <h2 id={titleId}>{title}</h2>
          <p className="bw-muted">{subtitle}</p>
        </div>
        <span className="admin-chart-badge">{totalLabel}</span>
      </div>
      {!hasData ? (
        <p className="admin-chart-empty bw-muted">No data for this selection.</p>
      ) : (
        <ResponsiveContainer width="100%" height={230} minWidth={0}>
          <BarChart data={points} layout="vertical" margin={{ top: 6, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="var(--color-line)" />
            <XAxis
              type="number"
              tickFormatter={format}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#5d686b", fontSize: 11 }}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={62}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#231f20", fontSize: 12, fontWeight: 600 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(227, 239, 241, 0.45)" }}
              content={<ChartTooltip format={format} showShare />}
            />
            <Bar
              dataKey="value"
              name={title}
              radius={[0, 6, 6, 0]}
              barSize={20}
              background={{ fill: "#f2f5f5", radius: 6 }}
              isAnimationActive={false}
            >
              {points.map(entry => (
                <Cell key={entry.id} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}

export function netOnline(booking: Booking) {
  return booking.onlineTotal - booking.refund;
}

export default function AdminCharts({
  confirmed,
  paid,
  from,
  to,
  room,
}: {
  confirmed: Booking[];
  paid: Booking[];
  from: string;
  to: string;
  room: RoomId | "";
}) {
  const [metric, setMetric] = useState<"sessions" | "revenue">("sessions");
  const trendTitle = useId();
  const splitTitle = useId();
  const addonsTitle = useId();
  const gradientId = useId();

  const dates = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  const daysPerBar = Math.max(1, Math.ceil(dates / 8));
  const timeline =
    Number.isFinite(dates) && dates > 0
      ? Array.from({ length: Math.ceil(dates / daysPerBar) }, (_, index) => {
          const first = day(index * daysPerBar, from);
          const last = day(Math.min(dates, (index + 1) * daysPerBar) - 1, from);
          const inRange = (booking: Booking) => first <= booking.date && booking.date <= last;
          return {
            tickLabel: formatDateCompact(first),
            label:
              first === last
                ? formatDateCompact(first)
                : formatDateCompact(first) + " – " + formatDateCompact(last),
            sessions: confirmed.filter(inRange).length,
            revenue: paid.filter(inRange).reduce((sum, booking) => sum + netOnline(booking), 0),
          };
        })
      : [];

  const format = metric === "revenue" ? money : String;
  const visibleRooms = ROOMS.filter(item => !room || item.id === room);

  const totalSessions = confirmed.length;
  const totalRevenue = paid.reduce((sum, booking) => sum + netOnline(booking), 0);
  const peakValue = timeline.reduce((max, point) => Math.max(max, point[metric]), 0);

  const roomSessionPoints: ChartPoint[] = visibleRooms.map(({ id, shortName, color }) => {
    const value = confirmed.filter(booking => booking.roomId === id).length;
    return {
      id,
      label: shortName,
      value,
      color,
      share: totalSessions > 0 ? Math.round((value / totalSessions) * 100) : 0,
    };
  });

  const roomRevenuePoints: ChartPoint[] = visibleRooms.map(({ id, shortName, color }) => {
    const value = paid
      .filter(booking => booking.roomId === id)
      .reduce((sum, booking) => sum + netOnline(booking), 0);
    return {
      id,
      label: shortName,
      value,
      color,
      share: totalRevenue > 0 ? Math.round((value / totalRevenue) * 100) : 0,
    };
  });

  const daySessions = confirmed.filter(booking => booking.session === "day").length;
  const nightSessions = confirmed.filter(booking => booking.session === "night").length;
  const sessionSplit = [
    {
      id: "day",
      label: "Day (10:00–16:30)",
      short: "Day sessions",
      value: daySessions,
      color: "#00b3c6",
      share: totalSessions > 0 ? Math.round((daySessions / totalSessions) * 100) : 0,
    },
    {
      id: "night",
      label: "Night (17:00–23:30)",
      short: "Night sessions",
      value: nightSessions,
      color: "#231f20",
      share: totalSessions > 0 ? Math.round((nightSessions / totalSessions) * 100) : 0,
    },
  ];

  const backlineBookings = confirmed.filter(booking => booking.backline.length > 0).length;
  const backlineRevenue = confirmed.reduce((sum, booking) => sum + booking.backlineTotal, 0);
  const greenBookings = confirmed.filter(booking => booking.roomId === "green");
  const lightingBookings = greenBookings.filter(booking => booking.lighting).length;
  const backlineRate = totalSessions > 0 ? Math.round((backlineBookings / totalSessions) * 100) : 0;
  const lightingRate = greenBookings.length > 0 ? Math.round((lightingBookings / greenBookings.length) * 100) : 0;

  return (
    <div className="admin-charts">
      <section className="bw-card admin-chart admin-trend" aria-labelledby={trendTitle}>
        <div className="admin-chart-heading">
          <div>
            <h2 id={trendTitle}>Booking trends</h2>
            <p className="bw-muted">By session date · Melbourne time</p>
          </div>
          <div className="admin-trend-controls">
            <div className="admin-trend-pills">
              <span className="admin-chart-badge">
                Total: <strong>{metric === "revenue" ? money(totalRevenue) : `${totalSessions} sessions`}</strong>
              </span>
              <span className="admin-chart-badge is-muted">
                Peak: <strong>{format(peakValue)}</strong>
              </span>
            </div>
            <div className="bw-tabs" role="group" aria-label="Trend metric">
              <button type="button" aria-pressed={metric === "sessions"} onClick={() => setMetric("sessions")}>
                Confirmed sessions
              </button>
              <button type="button" aria-pressed={metric === "revenue"} onClick={() => setMetric("revenue")}>
                Net revenue
              </button>
            </div>
          </div>
        </div>
        {!timeline.some(point => point[metric] !== 0) ? (
          <p className="admin-chart-empty bw-muted">
            No {metric === "sessions" ? "confirmed sessions" : "online revenue"} in this selection.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={260} minWidth={0}>
            <AreaChart data={timeline} margin={{ top: 14, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00b3c6" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#00b3c6" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--color-line)" />
              <XAxis
                dataKey="tickLabel"
                minTickGap={18}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#5d686b", fontSize: 11 }}
              />
              <YAxis
                width={58}
                tickFormatter={format}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#5d686b", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ stroke: "#00879a", strokeWidth: 1, strokeDasharray: "4 4" }}
                content={<ChartTooltip format={format} />}
              />
              <Area
                type="monotone"
                dataKey={metric}
                name={metric === "revenue" ? "Net revenue" : "Confirmed sessions"}
                stroke="var(--color-coral-ink)"
                strokeWidth={2.5}
                fill={`url(#${gradientId})`}
                dot={{ r: 3.5, fill: "#fff", stroke: "#00879a", strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: "#00b3c6", stroke: "#fff", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </section>

      <RoomChart
        title="Confirmed sessions by room"
        subtitle="Volume across studio rooms"
        totalLabel={`${totalSessions} total`}
        points={roomSessionPoints}
      />

      <RoomChart
        title="Net online revenue by room"
        subtitle="Paid room & lighting total less refunds"
        totalLabel={money(totalRevenue)}
        format={money}
        points={roomRevenuePoints}
      />

      <section className="bw-card admin-chart" aria-labelledby={splitTitle}>
        <div className="admin-chart-heading">
          <div>
            <h2 id={splitTitle}>Session timing split</h2>
            <p className="bw-muted">Day vs. night bookings</p>
          </div>
          <span className="admin-chart-badge">{totalSessions} sessions</span>
        </div>
        {totalSessions === 0 ? (
          <p className="admin-chart-empty bw-muted">No confirmed sessions in this period.</p>
        ) : (
          <div className="admin-donut-layout">
            <div className="admin-donut-wrap">
              <ResponsiveContainer width="100%" height={190} minWidth={0}>
                <PieChart>
                  <Tooltip content={<ChartTooltip showShare />} />
                  <Pie
                    data={sessionSplit}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    {sessionSplit.map(entry => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="admin-donut-center" aria-hidden="true">
                <strong>{totalSessions}</strong>
                <span>sessions</span>
              </div>
            </div>
            <ul className="admin-donut-legend">
              {sessionSplit.map(entry => (
                <li key={entry.id}>
                  <span className="admin-legend-dot" style={{ background: entry.color }} aria-hidden="true" />
                  <div>
                    <strong>{entry.short}</strong>
                    <small>{entry.label}</small>
                  </div>
                  <span className="admin-legend-stat">
                    <b>{entry.value}</b> ({entry.share}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="bw-card admin-chart" aria-labelledby={addonsTitle}>
        <div className="admin-chart-heading">
          <div>
            <h2 id={addonsTitle}>Extras & venue attach rate</h2>
            <p className="bw-muted">Backline hire & Green Room stage lighting</p>
          </div>
          <span className="admin-chart-badge">{money(backlineRevenue)} venue</span>
        </div>
        <div className="admin-meter-list">
          <div className="admin-meter-item">
            <div className="admin-meter-head">
              <strong>Backline hire attach rate</strong>
              <span>{backlineBookings} of {totalSessions} sessions ({backlineRate}%)</span>
            </div>
            <div className="admin-meter-track" role="progressbar" aria-valuenow={backlineRate} aria-valuemin={0} aria-valuemax={100}>
              <div className="admin-meter-fill" style={{ width: `${backlineRate}%`, background: "#00b3c6" }} />
            </div>
            <small className="bw-muted">Payable separately at the venue: {money(backlineRevenue)}</small>
          </div>

          <div className="admin-meter-item">
            <div className="admin-meter-head">
              <strong>Green Room stage lighting</strong>
              <span>{lightingBookings} of {greenBookings.length} Green sessions ({lightingRate}%)</span>
            </div>
            <div className="admin-meter-track" role="progressbar" aria-valuenow={lightingRate} aria-valuemin={0} aria-valuemax={100}>
              <div className="admin-meter-fill" style={{ width: `${lightingRate}%`, background: "#6b8363" }} />
            </div>
            <small className="bw-muted">$15 online add-on · Green Room only</small>
          </div>
        </div>
      </section>
    </div>
  );
}
