import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Clock,
  PieChart,
  Power,
  PowerOff,
  Zap,
  ZapOff,
} from 'lucide-react';
import type {
  NotificationSettings,
  ScheduleData,
  StatsHistoryMap,
  StatsPeriod,
} from '../types/schedule';
import {
  computePeriodStats,
  computePowerState,
  formatCountdownHMS,
  formatDaysCountLabel,
  formatHumanDuration,
  formatShortDate,
  getDayPowerIntervals,
  timeToMinutes,
  type KyivNow,
} from '../utils/scheduleEngine';

const STATS_PERIOD_STORAGE_KEY = 'venergo:stats-period';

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
  kyivNow: KyivNow;
  notificationSettings: NotificationSettings;
  onOpenNotifications: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  schedule,
  statsHistory,
  kyivNow,
  notificationSettings,
  onOpenNotifications,
}) => {
  const [statsPeriod, setStatsPeriod] = useState<StatsPeriod>(loadSavedPeriod);

  const handleChangePeriod = (period: StatsPeriod) => {
    setStatsPeriod(period);
    try {
      localStorage.setItem(STATS_PERIOD_STORAGE_KEY, period);
    } catch {
      // ignore
    }
  };
  if (!schedule) {
    return (
      <div className="space-y-5">
        <div className="h-56 rounded-2xl bg-surface animate-pulse" />
        <div className="h-40 rounded-2xl bg-surface animate-pulse" />
      </div>
    );
  }

  const state = computePowerState(schedule, kyivNow);
  const dayIntervals = getDayPowerIntervals(schedule.intervals.today);
  const minutesUntilOutage = state.nextOutage
    ? Math.ceil(state.nextOutage.secondsUntil / 60)
    : null;
  const isApproachingOutage =
    notificationSettings.enabled &&
    notificationSettings.preOutageEnabled &&
    state.isPowerOn &&
    minutesUntilOutage !== null &&
    minutesUntilOutage <= notificationSettings.leadMinutes;

  const periodStats = computePeriodStats(statsPeriod, schedule, statsHistory, kyivNow);
  const onPercent = periodStats.availabilityPercent;
  const offPercent = periodStats.offPercent;
  const dominantPercent = Math.max(onPercent, offPercent);
  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const onStrokeLength = (onPercent / 100) * ringCircumference;

  return (
    <div className="space-y-3">
      {/* Pre-Outage Alert Banner */}
      {isApproachingOutage && state.nextOutage && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-power-warn/20 px-5 py-3.5"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle
              className="w-5 h-5 text-power-warn shrink-0"
              aria-hidden="true"
            />
            <p className="text-sm leading-snug text-ink tabular-nums">
              Отключение через {minutesUntilOutage} мин · {state.nextOutage.start} – {state.nextOutage.end}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="inline-flex items-center gap-1.5 text-xs leading-none text-ink underline underline-offset-4 hover:opacity-80 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>За {notificationSettings.leadMinutes} мин</span>
          </button>
        </div>
      )}

      {/* Главный блок статуса */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center">
          {/* Иконка, надпись, таймер до включения/выключения */}
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-on-solid ${
                  state.isPowerOn
                    ? isApproachingOutage
                      ? 'bg-power-warn'
                      : 'bg-power-on'
                    : 'bg-power-off'
                }`}
              >
                {state.isPowerOn ? (
                  <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : (
                  <ZapOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
              </div>
              <h1 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink text-balance min-w-0">
                {state.isPowerOn ? 'Есть электроэнергия' : 'Без электроэнергии'}
              </h1>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-xs leading-normal uppercase tracking-wider text-ink-muted whitespace-nowrap">
                {state.isPowerOn
                  ? state.secondsToNextChange !== null
                    ? 'До отключения'
                    : 'Статус'
                  : 'До включения'}
              </p>
              <div className="text-2xl sm:text-3xl leading-none font-bold tracking-tight tabular-nums text-ink whitespace-nowrap">
                {state.secondsToNextChange !== null
                  ? formatCountdownHMS(state.secondsToNextChange)
                  : 'Без отключений'}
              </div>
            </div>

            {state.currentWindow && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs leading-normal tabular-nums text-ink-muted">
                  <span>
                    {state.currentWindow.start} –{' '}
                    {state.currentWindow.isTomorrowEnd ? 'завтра ' : ''}
                    {state.currentWindow.end}
                  </span>
                  <span>{Math.round(state.progressPercent)}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-surface-well overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      state.isPowerOn
                        ? isApproachingOutage
                          ? 'bg-power-warn'
                          : 'bg-power-on'
                        : 'bg-power-off'
                    }`}
                    style={{ width: `${state.progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Плашка следующее включение/отключение (показывает интервал следующего события) */}
          <div className="lg:col-span-5 min-w-0">
            {state.isPowerOn ? (
              <div className="rounded-xl bg-surface-well p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs leading-normal text-ink-muted">
                  <PowerOff
                    className="w-5 h-5 text-power-off shrink-0"
                    aria-hidden="true"
                  />
                  <span>Следующее отключение</span>
                </div>

                {state.nextOutage ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="text-base sm:text-lg leading-snug font-bold tabular-nums text-ink break-words">
                      {state.nextOutage.isTomorrow ? 'Завтра, ' : ''}
                      {state.nextOutage.start} – {state.nextOutage.end}
                    </div>
                    <p className="text-xs leading-normal text-ink-muted shrink-0">
                      {formatHumanDuration(state.nextOutage.durationMinutes)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm leading-snug text-power-on">
                    {schedule.published.tomorrow ? 'Не запланировано' : 'Сегодня больше нет'}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-surface-well p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs leading-normal text-ink-muted">
                  <Power
                    className="w-5 h-5 text-power-on shrink-0"
                    aria-hidden="true"
                  />
                  <span>Следующее включение</span>
                </div>

                {state.nextRestore ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="text-base sm:text-lg leading-snug font-bold tabular-nums text-ink break-words">
                      {state.nextRestore.isTomorrow ? 'Завтра, ' : ''}
                      {state.nextRestore.time} –{' '}
                      {state.nextRestore.endIsTomorrow && !state.nextRestore.isTomorrow
                        ? 'завтра '
                        : ''}
                      {state.nextRestore.end}
                    </div>
                    <p className="text-xs leading-normal text-ink-muted shrink-0">
                      {formatHumanDuration(state.nextRestore.durationMinutes)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm leading-snug text-ink-secondary">
                    Время уточняется
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Блок 2: Интервалы на сегодня (Есть / Нет) */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
          </div>
          <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink">
            Интервалы
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {dayIntervals.map((item, idx) => {
            const sMin = timeToMinutes(item.start);
            const eMin = timeToMinutes(item.end);
            const isCurrent =
              kyivNow.minutesOfDay >= sMin && kyivNow.minutesOfDay < eMin;

            const surfaceClass = isCurrent
              ? item.isPowerOn
                ? 'bg-power-on'
                : 'bg-power-off'
              : 'bg-surface-well';

            return (
              <div
                key={`${item.start}-${item.end}-${idx}`}
                className={`rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0 ${surfaceClass}`}
              >
                <span
                  className={`text-sm leading-snug tabular-nums whitespace-nowrap min-w-0 ${
                    isCurrent ? 'text-on-solid' : 'text-ink'
                  }`}
                >
                  {item.start} – {item.end}
                </span>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <span
                    className={`text-xs sm:text-sm leading-snug ${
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
                    className={`text-xs leading-snug tabular-nums whitespace-nowrap ${
                      isCurrent ? 'text-on-solid' : 'text-ink-muted'
                    }`}
                  >
                    {formatHumanDuration(item.durationMinutes)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Блок: Статистика (Сегодня / Неделя / Месяц) */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
              <PieChart className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink whitespace-nowrap">
              Статистика
            </h2>
          </div>

          <span className="text-xs leading-normal text-ink-muted whitespace-nowrap shrink-0">
            {statsPeriod === 'today'
              ? formatShortDate(schedule.todayDate)
              : formatDaysCountLabel(periodStats.daysCount)}
          </span>
        </div>

        <div
          role="group"
          aria-label="Выбор периода статистики"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-well w-full"
        >
          {(
            [
              { id: 'today', label: 'Сегодня' },
              { id: 'week', label: 'Неделя' },
              { id: 'month', label: 'Месяц' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleChangePeriod(item.id)}
              className={`min-h-[36px] px-2 sm:px-3.5 py-1.5 text-xs sm:text-sm leading-none rounded-lg transition-colors whitespace-nowrap text-center ${
                statsPeriod === item.id
                  ? 'bg-surface text-ink shadow-xs dark:shadow-none'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
          {/* Есть */}
          <div className="rounded-xl bg-power-on p-2.5 sm:p-3 flex flex-col items-center justify-center gap-1 text-center min-w-0">
            <div className="text-xs leading-tight text-on-solid">Есть</div>
            <div className="text-base sm:text-lg leading-tight tabular-nums text-on-solid break-words">
              {formatHumanDuration(periodStats.powerOnMinutes)}
            </div>
          </div>

          {/* Нет */}
          <div className="rounded-xl bg-power-off p-2.5 sm:p-3 flex flex-col items-center justify-center gap-1 text-center min-w-0">
            <div className="text-xs leading-tight text-on-solid">Нет</div>
            <div className="text-base sm:text-lg leading-tight tabular-nums text-on-solid break-words">
              {formatHumanDuration(periodStats.outageMinutes)}
            </div>
          </div>

          {/* Диаграмма */}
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
                  r={ringRadius}
                  fill="none"
                  strokeWidth="9"
                  className="stroke-power-off"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="9"
                  strokeDasharray={`${onStrokeLength} ${ringCircumference}`}
                  strokeLinecap="butt"
                  className="stroke-power-on transition-all duration-500"
                />
              </svg>
              <span className="absolute text-sm sm:text-base leading-none tabular-nums text-ink">
                {dominantPercent}%
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
