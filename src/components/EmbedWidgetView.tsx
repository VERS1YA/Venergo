import React from 'react';
import { RefreshCw, Zap, ZapOff } from 'lucide-react';
import type { ScheduleData } from '../types/schedule';
import {
  computePowerState,
  formatCountdownHMS,
  normalizeIntervals,
  type KyivNow,
} from '../utils/scheduleEngine';
import { TimelineTrack } from './TimelineTrack';

interface EmbedWidgetViewProps {
  schedule: ScheduleData | null;
  kyivNow: KyivNow;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export const EmbedWidgetView: React.FC<EmbedWidgetViewProps> = ({
  schedule,
  kyivNow,
  onRefresh,
  isRefreshing,
}) => {
  if (!schedule) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#EFE6D8] dark:bg-[#141416] type-body text-[#6E5444] dark:text-neutral-400">
        Загрузка 6.1...
      </div>
    );
  }

  const state = computePowerState(schedule, kyivNow);
  const todayNorm = normalizeIntervals(schedule.intervals.today);

  return (
    <div className="min-h-screen p-4 bg-[#EFE6D8] dark:bg-[#141416] flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#E5D9C6] shadow-sm dark:shadow-none dark:bg-[#1C1C1F] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                state.isPowerOn
                  ? 'bg-green-500/30 text-green-700 dark:bg-green-500/25 dark:text-green-400'
                  : 'bg-red-500/30 text-red-700 dark:bg-red-500/25 dark:text-red-400'
              }`}
            >
              {state.isPowerOn ? (
                <Zap className="w-5 h-5" />
              ) : (
                <ZapOff className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="font-display type-heading text-[#3D281E] dark:text-neutral-100">
                Venergo · {schedule.queue}
              </p>
              <p className="type-caption text-[#6E5444] dark:text-neutral-400">
                {state.isPowerOn ? 'Свет есть' : 'Отключение'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Обновить"
            className="p-2 rounded-lg bg-[#DCCEB8] dark:bg-neutral-800 text-[#5A4234] dark:text-neutral-300 hover:bg-[#D2C2A8] dark:hover:bg-neutral-700"
          >
            <RefreshCw className={`w-5 h-5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="font-mono type-heading text-[#3D281E] dark:text-neutral-100">
            {state.secondsToNextChange !== null
              ? formatCountdownHMS(state.secondsToNextChange)
              : '—'}
          </span>
        </div>

        <TimelineTrack
          intervals={todayNorm}
          currentMinutes={kyivNow.minutesOfDay}
          compact
        />
      </div>
    </div>
  );
};
