import React, { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ScheduleData } from '../types/schedule';
import { useKyivMinute } from '../utils/clock';
import {
  computePowerState,
  formatHumanDuration,
  normalizeIntervals,
} from '../utils/scheduleEngine';
import { AnimatedZapIcon, AnimatedZapOffIcon } from './AnimatedIcons';
import { PowerCountdown } from './PowerCountdown';
import { TimelineTrack } from './TimelineTrack';

export type WidgetPreset = 'status' | 'timeline';

interface WidgetCardProps {
  preset: WidgetPreset;
  schedule: ScheduleData | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onOpenApp?: () => void;
  embeddedSurface?: boolean;
}

export const WidgetCard = React.memo<WidgetCardProps>(
  ({
    preset,
    schedule,
    onRefresh,
    isRefreshing = false,
    onOpenApp,
    embeddedSurface = false,
  }) => {
    const kyivMinute = useKyivMinute();

    const state = useMemo(
      () => (schedule ? computePowerState(schedule, kyivMinute) : null),
      [schedule, kyivMinute]
    );
    const todayNorm = useMemo(
      () => (schedule ? normalizeIntervals(schedule.intervals.today) : []),
      [schedule]
    );

    const surfaceClass = embeddedSurface
      ? 'bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60'
      : 'bg-surface-well';
    const innerSurfaceClass = embeddedSurface ? 'bg-surface-well' : 'bg-surface';

    if (!schedule || !state) {
      return (
        <div className={`rounded-2xl ${surfaceClass} p-4 space-y-3`}>
          <div className="text-sm text-ink-muted">Загрузка графика 6.1...</div>
        </div>
      );
    }

    const countdownLabel = state.isPowerOn
      ? state.secondsToNextChange !== null
        ? 'До отключения'
        : 'Статус'
      : 'До включения';

    return (
      <div className={`rounded-2xl ${surfaceClass} p-4 space-y-3 w-full`}>
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenApp}
            disabled={!onOpenApp}
            className={`flex items-center gap-2.5 min-w-0 text-left ${
              onOpenApp
                ? 'cursor-pointer hover:opacity-85 transition-opacity'
                : 'cursor-default'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-on-solid venergo-icon-box ${
                state.isPowerOn ? 'bg-power-on' : 'bg-power-off'
              }`}
            >
              <span
                key={state.isPowerOn ? 'on' : 'off'}
                className="flex items-center justify-center venergo-icon-pop"
              >
                {state.isPowerOn ? <AnimatedZapIcon /> : <AnimatedZapOffIcon />}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xl leading-tight font-bold text-ink truncate">
                {preset === 'timeline'
                  ? `График ${schedule.queue} · ${state.todayStats.availabilityPercent}%`
                  : `Venergo · ${schedule.queue}`}
              </p>
              <p
                className={`text-sm truncate ${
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
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${innerSurfaceClass} text-ink hover:bg-surface-hover disabled:opacity-60 transition-[color,background-color,scale] duration-150 active:scale-[0.9] shrink-0 cursor-pointer`}
            >
              <RefreshCw
                className={`w-5 h-5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {preset === 'status' ? (
          <div key="status" className="space-y-3 venergo-fade-up">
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
              strokeClass={state.isPowerOn ? 'stroke-power-on' : 'stroke-power-off'}
              trackClass={innerSurfaceClass}
              variant="widget"
            />

            <div className={`rounded-xl ${innerSurfaceClass} p-3 space-y-1`}>
              <p className="text-sm uppercase text-ink-muted">
                {state.isPowerOn ? 'Следующее отключение' : 'Следующее включение'}
              </p>
              {state.isPowerOn ? (
                state.nextOutage ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-sm tabular-nums text-ink">
                      {state.nextOutage.isTomorrow ? 'Завтра, ' : ''}
                      {state.nextOutage.start} – {state.nextOutage.end}
                    </span>
                    <span className="text-sm text-ink-muted shrink-0">
                      {formatHumanDuration(state.nextOutage.durationMinutes)}
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-power-on">
                    {schedule.published.tomorrow
                      ? 'Не запланировано'
                      : 'Сегодня больше нет'}
                  </p>
                )
              ) : state.nextRestore ? (
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-sm tabular-nums text-ink">
                    {state.nextRestore.isTomorrow ? 'Завтра, ' : ''}
                    {state.nextRestore.time} –{' '}
                    {state.nextRestore.endIsTomorrow && !state.nextRestore.isTomorrow
                      ? 'завтра '
                      : ''}
                    {state.nextRestore.end}
                  </span>
                  <span className="text-sm text-ink-muted shrink-0">
                    {formatHumanDuration(state.nextRestore.durationMinutes)}
                  </span>
                </div>
              ) : (
                <p className="text-sm text-ink-secondary">Время уточняется</p>
              )}
            </div>
          </div>
        ) : (
          <div key="timeline" className="venergo-fade-up">
            <TimelineTrack
              intervals={todayNorm}
              currentMinutes={kyivMinute.minutesOfDay}
              compact
            />
          </div>
        )}
      </div>
    );
  }
);
