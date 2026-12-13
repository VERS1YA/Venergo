import React from 'react';
import {
  AlertTriangle,
  Bell,
  Power,
  PowerOff,
  Zap,
  ZapOff,
} from 'lucide-react';
import type { NotificationSettings, ScheduleData } from '../types/schedule';
import {
  computePowerState,
  formatCountdownHMS,
  formatHumanDuration,
  getDayPowerIntervals,
  timeToMinutes,
  type KyivNow,
} from '../utils/scheduleEngine';

interface OverviewPageProps {
  schedule: ScheduleData | null;
  kyivNow: KyivNow;
  notificationSettings: NotificationSettings;
  onOpenNotifications: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  schedule,
  kyivNow,
  notificationSettings,
  onOpenNotifications,
}) => {
  if (!schedule) {
    return (
      <div className="space-y-5">
        <div className="h-56 rounded-2xl bg-[#E5D9C6] dark:bg-[#1C1C1F] animate-pulse" />
        <div className="h-40 rounded-2xl bg-[#E5D9C6] dark:bg-[#1C1C1F] animate-pulse" />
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

  const onPercent = state.todayStats.availabilityPercent;
  const offPercent = Math.max(0, 100 - onPercent);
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
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-amber-500/15 px-5 py-3.5"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle
              className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <p className="type-body text-amber-950 dark:text-amber-100">
              Отключение через {minutesUntilOutage} мин ·{' '}
              <span className="font-mono">
                {state.nextOutage.start} – {state.nextOutage.end}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="inline-flex items-center gap-1.5 type-caption text-amber-900 dark:text-amber-200 underline underline-offset-4 hover:opacity-80 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>За {notificationSettings.leadMinutes} мин</span>
          </button>
        </div>
      )}

      {/* Главный блок статуса */}
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center">
          {/* Иконка, надпись, таймер до включения/выключения */}
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  state.isPowerOn
                    ? isApproachingOutage
                      ? 'bg-amber-500/20 text-amber-500 dark:text-amber-400'
                      : 'bg-green-500/30 text-green-700 dark:bg-green-500/25 dark:text-green-400'
                    : 'bg-red-500/30 text-red-700 dark:bg-red-500/25 dark:text-red-400'
                }`}
              >
                {state.isPowerOn ? (
                  <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : (
                  <ZapOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
              </div>
              <h1 className="font-display type-heading tracking-tight text-[#3D281E] dark:text-white text-balance min-w-0">
                {state.isPowerOn ? 'Есть электроэнергия' : 'Без электроэнергии'}
              </h1>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="type-caption uppercase tracking-wider text-[#6E5444] dark:text-neutral-400 whitespace-nowrap">
                {state.isPowerOn
                  ? state.secondsToNextChange !== null
                    ? 'До отключения'
                    : 'Статус'
                  : 'До включения'}
              </p>
              <div className="font-mono type-heading tracking-tight text-[#3D281E] dark:text-white whitespace-nowrap">
                {state.secondsToNextChange !== null
                  ? formatCountdownHMS(state.secondsToNextChange)
                  : 'Без отключений'}
              </div>
            </div>

            {state.currentWindow && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between type-caption text-[#6E5444] dark:text-neutral-400 font-mono">
                  <span>
                    {state.currentWindow.start} –{' '}
                    {state.currentWindow.isTomorrowEnd ? 'завтра ' : ''}
                    {state.currentWindow.end}
                  </span>
                  <span>{Math.round(state.progressPercent)}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#DCCEB8] dark:bg-[#141416] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      state.isPowerOn
                        ? isApproachingOutage
                          ? 'bg-amber-500'
                          : 'bg-green-500'
                        : 'bg-red-500'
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
              <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 sm:p-4 space-y-1.5">
                <div className="flex items-center gap-2 type-caption uppercase tracking-wider text-[#6E5444] dark:text-neutral-400">
                  <PowerOff
                    className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Следующее отключение</span>
                </div>

                {state.nextOutage ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="font-mono type-heading text-[#3D281E] dark:text-white break-words">
                      {state.nextOutage.isTomorrow ? 'Завтра, ' : ''}
                      {state.nextOutage.start} – {state.nextOutage.end}
                    </div>
                    <p className="type-caption text-[#6E5444] dark:text-neutral-400 shrink-0">
                      {formatHumanDuration(state.nextOutage.durationMinutes)}
                    </p>
                  </div>
                ) : (
                  <p className="type-body text-green-700 dark:text-green-400">
                    {schedule.published.tomorrow ? 'Не запланировано' : 'Сегодня больше нет'}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 sm:p-4 space-y-1.5">
                <div className="flex items-center gap-2 type-caption uppercase tracking-wider text-[#6E5444] dark:text-neutral-400">
                  <Power
                    className="w-5 h-5 text-green-700 dark:text-green-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Следующее включение</span>
                </div>

                {state.nextRestore ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="font-mono type-heading text-[#3D281E] dark:text-white break-words">
                      {state.nextRestore.isTomorrow ? 'Завтра, ' : ''}
                      {state.nextRestore.time} –{' '}
                      {state.nextRestore.endIsTomorrow && !state.nextRestore.isTomorrow
                        ? 'завтра '
                        : ''}
                      {state.nextRestore.end}
                    </div>
                    <p className="type-caption text-[#6E5444] dark:text-neutral-400 shrink-0">
                      {formatHumanDuration(state.nextRestore.durationMinutes)}
                    </p>
                  </div>
                ) : (
                  <p className="type-body text-[#5A4234] dark:text-neutral-300">
                    Время уточняется
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Блок 2: Интервалы на сегодня (Есть / Нет) */}
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-3.5 sm:p-4 space-y-2.5">
        <h2 className="font-display type-heading text-[#3D281E] dark:text-white">
          Интервалы
        </h2>

        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          {dayIntervals.map((item, idx) => {
            const sMin = timeToMinutes(item.start);
            const eMin = timeToMinutes(item.end);
            const isCurrent =
              kyivNow.minutesOfDay >= sMin && kyivNow.minutesOfDay < eMin;

            const surfaceClass = isCurrent
              ? item.isPowerOn
                ? 'bg-green-500/30 dark:bg-green-500/25'
                : 'bg-red-500/30 dark:bg-red-500/25'
              : 'bg-[#DCCEB8] dark:bg-[#141416]';

            return (
              <div
                key={`${item.start}-${item.end}-${idx}`}
                className={`rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0 ${surfaceClass}`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${
                      item.isPowerOn ? 'bg-green-500' : 'bg-red-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-mono type-body text-[#3D281E] dark:text-white whitespace-nowrap">
                    {item.start} – {item.end}
                  </span>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <span
                    className={`type-body ${
                      item.isPowerOn
                        ? 'text-green-700 dark:text-green-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {item.isPowerOn ? 'Есть' : 'Нет'}
                  </span>
                  <span className="font-mono type-caption text-[#6E5444] dark:text-neutral-400 whitespace-nowrap">
                    {formatHumanDuration(item.durationMinutes)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Блок: Сегодня (3 блока в одну строку: Есть, Нет, Диаграмма) */}
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-3.5 sm:p-4 space-y-2.5">
        <h2 className="font-display type-heading text-[#3D281E] dark:text-white">
          Сегодня
        </h2>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
          {/* Есть */}
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-2.5 sm:p-3 flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 type-body text-[#6E5444] dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" />
              <span>Есть</span>
            </div>
            <div className="flex-1 flex items-center justify-center text-center font-mono type-body font-bold text-[#3D281E] dark:text-white leading-tight break-words">
              {formatHumanDuration(state.todayStats.powerOnMinutes)}
            </div>
          </div>

          {/* Нет */}
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-2.5 sm:p-3 flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 type-body text-[#6E5444] dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
              <span>Нет</span>
            </div>
            <div className="flex-1 flex items-center justify-center text-center font-mono type-body font-bold text-[#3D281E] dark:text-white leading-tight break-words">
              {formatHumanDuration(state.todayStats.outageMinutes)}
            </div>
          </div>

          {/* Диаграмма */}
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-2.5 sm:p-3 flex items-center justify-center min-w-0">
            <div className="relative w-14 h-14 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 96 96"
                className="w-14 h-14 sm:w-20 sm:h-20 -rotate-90"
                aria-label={`Есть ${onPercent}%, нет ${offPercent}%`}
              >
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="10"
                  className="stroke-red-500"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="10"
                  strokeDasharray={`${onStrokeLength} ${ringCircumference}`}
                  strokeLinecap="butt"
                  className="stroke-green-500 transition-all duration-500"
                />
              </svg>
              <span className="absolute font-mono type-body text-[#3D281E] dark:text-white">
                {dominantPercent}%
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
