import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi } from '../api/client.js';
import MonthlyTrendChart from '../components/MonthlyTrendChart.jsx';
import Navbar from '../components/Navbar.jsx';
import ReportCard from '../components/ReportCard.jsx';
import {
  formatDateRange,
  formatDisplayDate,
  getGlucoseTone,
  getTodayLocalDate,
} from '../utils/readings.js';

export default function ReportsPage() {
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadReports() {
      setLoading(true);
      setError('');
      try {
        const data = await reportsApi.get(selectedDate);
        if (!cancelled) {
          setReport(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadReports();
    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  const today = getTodayLocalDate();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Glucose Reports</h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your daily, month-to-date, and previous monthly summaries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
            <label htmlFor="report-date" className="text-xs font-medium text-slate-600">
              Selected date:
            </label>
            <input
              id="report-date"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                }
              }}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading && !report ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading reports...
          </div>
        ) : report ? (
          <div className="space-y-6">
            <div className="grid gap-5 md:grid-cols-3">
              <ReportCard
                title="Daily"
                dateLabel={formatDisplayDate(report.daily.startDate)}
                summary={report.daily}
                emptyMessage="No readings logged for this date."
              />

              <ReportCard
                title="Month-to-date"
                dateLabel={formatDateRange(
                  report.monthToDate.startDate,
                  report.monthToDate.endDate
                )}
                summary={report.monthToDate}
                emptyMessage="No readings logged in this month-to-date range."
              />

              <ReportCard
                title="Monthly (Previous)"
                dateLabel={formatDateRange(
                  report.monthly.startDate,
                  report.monthly.endDate
                )}
                summary={report.monthly}
                emptyMessage="No readings logged in the previous month."
              />
            </div>

            <MonthlyTrendChart report={report} />

            <section
              aria-labelledby="daily-breakdown-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 id="daily-breakdown-heading" className="text-lg font-semibold text-slate-900">
                    Daily Readings Breakdown
                  </h2>
                  <p className="text-xs text-slate-500">
                    Readings recorded on {formatDisplayDate(report.selectedDate)} by time slot
                  </p>
                </div>

                <Link
                  to="/"
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Manage readings →
                </Link>
              </div>

              {report.daily.readings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No readings recorded for {formatDisplayDate(report.selectedDate)}.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Select another date above or log a reading from the{' '}
                    <Link to="/" className="font-semibold text-teal-700 hover:underline">
                      Readings dashboard
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {report.daily.readings.map((entry) => {
                    const tone = getGlucoseTone(entry.value);
                    return (
                      <li
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-800">
                          {entry.slot}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tone.className}`}
                        >
                          <span>{entry.value} mg/dl</span>
                          <span className="font-normal opacity-80">· {tone.label}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
