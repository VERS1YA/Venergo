import React from 'react';
import { RefreshCw, Zap, ZapOff } from 'lucide-react';
import type { ScheduleData } from '../types/schedule';
import {
  computePowerState,
  formatCountdownHMS,
  formatHumanDuration,
  normalizeIntervals,
  type KyivNow,
} from '../utils/scheduleEngine';
import { TimelineTrack } from './TimelineTrack';

export type WidgetPreset = 'status' | 'timeline';

interface WidgetCardProps {
  preset: WidgetPreset;
  schedule: ScheduleData | null;
  kyivNow: KyivNow;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onOpenApp?: () => void;
  embeddedSurface?: boolean;
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  preset,
  schedule,
  kyivNow,
  onRefresh,
  isRefreshing = false,
  onOpenApp,
  embeddedSurface = false,
}) => {
  const surfaceClass = embeddedSurface
    ? 'bg-surface shadow-xs dark:shadow-none'
    : 'bg-surface-well';
  const innerSurfaceClass = embeddedSurface
    ? 'bg-surface-well'
    : 'bg-surface';

  if (!schedule) {
    return (
      <div className={`rounded-2xl ${surfaceClass} p-4 space-y-3`}>
        <div className="text-sm leading-normal text-ink-muted">
          Загрузка графика 6.1...
        </div>
      </div>
    );
  }

  const state = computePowerState(schedule, kyivNow);
  const todayNorm = normalizeIntervals(schedule.intervals.today);

  return (
    <div className={`rounded-2xl ${surfaceClass} p-4 space-y-3 w-full`}>
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenApp}
          disabled={!onOpenApp}
          className={`flex items-center gap-2.5 min-w-0 text-left ${
            onOpenApp ? 'cursor-pointer hover:opacity-85 transition-opacity' : 'cursor-default'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-on-solid ${
              state.isPowerOn ? 'bg-power-on' : 'bg-power-off'
            }`}
          >
            {state.isPowerOn ? (
              <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
            ) : (
              <ZapOff className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm sm:text-base leading-tight font-bold tracking-tight text-ink truncate">
              {preset === 'timeline'
                ? `График ${schedule.queue} · ${state.todayStats.availabilityPercent}%`
                : `Venergo · ${schedule.queue}`}
            </p>
            <p
              className={`text-xs leading-tight truncate ${
                state.isPowerOn ? 'text-power-on' : 'text-power-off'
              }`}
            >
              {state.isPowerOn ? 'Есть электроэнергия' : 'Без электроэнергии'}
            </p>
          </div>
        </button>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Обновить"
            className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${innerSurfaceClass} text-ink hover:bg-surface-hover disabled:opacity-60 transition-colors shrink-0`}
          >
            <RefreshCw
              className={`w-5 h-5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {preset === 'status' ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-xs leading-normal uppercase tracking-wider text-ink-muted">
              {state.isPowerOn
                ? state.secondsToNextChange !== null
                  ? 'До отключения'
                  : 'Статус'
                : 'До включения'}
            </span>
            <span className="text-xl sm:text-2xl leading-none font-bold tracking-tight tabular-nums text-ink">
              {state.secondsToNextChange !== null
                ? formatCountdownHMS(state.secondsToNextChange)
                : 'Без отключений'}
            </span>
          </div>

          {state.currentWindow && (
            <div className="space-y-1">
              <div className={`h-2 w-full rounded-full ${innerSurfaceClass} overflow-hidden`}>
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    state.isPowerOn ? 'bg-power-on' : 'bg-power-off'
                  }`}
                  style={{ width: `${state.progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs leading-normal tabular-nums text-ink-muted">
                <span>
                  {state.currentWindow.start} –{' '}
                  {state.currentWindow.isTomorrowEnd ? 'завтра ' : ''}
                  {state.currentWindow.end}
                </span>
                <span>{Math.round(state.progressPercent)}%</span>
              </div>
            </div>
          )}

          <div className={`rounded-xl ${innerSurfaceClass} p-3 space-y-1`}>
            <p className="text-xs leading-normal text-ink-muted">
              {state.isPowerOn ? 'Следующее отключение' : 'Следующее включение'}
            </p>
            {state.isPowerOn ? (
              state.nextOutage ? (
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-sm sm:text-base leading-snug font-bold tabular-nums text-ink">
                    {state.nextOutage.isTomorrow ? 'Завтра, ' : ''}
                    {state.nextOutage.start} – {state.nextOutage.end}
                  </span>
                  <span className="text-xs leading-normal text-ink-muted shrink-0">
                    {formatHumanDuration(state.nextOutage.durationMinutes)}
                  </span>
                </div>
              ) : (
                <p className="text-sm leading-snug text-power-on">
                  {schedule.published.tomorrow ? 'Не запланировано' : 'Сегодня больше нет'}
                </p>
              )
            ) : state.nextRestore ? (
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-sm sm:text-base leading-snug font-bold tabular-nums text-ink">
                  {state.nextRestore.isTomorrow ? 'Завтра, ' : ''}
                  {state.nextRestore.time} –{' '}
                  {state.nextRestore.endIsTomorrow && !state.nextRestore.isTomorrow
                    ? 'завтра '
                    : ''}
                  {state.nextRestore.end}
                </span>
                <span className="text-xs leading-normal text-ink-muted shrink-0">
                  {formatHumanDuration(state.nextRestore.durationMinutes)}
                </span>
              </div>
            ) : (
              <p className="text-sm leading-snug text-ink-secondary">
                Время уточняется
              </p>
            )}
          </div>
        </>
      ) : (
        <TimelineTrack
          intervals={todayNorm}
          currentMinutes={kyivNow.minutesOfDay}
          compact
        />
      )}
    </div>
  );
};
