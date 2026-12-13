import { useEffect, useState } from 'react';
import { readingsApi } from '../api/client.js';
import {
  formatDisplayDate,
  getTodayLocalDate,
  SLOTS,
  validateReadingForm,
} from '../utils/readings.js';

export default function ReadingForm({
  editingReading,
  refreshToken,
  onSave,
  onCancelEdit,
}) {
  const [date, setDate] = useState(() =>
    editingReading ? editingReading.date : getTodayLocalDate()
  );
  const [slot, setSlot] = useState(() =>
    editingReading ? editingReading.slot : SLOTS[0]
  );
  const [value, setValue] = useState(() =>
    editingReading ? String(editingReading.value) : ''
  );
  const [dateReadings, setDateReadings] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return undefined;
    }

    let cancelled = false;

    async function loadDateReadings() {
      try {
        const data = await readingsApi.list({ date, page: 1, limit: 4 });
        if (!cancelled) {
          setDateReadings(data.readings);
        }
      } catch {
        // Backend validation remains authoritative if pre-check fetch fails
      }
    }

    loadDateReadings();
    return () => {
      cancelled = true;
    };
  }, [date, refreshToken]);

  const countForSelectedDate = dateReadings.length;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const validationError = validateReadingForm(
      { date, slot, value },
      dateReadings,
      editingReading ? editingReading.id : null
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        date,
        slot,
        value: Number(String(value).trim()),
      });

      if (!editingReading) {
        setValue('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="reading-form-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 id="reading-form-heading" className="text-lg font-semibold text-slate-900">
            {editingReading ? 'Edit reading' : 'Add reading'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {countForSelectedDate} of 4 slots used for {formatDisplayDate(date) || 'selected date'}
          </p>
        </div>

        {editingReading && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* noValidate ensures custom assignment error messages render consistently in UI */}
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reading-date" className="block text-sm font-medium text-slate-700">
            Date
          </label>
          <input
            id="reading-date"
            name="date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (error) setError('');
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reading-slot" className="block text-sm font-medium text-slate-700">
            Time slot
          </label>
          <select
            id="reading-slot"
            name="slot"
            value={slot}
            onChange={(e) => {
              setSlot(e.target.value);
              if (error) setError('');
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          >
            {SLOTS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="reading-value" className="block text-sm font-medium text-slate-700">
            Glucose value (mg/dl)
          </label>
          <input
            id="reading-value"
            name="value"
            type="number"
            inputMode="numeric"
            step="1"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. 115"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
          <p className="mt-1 text-xs text-slate-500">Whole number between 40 and 600 mg/dl.</p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? editingReading
              ? 'Saving changes...'
              : 'Adding reading...'
            : editingReading
              ? 'Save changes'
              : 'Add reading'}
        </button>
      </form>
    </section>
  );
}
