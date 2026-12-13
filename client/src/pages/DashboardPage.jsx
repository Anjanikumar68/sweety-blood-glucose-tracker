import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { readingsApi } from '../api/client.js';
import Navbar from '../components/Navbar.jsx';
import ReadingForm from '../components/ReadingForm.jsx';
import { formatDisplayDate, getGlucoseTone } from '../utils/readings.js';

const PAGE_SIZE = 10;

const EMPTY_PAGINATION = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
};

export default function DashboardPage() {
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [page, setPage] = useState(1);
  const [filterDate, setFilterDate] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [editingReading, setEditingReading] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadReadings() {
      setLoading(true);
      setLoadError('');
      try {
        const data = await readingsApi.list({
          page,
          limit: PAGE_SIZE,
          date: filterDate || undefined,
        });
        if (!cancelled) {
          setReadings(data.readings);
          setPagination(data.pagination || EMPTY_PAGINATION);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadReadings();
    return () => {
      cancelled = true;
    };
  }, [page, filterDate, refreshTick]);

  async function handleSaveReading(payload) {
    setStatusMessage('');
    if (editingReading) {
      await readingsApi.update(editingReading.id, payload);
      setEditingReading(null);
      setStatusMessage('Reading updated.');
    } else {
      await readingsApi.create(payload);
      setPage(1);
      setStatusMessage('Reading added.');
    }
    setRefreshTick((prev) => prev + 1);
  }

  async function handleDelete(id) {
    setDeletingId(id);
    setLoadError('');
    setStatusMessage('');
    try {
      await readingsApi.remove(id);
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      setConfirmDeleteId(null);
      setStatusMessage('Reading deleted.');

      if (readings.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        setRefreshTick((prev) => prev + 1);
      }
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem =
    pagination.total === 0 ? 0 : startItem + readings.length - 1;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Blood Glucose Readings</h1>
            <p className="mt-1 text-sm text-slate-600">
              Record up to 4 readings per day across your meal and fasting slots.
            </p>
          </div>

          <Link
            to="/reports"
            className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100"
          >
            View Reports →
          </Link>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
          >
            {statusMessage}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {loadError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <ReadingForm
              key={editingReading ? `edit-${editingReading.id}` : 'new'}
              editingReading={editingReading}
              refreshToken={refreshTick}
              onSave={handleSaveReading}
              onCancelEdit={() => setEditingReading(null)}
            />
          </div>

          <section
            aria-labelledby="readings-list-heading"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-8"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 id="readings-list-heading" className="text-lg font-semibold text-slate-900">
                  Your Readings
                </h2>
                <p className="text-xs text-slate-500">
                  {pagination.total === 0
                    ? '0 readings'
                    : `Showing ${startItem}–${endItem} of ${pagination.total} readings`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="filter-date" className="text-xs font-medium text-slate-600">
                  Filter date:
                </label>
                <input
                  id="filter-date"
                  type="date"
                  value={filterDate}
                  onChange={(e) => {
                    setFilterDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {filterDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterDate('');
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">Loading readings...</p>
            ) : readings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {filterDate
                    ? `No readings recorded for ${formatDisplayDate(filterDate)}.`
                    : 'No glucose readings recorded yet.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {filterDate
                    ? 'Clear the date filter or add a new reading using the form.'
                    : 'Use the form on the left to log your first blood glucose reading.'}
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {readings.map((entry) => {
                    const tone = getGlucoseTone(entry.value);
                    const isEditing = editingReading?.id === entry.id;
                    const isConfirmingDelete = confirmDeleteId === entry.id;

                    return (
                      <li
                        key={entry.id}
                        className={`flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0 ${
                          isEditing ? 'rounded-lg bg-teal-50/50 px-2' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {formatDisplayDate(entry.date)}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {entry.slot}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone.className}`}
                          >
                            <span>{entry.value} mg/dl</span>
                            <span className="font-normal opacity-80">· {tone.label}</span>
                          </span>

                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => handleDelete(entry.id)}
                                className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                              >
                                {deletingId === entry.id ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReading(entry);
                                  setConfirmDeleteId(null);
                                  setStatusMessage('');
                                }}
                                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(entry.id)}
                                className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {pagination.totalPages > 1 && (
                  <nav
                    aria-label="Readings pagination"
                    className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"
                  >
                    <button
                      type="button"
                      disabled={!pagination.hasPrevPage || loading}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ← Previous
                    </button>

                    <span className="text-xs font-medium text-slate-600">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={!pagination.hasNextPage || loading}
                      onClick={() => setPage((prev) => prev + 1)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next →
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
