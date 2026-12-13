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
    ? 'bg-[#E5D9C6] shadow-sm dark:shadow-none dark:bg-[#1C1C1F]'
    : 'bg-[#DCCEB8] dark:bg-[#141416]';
  const innerSurfaceClass = embeddedSurface
    ? 'bg-[#DCCEB8] dark:bg-[#141416]'
    : 'bg-[#E5D9C6] dark:bg-[#1C1C1F]';

  if (!schedule) {
    return (
      <div className={`rounded-2xl ${surfaceClass} p-4 space-y-3`}>
        <div className="type-body text-[#6E5444] dark:text-neutral-400">
          Загрузка графика 6.1...
        </div>
      </div>
    );
  }

  const state = computePowerState(schedule, kyivNow);
  const todayNorm = normalizeIntervals(schedule.intervals.today);

  return (
    <div className={`rounded-2xl ${surfaceClass} p-4 space-y-3 w-full`}>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenApp}
          disabled={!onOpenApp}
          className={`flex items-center gap-2.5 min-w-0 text-left ${
            onOpenApp ? 'cursor-pointer hover:opacity-85 transition-opacity' : 'cursor-default'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              state.isPowerOn
                ? 'bg-green-500/30 text-green-700 dark:bg-green-500/25 dark:text-green-400'
                : 'bg-red-500/30 text-red-700 dark:bg-red-500/25 dark:text-red-400'
            }`}
          >
            {state.isPowerOn ? (
              <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
            ) : (
              <ZapOff className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display type-body font-bold text-[#3D281E] dark:text-white truncate">
              {preset === 'timeline'
                ? `График ${schedule.queue} · ${state.todayStats.availabilityPercent}%`
                : `Venergo · ${schedule.queue}`}
            </p>
            <p
              className={`type-caption truncate ${
                state.isPowerOn
                  ? 'text-green-700 dark:text-green-400'
                  : 'text-red-700 dark:text-red-400'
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
            className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${innerSurfaceClass} text-[#3D281E] dark:text-neutral-200 hover:bg-[#D2C2A8] dark:hover:bg-neutral-800 disabled:opacity-60 transition-colors shrink-0`}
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
          <div className="flex items-baseline justify-between gap-3">
            <span className="type-caption uppercase tracking-wider text-[#6E5444] dark:text-neutral-400">
              {state.isPowerOn
                ? state.secondsToNextChange !== null
                  ? 'До отключения'
                  : 'Статус'
                : 'До включения'}
            </span>
            <span className="font-mono type-heading text-[#3D281E] dark:text-white">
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
                    state.isPowerOn ? 'bg-green-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${state.progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between type-caption font-mono text-[#6E5444] dark:text-neutral-400">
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
            <p className="type-caption uppercase tracking-wider text-[#6E5444] dark:text-neutral-400">
              {state.isPowerOn ? 'Следующее отключение' : 'Следующее включение'}
            </p>
            {state.isPowerOn ? (
              state.nextOutage ? (
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="font-mono type-body font-bold text-[#3D281E] dark:text-white">
                    {state.nextOutage.isTomorrow ? 'Завтра, ' : ''}
                    {state.nextOutage.start} – {state.nextOutage.end}
                  </span>
                  <span className="type-caption text-[#6E5444] dark:text-neutral-400 shrink-0">
                    {formatHumanDuration(state.nextOutage.durationMinutes)}
                  </span>
                </div>
              ) : (
                <p className="type-body text-green-700 dark:text-green-400">
                  {schedule.published.tomorrow ? 'Не запланировано' : 'Сегодня больше нет'}
                </p>
              )
            ) : state.nextRestore ? (
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="font-mono type-body font-bold text-[#3D281E] dark:text-white">
                  {state.nextRestore.isTomorrow ? 'Завтра, ' : ''}
                  {state.nextRestore.time} –{' '}
                  {state.nextRestore.endIsTomorrow && !state.nextRestore.isTomorrow
                    ? 'завтра '
                    : ''}
                  {state.nextRestore.end}
                </span>
                <span className="type-caption text-[#6E5444] dark:text-neutral-400 shrink-0">
                  {formatHumanDuration(state.nextRestore.durationMinutes)}
                </span>
              </div>
            ) : (
              <p className="type-body text-[#5A4234] dark:text-neutral-300">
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
