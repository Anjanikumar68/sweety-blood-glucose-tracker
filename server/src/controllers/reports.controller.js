import { query } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { getCachedReport, setCachedReport } from '../utils/reportCache.js';
import {
  formatLocalDate,
  isValidDateString,
  SLOT_ORDER_SQL,
} from '../utils/validation.js';

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Computes exact YYYY-MM-DD boundaries for Daily, Month-to-date, and Previous Monthly reports.
 */
export function getReportDateRanges(selectedDate) {
  const [year, month] = selectedDate.split('-').map(Number);

  const monthStart = `${year}-${pad2(month)}-01`;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const prevMonthStart = `${prevYear}-${pad2(prevMonth)}-01`;
  const prevMonthEnd = `${prevYear}-${pad2(prevMonth)}-${pad2(prevLastDay)}`;

  return {
    daily: { startDate: selectedDate, endDate: selectedDate },
    monthToDate: { startDate: monthStart, endDate: selectedDate },
    monthly: { startDate: prevMonthStart, endDate: prevMonthEnd },
  };
}

async function getRangeSummary(userId, startDate, endDate) {
  const { rows } = await query(
    `SELECT
       MAX(value) AS highest,
       MIN(value) AS lowest,
       ROUND(AVG(value)::numeric, 1)::float AS average,
       COUNT(*)::int AS count
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, startDate, endDate]
  );

  const stats = rows[0];
  if (!stats || stats.count === 0) {
    return {
      startDate,
      endDate,
      highest: null,
      lowest: null,
      average: null,
      count: 0,
    };
  }

  return {
    startDate,
    endDate,
    highest: stats.highest,
    lowest: stats.lowest,
    average: Number(stats.average),
    count: stats.count,
  };
}

async function getDailyTrendSeries(userId, startDate, endDate) {
  const { rows } = await query(
    `SELECT
       reading_date AS date,
       MAX(value) AS highest,
       MIN(value) AS lowest,
       ROUND(AVG(value)::numeric, 1)::float AS average,
       COUNT(*)::int AS count
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
     GROUP BY reading_date
     ORDER BY reading_date ASC`,
    [userId, startDate, endDate]
  );

  return rows.map((row) => ({
    date: row.date,
    highest: row.highest,
    lowest: row.lowest,
    average: Number(row.average),
    count: row.count,
  }));
}

/**
 * Builds Daily (with slot list), Month-to-date, Previous Monthly reports, and chart trend series for a user.
 */
export async function buildUserReports(userId, selectedDate) {
  const ranges = getReportDateRanges(selectedDate);

  const [
    dailySummary,
    monthToDateSummary,
    monthlySummary,
    dailyReadingsResult,
    monthToDateTrend,
    monthlyTrend,
  ] = await Promise.all([
    getRangeSummary(userId, ranges.daily.startDate, ranges.daily.endDate),
    getRangeSummary(
      userId,
      ranges.monthToDate.startDate,
      ranges.monthToDate.endDate
    ),
    getRangeSummary(userId, ranges.monthly.startDate, ranges.monthly.endDate),
    query(
      `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
       FROM readings
       WHERE user_id = $1 AND reading_date = $2
       ORDER BY ${SLOT_ORDER_SQL}`,
      [userId, selectedDate]
    ),
    getDailyTrendSeries(
      userId,
      ranges.monthToDate.startDate,
      ranges.monthToDate.endDate
    ),
    getDailyTrendSeries(
      userId,
      ranges.monthly.startDate,
      ranges.monthly.endDate
    ),
  ]);

  return {
    selectedDate,
    daily: {
      ...dailySummary,
      readings: dailyReadingsResult.rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        date: row.reading_date,
        slot: row.slot,
        value: row.value,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    },
    monthToDate: monthToDateSummary,
    monthly: monthlySummary,
    chart: {
      monthToDate: monthToDateTrend,
      monthly: monthlyTrend,
    },
  };
}

/**
 * Returns report data from Redis cache when available, otherwise computes from PostgreSQL and caches it.
 */
export async function getReportsWithCache(userId, selectedDate) {
  const cached = await getCachedReport(userId, selectedDate);
  if (cached) {
    return { report: cached, cacheStatus: 'HIT' };
  }

  const report = await buildUserReports(userId, selectedDate);
  await setCachedReport(userId, selectedDate, report);
  return { report, cacheStatus: 'MISS' };
}

/**
 * Returns Daily (with slot list), Month-to-date, Previous Monthly reports, and chart trend series.
 */
export async function getReports(req, res) {
  const selectedDate =
    typeof req.query.date === 'string' && req.query.date.trim() !== ''
      ? req.query.date.trim()
      : formatLocalDate();

  if (!isValidDateString(selectedDate)) {
    throw new AppError(400, 'Please provide a valid date in YYYY-MM-DD format.');
  }

  const { report, cacheStatus } = await getReportsWithCache(req.user.id, selectedDate);
  res.set('X-Cache', cacheStatus);
  res.json(report);
}
