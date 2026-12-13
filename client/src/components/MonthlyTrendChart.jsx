import { useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateRange, formatDisplayDate } from '../utils/readings.js';

function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{formatDisplayDate(point.date)}</p>
      <div className="mt-1.5 space-y-0.5 text-slate-600">
        <p>
          Average:{' '}
          <span className="font-semibold text-teal-700">
            {Number(point.average).toFixed(1)} mg/dl
          </span>
        </p>
        <p>
          Highest: <span className="font-semibold text-rose-600">{point.highest} mg/dl</span>
        </p>
        <p>
          Lowest: <span className="font-semibold text-sky-600">{point.lowest} mg/dl</span>
        </p>
        <p>Readings: {point.count}</p>
      </div>
    </div>
  );
}

export default function MonthlyTrendChart({ report }) {
  const [rangeKey, setRangeKey] = useState('monthToDate');

  const series =
    rangeKey === 'monthToDate'
      ? report?.chart?.monthToDate || []
      : report?.chart?.monthly || [];

  const activeSummary =
    rangeKey === 'monthToDate' ? report?.monthToDate : report?.monthly;
  const rangeLabel = activeSummary
    ? formatDateRange(activeSummary.startDate, activeSummary.endDate)
    : '';

  return (
    <section
      aria-labelledby="monthly-chart-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 id="monthly-chart-heading" className="text-lg font-semibold text-slate-900">
            Monthly Glucose Trend
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Daily average, highest, and lowest readings ({rangeLabel})
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart date range"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
        >
          <button
            type="button"
            onClick={() => setRangeKey('monthToDate')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              rangeKey === 'monthToDate'
                ? 'bg-white text-teal-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Month-to-date
          </button>
          <button
            type="button"
            onClick={() => setRangeKey('monthly')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              rangeKey === 'monthly'
                ? 'bg-white text-teal-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Previous month
          </button>
        </div>
      </div>

      {series.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No readings available to plot for {rangeLabel || 'this period'}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try switching between Month-to-date and Previous month or log readings on the dashboard.
          </p>
        </div>
      ) : (
        <div className="w-full" style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={series} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={(val) => {
                  const parts = String(val).split('-');
                  return parts.length === 3 ? `${Number(parts[2])}/${Number(parts[1])}` : val;
                }}
                tick={{ fontSize: 12, fill: '#64748b' }}
              />
              <YAxis
                domain={['auto', 'auto']}
                unit=" mg/dl"
                width={74}
                tick={{ fontSize: 12, fill: '#64748b' }}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="average"
                name="Average"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="highest"
                name="Highest"
                stroke="#e11d48"
                strokeWidth={1.75}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="lowest"
                name="Lowest"
                stroke="#0284c7"
                strokeWidth={1.75}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
