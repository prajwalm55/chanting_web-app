import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSync } from '../hooks/useSync';
import { dailyCounts } from '../lib/export';

export function StatisticsPage() {
  const { sessions, loading, todayCount, lifetimeCount } = useSync();
  const data = dailyCounts(sessions, 30);
  const max = Math.max(1, ...data.map((d) => d.count));

  if (loading) {
    return (
      <div className="panel">
        <div className="skeleton title" />
        <div className="skeleton block" />
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1>Statistics</h1>
          <p className="muted">
            Today {todayCount} · Lifetime {lifetimeCount}
          </p>
        </div>
      </header>

      <section className="panel chart-panel">
        <h2 className="section-title">Last 30 days</h2>
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(42,24,16,0.12)" />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => v.slice(5)}
                stroke="#6b4e3d"
                fontSize={12}
              />
              <YAxis allowDecimals={false} stroke="#6b4e3d" fontSize={12} />
              <Tooltip />
              <Bar dataKey="count" fill="#e07a2f" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Streak calendar</h2>
        <div className="heatmap" role="img" aria-label="Activity heat map for the last 30 days">
          {data.map((d) => {
            const intensity = d.count / max;
            return (
              <div
                key={d.date}
                className="heat-cell"
                title={`${d.date}: ${d.count}`}
                style={{
                  background: `rgba(224, 122, 47, ${0.12 + intensity * 0.88})`,
                }}
              />
            );
          })}
        </div>
        <p className="muted hint">Each cell is a day. Darker saffron means more chants.</p>
      </section>
    </div>
  );
}
