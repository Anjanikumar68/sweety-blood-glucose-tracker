export default function ReportCard({ title, dateLabel, summary, emptyMessage }) {
  const hasReadings = summary && summary.count > 0;

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 border-b border-slate-100 pb-3">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs font-medium text-teal-700">{dateLabel}</p>
      </div>

      {!hasReadings ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center">
          <p className="text-sm text-slate-600">{emptyMessage}</p>
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Highest</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900">
              {summary.highest}{' '}
              <span className="text-xs font-normal text-slate-500">mg/dl</span>
            </dd>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Lowest</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900">
              {summary.lowest}{' '}
              <span className="text-xs font-normal text-slate-500">mg/dl</span>
            </dd>
          </div>

          <div className="rounded-xl bg-teal-50/70 p-3">
            <dt className="text-xs font-medium text-teal-800">Average</dt>
            <dd className="mt-1 text-lg font-bold text-teal-900">
              {Number(summary.average).toFixed(1)}{' '}
              <span className="text-xs font-normal text-teal-700">mg/dl</span>
            </dd>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Readings</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900">{summary.count}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
