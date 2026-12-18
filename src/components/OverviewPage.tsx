import React, { useMemo, useState } from 'react';
import { Bell } from 'lucide-react';
import type {
  NotificationSettings,
  ScheduleData,
  StatsHistoryMap,
  StatsPeriod,
} from '../types/schedule';
import { useKyivMinute } from '../utils/clock';
import {
  computePeriodStats,
  computePowerState,
  formatDaysCountLabel,
  formatHumanDuration,
  formatShortDate,
  getDayPowerIntervals,
  timeToMinutes,
} from '../utils/scheduleEngine';
import {
  AnimatedAlertTriangleIcon,
  AnimatedClockIcon,
  AnimatedPieChartIcon,
  AnimatedPowerIcon,
  AnimatedPowerOffIcon,
  AnimatedZapIcon,
  AnimatedZapOffIcon,
} from './AnimatedIcons';
import { PowerCountdown } from './PowerCountdown';

const STATS_PERIOD_STORAGE_KEY = 'venergo:stats-period';
const RING_RADIUS = 36;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const PERIOD_OPTIONS: ReadonlyArray<{ id: StatsPeriod; label: string }> = [
  { id: 'today', label: 'Сегодня' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
];

function loadSavedPeriod(): StatsPeriod {
  try {
    const saved = localStorage.getItem(STATS_PERIOD_STORAGE_KEY);
    if (saved === 'today' || saved === 'week' || saved === 'month') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'today';
}

interface OverviewPageProps {
  schedule: ScheduleData | null;
  statsHistory: StatsHistoryMap;
  notificationSettings: NotificationSettings;
  onOpenNotifications: () => void;
}

export const OverviewPage = React.memo<OverviewPageProps>(
  ({ schedule, statsHistory, notificationSettings, onOpenNotifications }) => {
    const kyivMinute = useKyivMinute();
    const [statsPeriod, setStatsPeriod] = useState<StatsPeriod>(loadSavedPeriod);

    const handleChangePeriod = (period: StatsPeriod) => {
      setStatsPeriod(period);
      try {
        localStorage.setItem(STATS_PERIOD_STORAGE_KEY, period);
      } catch {
        // ignore
      }
    };

    const state = useMemo(
      () => (schedule ? computePowerState(schedule, kyivMinute) : null),
      [schedule, kyivMinute]
    );

    const dayIntervals = useMemo(() => {
      if (!schedule) return [];
      return getDayPowerIntervals(schedule.intervals.today).map((item) => ({
        ...item,
        sMin: timeToMinutes(item.start),
        eMin: timeToMinutes(item.end),
        durationLabel: formatHumanDuration(item.durationMinutes),
      }));
    }, [schedule]);

    const periodStats = useMemo(
      () =>
        schedule
          ? computePeriodStats(statsPeriod, schedule, statsHistory, kyivMinute)
          : null,
      [statsPeriod, schedule, statsHistory, kyivMinute.dateStr]
    );

    if (!schedule || !state || !periodStats) {
      return (
        <div className="space-y-5">
          <div className="h-56 rounded-2xl bg-surface animate-pulse" />
          <div className="h-40 rounded-2xl bg-surface animate-pulse" />
        </div>
      );
    }

    const minutesUntilOutage = state.nextOutage
      ? Math.ceil(state.nextOutage.secondsUntil / 60)
      : null;
    const isApproachingOutage =
      notificationSettings.enabled &&
      notificationSettings.preOutageEnabled &&
      state.isPowerOn &&
      minutesUntilOutage !== null &&
      minutesUntilOutage <= notificationSettings.leadMinutes;

    const onPercent = periodStats.availabilityPercent;
    const offPercent = periodStats.offPercent;
    const dominantPercent = Math.max(onPercent, offPercent);
    const onStrokeLength = (onPercent / 100) * RING_CIRCUMFERENCE;

    const statusBgClass = state.isPowerOn
      ? isApproachingOutage
        ? 'bg-power-warn'
        : 'bg-power-on'
      : 'bg-power-off';
    const statusStrokeClass = state.isPowerOn
      ? isApproachingOutage
        ? 'stroke-power-warn'
        : 'stroke-power-on'
      : 'stroke-power-off';
    const countdownLabel = state.isPowerOn
      ? state.secondsToNextChange !== null
        ? 'До отключения'
        : 'Статус'
      : 'До включения';

    const periodDateLabel =
      statsPeriod === 'today'
        ? formatShortDate(schedule.todayDate)
        : formatDaysCountLabel(periodStats.daysCount);
    const powerOnLabel = formatHumanDuration(periodStats.powerOnMinutes);
    const outageLabel = formatHumanDuration(periodStats.outageMinutes);
    const periodIndex =
      statsPeriod === 'today' ? 0 : statsPeriod === 'week' ? 1 : 2;
    const periodThumbShift =
      periodIndex === 0
        ? 'translate-x-0'
        : periodIndex === 1
        ? 'translate-x-full'
        : 'translate-x-[200%]';

    return (
      <div className="space-y-3">
        {isApproachingOutage && state.nextOutage && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-power-warn/20 px-4 py-3 venergo-banner-enter"
          >
            <div className="flex items-center gap-3">
              <AnimatedAlertTriangleIcon className="w-5 h-5 text-power-warn shrink-0" />
              <p className="text-sm text-ink tabular-nums">
                Отключение через {minutesUntilOutage} мин · {state.nextOutage.start} –{' '}
                {state.nextOutage.end}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenNotifications}
              className="inline-flex items-center gap-1.5 text-sm text-ink underline underline-offset-4 hover:opacity-80 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>За {notificationSettings.leadMinutes} мин</span>
            </button>
          </div>
        )}

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 venergo-section-enter">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center">
            <div className="lg:col-span-7 space-y-3 min-w-0">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-on-solid transition-colors duration-300 venergo-icon-box ${statusBgClass}`}
                >
                  <span
                    key={state.isPowerOn ? 'on' : 'off'}
                    className="flex items-center justify-center venergo-icon-pop"
                  >
                    {state.isPowerOn ? <AnimatedZapIcon /> : <AnimatedZapOffIcon />}
                  </span>
                </div>
                <h1 className="text-xl leading-tight font-bold text-ink text-balance min-w-0">
                  {state.isPowerOn ? 'Есть электроэнергия' : 'Без электроэнергии'}
                </h1>
              </div>

              <PowerCountdown
                dateStr={kyivMinute.dateStr}
                fallbackSecondsOfDay={kyivMinute.secondsOfDay}
                label={countdownLabel}
                hasNextChange={state.secondsToNextChange !== null}
                windowStartSec={state.currentWindowStartSec}
                windowEndSec={state.currentWindowEndSec}
                rangeStart={state.currentWindow?.start ?? null}
                rangeEnd={state.currentWindow?.end ?? null}
                isTomorrowEnd={state.currentWindow?.isTomorrowEnd}
                strokeClass={statusStrokeClass}
                trackClass="bg-surface-well"
                variant="overview"
              />
            </div>

            <div className="lg:col-span-5 min-w-0">
              {state.isPowerOn ? (
                <div
                  key="on"
                  className="rounded-xl bg-surface-well p-3.5 space-y-1.5 venergo-fade-up"
                >
                  <div className="flex items-center gap-2 text-sm uppercase text-ink-muted">
                    <AnimatedPowerOffIcon className="w-5 h-5 text-power-off shrink-0" />
                    <span>Следующее отключение</span>
                  </div>

                  {state.nextOutage ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div className="text-sm tabular-nums text-ink break-words">
                        {state.nextOutage.isTomorrow ? 'Завтра, ' : ''}
                        {state.nextOutage.start} – {state.nextOutage.end}
                      </div>
                      <p className="text-sm text-ink-muted shrink-0">
                        {formatHumanDuration(state.nextOutage.durationMinutes)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-power-on">
                      {schedule.published.tomorrow
                        ? 'Не запланировано'
                        : 'Сегодня больше нет'}
                    </p>
                  )}
                </div>
              ) : (
                <div
                  key="off"
                  className="rounded-xl bg-surface-well p-3.5 space-y-1.5 venergo-fade-up"
                >
                  <div className="flex items-center gap-2 text-sm uppercase text-ink-muted">
                    <AnimatedPowerIcon className="w-5 h-5 text-power-on shrink-0" />
                    <span>Следующее включение</span>
                  </div>

                  {state.nextRestore ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div className="text-sm tabular-nums text-ink break-words">
                        {state.nextRestore.isTomorrow ? 'Завтра, ' : ''}
                        {state.nextRestore.time} –{' '}
                        {state.nextRestore.endIsTomorrow && !state.nextRestore.isTomorrow
                          ? 'завтра '
                          : ''}
                        {state.nextRestore.end}
                      </div>
                      <p className="text-sm text-ink-muted shrink-0">
                        {formatHumanDuration(state.nextRestore.durationMinutes)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-ink-secondary">Время уточняется</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3 venergo-section-enter venergo-delay-1">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
              <AnimatedClockIcon />
            </div>
            <h2 className="text-xl leading-tight font-bold text-ink">Интервалы</h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {dayIntervals.map((item, idx) => {
              const isCurrent =
                kyivMinute.minutesOfDay >= item.sMin &&
                kyivMinute.minutesOfDay < item.eMin;
              const surfaceClass = isCurrent
                ? item.isPowerOn
                  ? 'bg-power-on'
                  : 'bg-power-off'
                : 'bg-surface-well';

              return (
                <div
                  key={`${item.start}-${item.end}-${idx}`}
                  className={`rounded-xl px-2.5 py-2.5 sm:px-3.5 sm:py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0 transition-[translate,background-color] duration-200 hover:-translate-y-px ${surfaceClass}`}
                >
                  <span
                    className={`text-sm tabular-nums whitespace-nowrap min-w-0 ${
                      isCurrent ? 'text-on-solid' : 'text-ink'
                    }`}
                  >
                    {item.start} – {item.end}
                  </span>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 shrink-0">
                    <span
                      className={`text-sm ${
                        isCurrent
                          ? 'text-on-solid'
                          : item.isPowerOn
                          ? 'text-power-on'
                          : 'text-power-off'
                      }`}
                    >
                      {item.isPowerOn ? 'Есть' : 'Нет'}
                    </span>
                    <span
                      className={`text-sm tabular-nums whitespace-nowrap ${
                        isCurrent ? 'text-on-solid' : 'text-ink-muted'
                      }`}
                    >
                      {item.durationLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3 venergo-section-enter venergo-delay-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
                <AnimatedPieChartIcon />
              </div>
              <h2 className="text-xl leading-tight font-bold text-ink whitespace-nowrap">
                Статистика
              </h2>
            </div>

            <span
              key={`${statsPeriod}-${periodDateLabel}`}
              className="text-sm text-ink-muted whitespace-nowrap shrink-0 venergo-fade-up"
            >
              {periodDateLabel}
            </span>
          </div>

          <div
            role="group"
            aria-label="Выбор периода статистики"
            className="relative grid grid-cols-3 p-1 rounded-xl bg-surface-well w-full"
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-surface shadow-xs dark:shadow-none pointer-events-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${periodThumbShift}`}
            />
            {PERIOD_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleChangePeriod(item.id)}
                className={`relative z-10 flex items-center justify-center min-h-[40px] px-2 sm:px-3.5 py-2 text-sm rounded-lg transition-[color,scale] duration-150 active:scale-[0.97] whitespace-nowrap text-center cursor-pointer ${
                  statsPeriod === item.id
                    ? 'text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
            <div className="rounded-xl bg-power-on px-2 py-3 sm:p-3 flex flex-col items-center justify-center gap-0.5 text-center min-w-0">
              <div className="text-sm text-on-solid">Есть</div>
              <div
                key={`${statsPeriod}-${powerOnLabel}`}
                className="text-sm tabular-nums text-on-solid break-words venergo-fade-up"
              >
                {powerOnLabel}
              </div>
            </div>

            <div className="rounded-xl bg-power-off px-2 py-3 sm:p-3 flex flex-col items-center justify-center gap-0.5 text-center min-w-0">
              <div className="text-sm text-on-solid">Нет</div>
              <div
                key={`${statsPeriod}-${outageLabel}`}
                className="text-sm tabular-nums text-on-solid break-words venergo-fade-up"
              >
                {outageLabel}
              </div>
            </div>

            <div className="rounded-xl bg-surface-well p-2.5 sm:p-3 flex items-center justify-center min-w-0">
              <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 flex items-center justify-center">
                <svg
                  viewBox="0 0 96 96"
                  className="w-16 h-16 sm:w-[72px] sm:h-[72px] -rotate-90"
                  aria-label={`Есть ${onPercent}%, нет ${offPercent}%`}
                >
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_RADIUS}
                    fill="none"
                    strokeWidth="9"
                    className="stroke-power-off"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_RADIUS}
                    fill="none"
                    strokeWidth="9"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={RING_CIRCUMFERENCE - onStrokeLength}
                    strokeLinecap="butt"
                    className="stroke-power-on transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                </svg>
                <span
                  key={`${statsPeriod}-${dominantPercent}`}
                  className="absolute text-sm tabular-nums text-ink venergo-fade-up"
                >
                  {dominantPercent}%
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }
);
