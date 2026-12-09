import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useId, useState } from "react";
import { day, formatDateCompact, money, ROOMS, type Booking, type RoomId } from "../utils/bookingDemo";
import "./AdminCharts.css";

type ChartPoint = { label: string; value: number };
type Formatter = (value: number) => string;

function RoomChart({ title, points, format = String }: {
  title: string;
  points: ChartPoint[];
  format?: Formatter;
}) {
  const titleId = useId();
  return (
    <section className="bw-card admin-chart" aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
      <ResponsiveContainer width="100%" height={220} minWidth={0}>
        <BarChart data={points} layout="vertical" margin={{ right: 12 }}>
          <CartesianGrid horizontal={false} stroke="var(--color-line)" />
          <XAxis type="number" tickFormatter={format} allowDecimals={false} />
          <YAxis type="category" dataKey="label" width={56} tickLine={false} />
          <Tooltip formatter={value => format(Number(value))} cursor={{ fill: "var(--color-sage)" }} />
          <Bar dataKey="value" name={title} fill="var(--color-coral-ink)" radius={4} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}

export function netOnline(booking: Booking) {
  return booking.onlineTotal - booking.refund;
}

export default function AdminCharts({ confirmed, paid, from, to, room }: {
  confirmed: Booking[];
  paid: Booking[];
  from: string;
  to: string;
  room: RoomId | "";
}) {
  const [metric, setMetric] = useState<"sessions" | "revenue">("sessions");
  const trendTitle = useId();
  const dates = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  const daysPerBar = Math.max(1, Math.ceil(dates / 8));
  const timeline = Number.isFinite(dates) && dates > 0
    ? Array.from({ length: Math.ceil(dates / daysPerBar) }, (_, index) => {
        const first = day(index * daysPerBar, from);
        const last = day(Math.min(dates, (index + 1) * daysPerBar) - 1, from);
        const inRange = (booking: Booking) => first <= booking.date && booking.date <= last;
        return {
          tickLabel: formatDateCompact(first),
          label: first === last ? formatDateCompact(first) : formatDateCompact(first) + " – " + formatDateCompact(last),
          sessions: confirmed.filter(inRange).length,
          revenue: paid.filter(inRange).reduce((sum, booking) => sum + netOnline(booking), 0),
        };
      })
    : [];
  const format = metric === "revenue" ? money : String;
  const visibleRooms = ROOMS.filter(item => !room || item.id === room);

  return (
    <div className="admin-charts">
      <section className="bw-card admin-chart admin-trend" aria-labelledby={trendTitle}>
        <div className="admin-chart-heading">
          <div>
            <h2 id={trendTitle}>Booking trends</h2>
            <p className="bw-muted">By session date · Melbourne time</p>
          </div>
          <div className="bw-tabs" role="group" aria-label="Trend metric">
            <button type="button" aria-pressed={metric === "sessions"} onClick={() => setMetric("sessions")}>Confirmed sessions</button>
            <button type="button" aria-pressed={metric === "revenue"} onClick={() => setMetric("revenue")}>Net revenue</button>
          </div>
        </div>
        {!timeline.some(point => point[metric] !== 0) ? (
          <p className="admin-chart-empty bw-muted">No {metric === "sessions" ? "confirmed sessions" : "online revenue"} in this selection.</p>
        ) : (
          <ResponsiveContainer width="100%" height={250} minWidth={0}>
            <LineChart data={timeline} margin={{ top: 12, right: 16 }}>
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis dataKey="tickLabel" minTickGap={18} tickLine={false} />
              <YAxis width={58} tickFormatter={format} allowDecimals={false} />
              <Tooltip
                formatter={value => format(Number(value))}
                labelFormatter={(_, points) => points[0]?.payload.label}
              />
              <Line
                dataKey={metric}
                name={metric === "revenue" ? "Net revenue" : "Confirmed sessions"}
                stroke="var(--color-coral-ink)"
                strokeWidth={3}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </section>
      <RoomChart title="Confirmed sessions by room" points={visibleRooms.map(({ id, shortName }) => ({
        label: shortName, value: confirmed.filter(booking => booking.roomId === id).length,
      }))} />
      <RoomChart title="Net online revenue by room" format={money} points={visibleRooms.map(({ id, shortName }) => ({
        label: shortName, value: paid.filter(booking => booking.roomId === id).reduce((sum, booking) => sum + netOnline(booking), 0),
      }))} />
    </div>
  );
}
