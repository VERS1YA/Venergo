import type {
  DailyStatRecord,
  ScheduleData,
  StatsHistoryMap,
  StatsPeriod,
  TimeInterval,
} from '../types/schedule';

const KYIV_TZ = 'Europe/Kyiv';

const KYIV_NOW_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: KYIV_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const SHORT_DATE_FMT = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const SYNC_DATE_FMT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: KYIV_TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const SYNC_TIME_FMT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: KYIV_TZ,
  hour: '2-digit',
  minute: '2-digit',
});

const shortDateCache = new Map<string, string>();
const normalizedIntervalsCache = new WeakMap<TimeInterval[], TimeInterval[]>();

export interface KyivNow {
  dateStr: string;
  hours: number;
  minutes: number;
  seconds: number;
  minutesOfDay: number;
  secondsOfDay: number;
  shortTimeLabel: string;
}

export function getKyivNow(now: Date = new Date()): KyivNow {
  const parts = KYIV_NOW_FMT.formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const hours = Number(map.hour === '24' ? '0' : map.hour);
  const minutes = Number(map.minute);
  const seconds = Number(map.second);
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    dateStr,
    hours,
    minutes,
    seconds,
    minutesOfDay: hours * 60 + minutes,
    secondsOfDay: hours * 3600 + minutes * 60 + seconds,
    shortTimeLabel: `${pad(hours)}:${pad(minutes)}`,
  };
}

export function timeToMinutes(hhmm: string): number {
  if (hhmm.length === 5 && hhmm.charCodeAt(2) === 58) {
    return (
      (hhmm.charCodeAt(0) - 48) * 600 +
      (hhmm.charCodeAt(1) - 48) * 60 +
      (hhmm.charCodeAt(3) - 48) * 10 +
      (hhmm.charCodeAt(4) - 48)
    );
  }
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function normalizeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  const cached = normalizedIntervalsCache.get(intervals);
  if (cached) return cached;

  const sorted = [...intervals]
    .filter(([start, end]) => timeToMinutes(end) > timeToMinutes(start))
    .sort((a, b) => timeToMinutes(a[0]) - timeToMinutes(b[0]));

  const merged: TimeInterval[] = [];
  for (const item of sorted) {
    if (merged.length === 0) {
      merged.push([...item] as TimeInterval);
      continue;
    }
    const prev = merged[merged.length - 1];
    if (timeToMinutes(item[0]) <= timeToMinutes(prev[1])) {
      if (timeToMinutes(item[1]) > timeToMinutes(prev[1])) {
        prev[1] = item[1];
      }
    } else {
      merged.push([...item] as TimeInterval);
    }
  }
  normalizedIntervalsCache.set(intervals, merged);
  normalizedIntervalsCache.set(merged, merged);
  return merged;
}

export function formatCountdownHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatHumanDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} мин`;
  if (m === 0) return `${h} ч`;
  return `${h} ч ${m} мин`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const cached = shortDateCache.get(isoDate);
  if (cached !== undefined) return cached;
  const [y, m, d] = isoDate.split('-').map(Number);
  const formatted = SHORT_DATE_FMT.format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
  if (shortDateCache.size > 64) shortDateCache.clear();
  shortDateCache.set(isoDate, formatted);
  return formatted;
}

export function formatSyncTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return SYNC_TIME_FMT.format(date);
}

export function formatSyncDateTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return `${SYNC_DATE_FMT.format(date)}, ${SYNC_TIME_FMT.format(date)}`;
}

interface DayStats {
  outageMinutes: number;
  powerOnMinutes: number;
  intervalCount: number;
  availabilityPercent: number;
}

function computeDayStats(intervals: TimeInterval[]): DayStats {
  const norm = normalizeIntervals(intervals);
  const outageMinutes = norm.reduce(
    (sum, [start, end]) => sum + (timeToMinutes(end) - timeToMinutes(start)),
    0
  );
  const powerOnMinutes = Math.max(0, 1440 - outageMinutes);
  const availabilityPercent = Math.round((powerOnMinutes / 1440) * 100);
  return {
    outageMinutes,
    powerOnMinutes,
    intervalCount: norm.length,
    availabilityPercent,
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_HISTORY_DAYS = 90;

function isValidIsoDate(dateStr: string): boolean {
  return ISO_DATE_RE.test(dateStr);
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function pruneHistory(history: StatsHistoryMap): StatsHistoryMap {
  const keys = Object.keys(history)
    .filter((k) => isValidIsoDate(k))
    .sort()
    .slice(-MAX_HISTORY_DAYS);
  const next: StatsHistoryMap = {};
  for (const key of keys) {
    next[key] = history[key];
  }
  return next;
}

export function recordTodayStats(
  history: StatsHistoryMap,
  schedule: ScheduleData
): StatsHistoryMap {
  if (!isValidIsoDate(schedule.todayDate)) {
    return history;
  }

  const todayStats = computeDayStats(schedule.intervals.today);
  const existing = history[schedule.todayDate];
  if (
    existing &&
    existing.powerOnMinutes === todayStats.powerOnMinutes &&
    existing.outageMinutes === todayStats.outageMinutes &&
    existing.intervalCount === todayStats.intervalCount
  ) {
    return history;
  }

  const record: DailyStatRecord = {
    date: schedule.todayDate,
    powerOnMinutes: todayStats.powerOnMinutes,
    outageMinutes: todayStats.outageMinutes,
    intervalCount: todayStats.intervalCount,
    updatedAt: schedule.serverSyncedAt || schedule.fetchedAt || new Date().toISOString(),
  };

  return pruneHistory({
    ...history,
    [schedule.todayDate]: record,
  });
}

export function mergeStatsHistory(
  localHistory: StatsHistoryMap,
  serverHistory: StatsHistoryMap
): StatsHistoryMap {
  let changed = false;
  const merged: StatsHistoryMap = { ...localHistory };
  for (const [dateKey, serverRec] of Object.entries(serverHistory)) {
    if (!isValidIsoDate(dateKey) || !serverRec) continue;
    const localRec = merged[dateKey];
    if (
      !localRec ||
      (serverRec.updatedAt > localRec.updatedAt &&
        (serverRec.powerOnMinutes !== localRec.powerOnMinutes ||
          serverRec.outageMinutes !== localRec.outageMinutes ||
          serverRec.intervalCount !== localRec.intervalCount))
    ) {
      merged[dateKey] = serverRec;
      changed = true;
    }
  }
  return changed ? pruneHistory(merged) : localHistory;
}

interface PeriodStats {
  period: StatsPeriod;
  powerOnMinutes: number;
  outageMinutes: number;
  availabilityPercent: number;
  offPercent: number;
  daysCount: number;
}

export function computePeriodStats(
  period: StatsPeriod,
  schedule: ScheduleData,
  history: StatsHistoryMap,
  kyivNow: KyivNow
): PeriodStats {
  const todayStats = computeDayStats(schedule.intervals.today);
  if (period === 'today') {
    const offPercent = Math.max(0, 100 - todayStats.availabilityPercent);
    return {
      period,
      powerOnMinutes: todayStats.powerOnMinutes,
      outageMinutes: todayStats.outageMinutes,
      availabilityPercent: todayStats.availabilityPercent,
      offPercent,
      daysCount: 1,
    };
  }

  const refDate = isValidIsoDate(schedule.todayDate) ? schedule.todayDate : kyivNow.dateStr;
  const spanDays = period === 'week' ? 7 : 30;
  const startDate = shiftIsoDate(refDate, -(spanDays - 1));

  let powerOnMinutes = todayStats.powerOnMinutes;
  let outageMinutes = todayStats.outageMinutes;
  let daysCount = 1;

  for (const [dateKey, rec] of Object.entries(history)) {
    if (!isValidIsoDate(dateKey)) continue;
    if (dateKey === refDate) continue;
    if (dateKey >= startDate && dateKey <= refDate) {
      powerOnMinutes += Math.max(0, Math.min(1440, rec.powerOnMinutes));
      outageMinutes += Math.max(0, Math.min(1440, rec.outageMinutes));
      daysCount += 1;
    }
  }

  const totalMinutes = powerOnMinutes + outageMinutes;
  const availabilityPercent =
    totalMinutes > 0 ? Math.round((powerOnMinutes / totalMinutes) * 100) : 100;
  const offPercent = Math.max(0, 100 - availabilityPercent);

  return {
    period,
    powerOnMinutes,
    outageMinutes,
    availabilityPercent,
    offPercent,
    daysCount,
  };
}

export function formatDaysCountLabel(days: number): string {
  const mod10 = days % 10;
  const mod100 = days % 100;
  if (mod10 === 1 && mod100 !== 11) return `За ${days} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `За ${days} дня`;
  }
  return `За ${days} дней`;
}

interface DayPowerInterval {
  start: string;
  end: string;
  isPowerOn: boolean;
  durationMinutes: number;
}

export function getDayPowerIntervals(intervals: TimeInterval[]): DayPowerInterval[] {
  const norm = normalizeIntervals(intervals);
  const result: DayPowerInterval[] = [];
  let cursor = 0;

  for (const [startStr, endStr] of norm) {
    const startMin = timeToMinutes(startStr);
    const endMin = timeToMinutes(endStr);
    if (startMin > cursor) {
      result.push({
        start: minutesToTime(cursor),
        end: startStr,
        isPowerOn: true,
        durationMinutes: startMin - cursor,
      });
    }
    result.push({
      start: startStr,
      end: endStr,
      isPowerOn: false,
      durationMinutes: endMin - startMin,
    });
    cursor = Math.max(cursor, endMin);
  }

  if (cursor < 1440) {
    result.push({
      start: minutesToTime(cursor),
      end: '24:00',
      isPowerOn: true,
      durationMinutes: 1440 - cursor,
    });
  }

  return result;
}

interface HourlyBlock {
  hour: number;
  rangeLabel: string;
  status: 'on' | 'off' | 'partial';
  firstHalfOffMinutes: number;
  secondHalfOffMinutes: number;
  segments: DayPowerInterval[];
}

export function getHourlyBlocks(intervals: TimeInterval[]): HourlyBlock[] {
  const norm = normalizeIntervals(intervals);
  const blocks: HourlyBlock[] = [];

  for (let h = 0; h < 24; h++) {
    const hStart = h * 60;
    const hMid = hStart + 30;
    const hEnd = (h + 1) * 60;
    let firstHalfOffMinutes = 0;
    let secondHalfOffMinutes = 0;
    const segments: DayPowerInterval[] = [];
    let cursor = hStart;

    for (const [startStr, endStr] of norm) {
      const iStart = timeToMinutes(startStr);
      const iEnd = timeToMinutes(endStr);

      const o1Start = Math.max(hStart, iStart);
      const o1End = Math.min(hMid, iEnd);
      if (o1End > o1Start) {
        firstHalfOffMinutes += o1End - o1Start;
      }

      const o2Start = Math.max(hMid, iStart);
      const o2End = Math.min(hEnd, iEnd);
      if (o2End > o2Start) {
        secondHalfOffMinutes += o2End - o2Start;
      }

      const overlapStart = Math.max(hStart, iStart);
      const overlapEnd = Math.min(hEnd, iEnd);
      if (overlapEnd > overlapStart) {
        if (overlapStart > cursor) {
          segments.push({
            start: minutesToTime(cursor),
            end: minutesToTime(overlapStart),
            isPowerOn: true,
            durationMinutes: overlapStart - cursor,
          });
        }
        segments.push({
          start: minutesToTime(overlapStart),
          end: minutesToTime(overlapEnd),
          isPowerOn: false,
          durationMinutes: overlapEnd - overlapStart,
        });
        cursor = Math.max(cursor, overlapEnd);
      }
    }

    if (cursor < hEnd) {
      segments.push({
        start: minutesToTime(cursor),
        end: minutesToTime(hEnd),
        isPowerOn: true,
        durationMinutes: hEnd - cursor,
      });
    }

    const offMinutes = firstHalfOffMinutes + secondHalfOffMinutes;
    const status: 'on' | 'off' | 'partial' =
      offMinutes === 0 ? 'on' : offMinutes >= 60 ? 'off' : 'partial';

    const pad = (n: number) => String(n).padStart(2, '0');
    blocks.push({
      hour: h,
      rangeLabel: `${pad(h)}:00 – ${pad(h + 1)}:00`,
      status,
      firstHalfOffMinutes,
      secondHalfOffMinutes,
      segments,
    });
  }

  return blocks;
}

interface TimelineInspection {
  isPowerOn: boolean;
  currentWindowLabel: string;
}

export function inspectTimePoint(
  intervals: TimeInterval[],
  minutesOfDay: number
): TimelineInspection {
  const norm = normalizeIntervals(intervals);
  const m = Math.max(0, Math.min(1439, Math.floor(minutesOfDay)));

  for (const [startStr, endStr] of norm) {
    const s = timeToMinutes(startStr);
    const e = timeToMinutes(endStr);
    if (m >= s && m < e) {
      return {
        isPowerOn: false,
        currentWindowLabel: `${startStr} – ${endStr}`,
      };
    }
  }

  let prevEnd = 0;
  let nextStartLabel = '24:00';
  let foundNext = false;

  for (const [startStr, endStr] of norm) {
    const s = timeToMinutes(startStr);
    const e = timeToMinutes(endStr);
    if (e <= m) {
      prevEnd = e;
    } else if (s > m && !foundNext) {
      foundNext = true;
      nextStartLabel = startStr;
    }
  }

  return {
    isPowerOn: true,
    currentWindowLabel: `${minutesToTime(prevEnd)} – ${nextStartLabel}`,
  };
}

interface PowerStateSummary {
  isPowerOn: boolean;
  currentWindow: { start: string; end: string; isTomorrowEnd?: boolean } | null;
  currentWindowStartSec: number;
  currentWindowEndSec: number;
  secondsToNextChange: number | null;
  nextOutage: {
    start: string;
    end: string;
    isTomorrow: boolean;
    secondsUntil: number;
    durationMinutes: number;
  } | null;
  nextRestore: {
    time: string;
    isTomorrow: boolean;
    end: string;
    endIsTomorrow: boolean;
    secondsUntil: number;
    durationMinutes: number;
  } | null;
  todayStats: DayStats;
}

export function computePowerState(
  schedule: ScheduleData,
  kyivNow: KyivNow
): PowerStateSummary {
  const todayNorm = normalizeIntervals(schedule.intervals.today);
  const tomorrowNorm = schedule.published.tomorrow
    ? normalizeIntervals(schedule.intervals.tomorrow)
    : [];

  const nowSec = kyivNow.secondsOfDay;
  const todayStats = computeDayStats(todayNorm);

  // Check if currently inside an outage interval today
  let activeOutage: TimeInterval | null = null;
  for (const interval of todayNorm) {
    const sSec = timeToMinutes(interval[0]) * 60;
    const eSec = timeToMinutes(interval[1]) * 60;
    if (nowSec >= sSec && nowSec < eSec) {
      activeOutage = interval;
      break;
    }
  }

  if (activeOutage) {
    const sSec = timeToMinutes(activeOutage[0]) * 60;
    const eSec = timeToMinutes(activeOutage[1]) * 60;
    let restoreTime = activeOutage[1];
    let restoreIsTomorrow = false;
    let totalEndSec = eSec;

    // Bridge midnight if outage ends at 24:00 and tomorrow starts at 00:00
    if (activeOutage[1] === '24:00' && tomorrowNorm.length > 0 && tomorrowNorm[0][0] === '00:00') {
      restoreTime = tomorrowNorm[0][1];
      restoreIsTomorrow = true;
      totalEndSec = 86400 + timeToMinutes(tomorrowNorm[0][1]) * 60;
    }

    const secondsToRestore = Math.max(0, totalEndSec - nowSec);

    // Find next outage AFTER this active one
    let nextOutage: PowerStateSummary['nextOutage'] = null;
    for (const item of todayNorm) {
      const itemStartSec = timeToMinutes(item[0]) * 60;
      if (itemStartSec > eSec) {
        nextOutage = {
          start: item[0],
          end: item[1],
          isTomorrow: false,
          secondsUntil: itemStartSec - nowSec,
          durationMinutes: timeToMinutes(item[1]) - timeToMinutes(item[0]),
        };
        break;
      }
    }
    if (!nextOutage && tomorrowNorm.length > 0) {
      for (const item of tomorrowNorm) {
        if (restoreIsTomorrow && item[0] === '00:00') continue;
        const itemStartSec = 86400 + timeToMinutes(item[0]) * 60;
        nextOutage = {
          start: item[0],
          end: item[1],
          isTomorrow: true,
          secondsUntil: itemStartSec - nowSec,
          durationMinutes: timeToMinutes(item[1]) - timeToMinutes(item[0]),
        };
        break;
      }
    }

    const restoreStartAbsMin = (restoreIsTomorrow ? 1440 : 0) + timeToMinutes(restoreTime);
    let restoreEnd = '24:00';
    let restoreEndIsTomorrow = restoreIsTomorrow || schedule.published.tomorrow;
    if (nextOutage) {
      restoreEnd = nextOutage.start;
      restoreEndIsTomorrow = nextOutage.isTomorrow;
    }
    const restoreEndAbsMin = (restoreEndIsTomorrow ? 1440 : 0) + timeToMinutes(restoreEnd);

    return {
      isPowerOn: false,
      currentWindow: {
        start: activeOutage[0],
        end: restoreTime,
        isTomorrowEnd: restoreIsTomorrow,
      },
      currentWindowStartSec: sSec,
      currentWindowEndSec: totalEndSec,
      secondsToNextChange: secondsToRestore,
      nextOutage,
      nextRestore: {
        time: restoreTime,
        isTomorrow: restoreIsTomorrow,
        end: restoreEnd,
        endIsTomorrow: restoreEndIsTomorrow,
        secondsUntil: secondsToRestore,
        durationMinutes: Math.max(0, restoreEndAbsMin - restoreStartAbsMin),
      },
      todayStats,
    };
  }

  // Currently POWER ON!
  let prevEndSec = 0;
  let nextTodayOutage: TimeInterval | null = null;
  for (const item of todayNorm) {
    const sSec = timeToMinutes(item[0]) * 60;
    const eSec = timeToMinutes(item[1]) * 60;
    if (eSec <= nowSec) {
      prevEndSec = eSec;
    } else if (sSec > nowSec && !nextTodayOutage) {
      nextTodayOutage = item;
    }
  }

  let nextOutage: PowerStateSummary['nextOutage'] = null;
  if (nextTodayOutage) {
    const sSec = timeToMinutes(nextTodayOutage[0]) * 60;
    nextOutage = {
      start: nextTodayOutage[0],
      end: nextTodayOutage[1],
      isTomorrow: false,
      secondsUntil: sSec - nowSec,
      durationMinutes: timeToMinutes(nextTodayOutage[1]) - timeToMinutes(nextTodayOutage[0]),
    };
  } else if (tomorrowNorm.length > 0) {
    const firstTom = tomorrowNorm[0];
    const sSec = 86400 + timeToMinutes(firstTom[0]) * 60;
    nextOutage = {
      start: firstTom[0],
      end: firstTom[1],
      isTomorrow: true,
      secondsUntil: sSec - nowSec,
      durationMinutes: timeToMinutes(firstTom[1]) - timeToMinutes(firstTom[0]),
    };
  }

  let nextRestore: PowerStateSummary['nextRestore'] = null;
  if (nextOutage) {
    let rTime = nextOutage.end;
    let rIsTomorrow = nextOutage.isTomorrow;
    if (!nextOutage.isTomorrow && nextOutage.end === '24:00' && tomorrowNorm.length > 0 && tomorrowNorm[0][0] === '00:00') {
      rTime = tomorrowNorm[0][1];
      rIsTomorrow = true;
    }
    const rStartAbsMin = (rIsTomorrow ? 1440 : 0) + timeToMinutes(rTime);
    let followingOutageStart: string | null = null;
    let followingOutageIsTomorrow = rIsTomorrow;

    if (!rIsTomorrow) {
      const nextTodayAfter = todayNorm.find((i) => timeToMinutes(i[0]) > timeToMinutes(rTime));
      if (nextTodayAfter) {
        followingOutageStart = nextTodayAfter[0];
        followingOutageIsTomorrow = false;
      } else if (tomorrowNorm.length > 0) {
        followingOutageStart = tomorrowNorm[0][0];
        followingOutageIsTomorrow = true;
      }
    } else {
      const nextTomAfter = tomorrowNorm.find((i) => timeToMinutes(i[0]) > timeToMinutes(rTime));
      if (nextTomAfter) {
        followingOutageStart = nextTomAfter[0];
        followingOutageIsTomorrow = true;
      }
    }

    const rEnd = followingOutageStart ?? '24:00';
    const rEndIsTomorrow = followingOutageStart
      ? followingOutageIsTomorrow
      : rIsTomorrow || schedule.published.tomorrow;
    const rEndAbsMin = (rEndIsTomorrow ? 1440 : 0) + timeToMinutes(rEnd);

    nextRestore = {
      time: rTime,
      isTomorrow: rIsTomorrow,
      end: rEnd,
      endIsTomorrow: rEndIsTomorrow,
      secondsUntil: rStartAbsMin * 60 - nowSec,
      durationMinutes: Math.max(0, rEndAbsMin - rStartAbsMin),
    };
  }

  let currentWindowEnd = '24:00';
  let currentWindowEndSec = 86400;
  let isTomorrowEnd = false;
  if (nextOutage) {
    currentWindowEndSec =
      (nextOutage.isTomorrow ? 86400 : 0) + timeToMinutes(nextOutage.start) * 60;
    currentWindowEnd = nextOutage.start;
    isTomorrowEnd = nextOutage.isTomorrow;
  }

  return {
    isPowerOn: true,
    currentWindow: {
      start: minutesToTime(prevEndSec / 60),
      end: currentWindowEnd,
      isTomorrowEnd,
    },
    currentWindowStartSec: prevEndSec,
    currentWindowEndSec,
    secondsToNextChange: nextOutage ? nextOutage.secondsUntil : null,
    nextOutage,
    nextRestore,
    todayStats,
  };
}
