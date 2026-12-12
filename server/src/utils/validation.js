export const ALLOWED_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

export const SLOT_ORDER_SQL = `
  CASE slot
    WHEN 'Morning (fasting)' THEN 1
    WHEN 'After breakfast' THEN 2
    WHEN 'After lunch' THEN 3
    WHEN 'After dinner' THEN 4
    ELSE 5
  END
`;

/**
 * Formats a Date object as local YYYY-MM-DD.
 */
export function formatLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));

  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() + 1 === month &&
    utc.getUTCDate() === day
  );
}

/**
 * Formats the exact duplicate-slot error message required by the assignment.
 */
export function getDuplicateSlotMessage(slot) {
  const article = /^[aeiou]/i.test(slot) ? 'an' : 'a';
  return `You already have ${article} ${slot} reading for this date.`;
}

/**
 * Validates and normalizes reading input fields (`date`, `slot`, `value`).
 * Returns `{ value, date, slot }` or throws an error message string via callback/return.
 */
export function validateReadingInput(payload, todayStr = formatLocalDate()) {
  const date = typeof payload?.date === 'string' ? payload.date.trim() : '';
  const slot = typeof payload?.slot === 'string' ? payload.slot.trim() : '';
  const rawValue = payload?.value;

  if (!date || !isValidDateString(date)) {
    return { error: 'Please select a valid date.' };
  }

  if (date > todayStr) {
    return { error: 'Date cannot be in the future.' };
  }

  if (!ALLOWED_SLOTS.includes(slot)) {
    return { error: 'Please select a valid time slot.' };
  }

  if (
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === 'string' && rawValue.trim() === '')
  ) {
    return { error: 'Please enter a glucose value.' };
  }

  if (typeof rawValue === 'boolean' || Array.isArray(rawValue)) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  let parsedValue;
  if (typeof rawValue === 'number') {
    if (!Number.isInteger(rawValue)) {
      return { error: 'Value must be between 40 and 600 mg/dl.' };
    }
    parsedValue = rawValue;
  } else if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      return { error: 'Value must be between 40 and 600 mg/dl.' };
    }
    parsedValue = Number(trimmed);
  } else {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  if (!Number.isInteger(parsedValue) || parsedValue < 40 || parsedValue > 600) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  return {
    data: {
      date,
      slot,
      value: parsedValue,
    },
  };
}
