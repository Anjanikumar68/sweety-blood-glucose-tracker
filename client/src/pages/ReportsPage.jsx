import { useEffect, useState } from 'react';
import { reportsApi } from '../api/client.js';
import Navbar from '../components/Navbar.jsx';
import ReportSummaryView from '../components/ReportSummaryView.jsx';
import { getTodayLocalDate } from '../utils/readings.js';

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
        ) : (
          <ReportSummaryView report={report} showManageLink />
        )}
      </main>
    </div>
  );
}
