import { Link } from 'react-router-dom';
import {
  formatDateRange,
  formatDisplayDate,
  getGlucoseTone,
} from '../utils/readings.js';
import MonthlyTrendChart from './MonthlyTrendChart.jsx';
import ReportCard from './ReportCard.jsx';

export default function ReportSummaryView({ report, showManageLink = false }) {
  if (!report) return null;

  return (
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

          {showManageLink && (
            <Link to="/" className="text-xs font-semibold text-teal-700 hover:text-teal-800">
              Manage readings →
            </Link>
          )}
        </div>

        {report.daily.readings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No readings recorded for {formatDisplayDate(report.selectedDate)}.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {showManageLink ? (
                <>
                  Select another date above or log a reading from the{' '}
                  <Link to="/" className="font-semibold text-teal-700 hover:underline">
                    Readings dashboard
                  </Link>
                  .
                </>
              ) : (
                'Select another date above to check earlier readings.'
              )}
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
  );
}
