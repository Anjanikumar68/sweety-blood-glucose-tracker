export const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Returns today's local date as YYYY-MM-DD.
 */
export function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats YYYY-MM-DD as '15 Oct 2026' without timezone day-shift.
 */
export function formatDisplayDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr || '';
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

/**
 * Formats a start..end date range cleanly for report headers.
 */
export function formatDateRange(startDate, endDate) {
  if (!startDate || !endDate) return '';
  if (startDate === endDate) {
    return formatDisplayDate(startDate);
  }
  const [sYear, sMonth, sDay] = startDate.split('-').map(Number);
  const [eYear, eMonth, eDay] = endDate.split('-').map(Number);

  if (sYear === eYear && sMonth === eMonth) {
    return `${sDay} ${MONTHS_SHORT[sMonth - 1]} – ${eDay} ${MONTHS_SHORT[eMonth - 1]} ${eYear}`;
  }
  return `${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}`;
}

/**
 * Validates reading form inputs using the exact assignment rules and error messages.
 */
export function validateReadingForm(
  { date, slot, value },
  allReadings = [],
  editingId = null
) {
  const trimmedDate = typeof date === 'string' ? date.trim() : '';
  const today = getTodayLocalDate();

  if (!trimmedDate || !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    return 'Please select a valid date.';
  }

  if (trimmedDate > today) {
    return 'Date cannot be in the future.';
  }

  if (!SLOTS.includes(slot)) {
    return 'Please select a valid time slot.';
  }

  const strValue = value === undefined || value === null ? '' : String(value).trim();
  if (!strValue) {
    return 'Please enter a glucose value.';
  }

  if (!/^-?\d+$/.test(strValue)) {
    return 'Value must be between 40 and 600 mg/dl.';
  }

  const numericValue = Number(strValue);
  if (!Number.isInteger(numericValue) || numericValue < 40 || numericValue > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }

  const sameDateOthers = allReadings.filter(
    (entry) => entry.date === trimmedDate && entry.id !== editingId
  );

  if (sameDateOthers.length >= 4) {
    return 'You can add only 4 readings per day.';
  }

  if (sameDateOthers.some((entry) => entry.slot === slot)) {
    const article = /^[aeiou]/i.test(slot) ? 'an' : 'a';
    return `You already have ${article} ${slot} reading for this date.`;
  }

  return '';
}

/**
 * Returns subtle visual styling metadata for a glucose reading value (mg/dl).
 */
export function getGlucoseTone(value) {
  if (value < 70) {
    return { label: 'Low', className: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  if (value <= 140) {
    return { label: 'Normal', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  }
  if (value <= 180) {
    return { label: 'Elevated', className: 'bg-sky-50 text-sky-800 border-sky-200' };
  }
  return { label: 'High', className: 'bg-rose-50 text-rose-800 border-rose-200' };
}
