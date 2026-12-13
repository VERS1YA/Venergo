import React from 'react';
import type { TimeInterval } from '../types/schedule';
import { normalizeIntervals, timeToMinutes } from '../utils/scheduleEngine';

interface TimelineTrackProps {
  intervals: TimeInterval[];
  currentMinutes?: number | null;
  selectedHour?: number | null;
  onSelectHour?: (hour: number) => void;
  compact?: boolean;
}

interface HourSplitState {
  mode: 'on' | 'off' | 'top-off' | 'bottom-off';
}

export const TimelineTrack: React.FC<TimelineTrackProps> = ({
  intervals,
  currentMinutes = null,
  selectedHour = null,
  onSelectHour,
  compact = false,
}) => {
  const norm = normalizeIntervals(intervals);

  const getHourState = (hour: number): HourSplitState => {
    const hStart = hour * 60;
    const hMid = hStart + 30;
    const hEnd = hStart + 60;

    let firstHalfOff = 0;
    let secondHalfOff = 0;

    for (const [startStr, endStr] of norm) {
      const iStart = timeToMinutes(startStr);
      const iEnd = timeToMinutes(endStr);

      const o1Start = Math.max(hStart, iStart);
      const o1End = Math.min(hMid, iEnd);
      if (o1End > o1Start) firstHalfOff += o1End - o1Start;

      const o2Start = Math.max(hMid, iStart);
      const o2End = Math.min(hEnd, iEnd);
      if (o2End > o2Start) secondHalfOff += o2End - o2Start;
    }

    const totalOff = firstHalfOff + secondHalfOff;
    if (totalOff === 0) return { mode: 'on' };
    if (totalOff >= 60) return { mode: 'off' };
    return firstHalfOff >= secondHalfOff ? { mode: 'top-off' } : { mode: 'bottom-off' };
  };

  const getArrowColorClass = (state: HourSplitState): string => {
    if (state.mode === 'on') return 'text-green-500';
    if (state.mode === 'off') return 'text-red-500';
    if (currentMinutes !== null) {
      const inFirstHalf = currentMinutes % 60 < 30;
      if (state.mode === 'top-off') {
        return inFirstHalf ? 'text-red-500' : 'text-green-500';
      }
      return inFirstHalf ? 'text-green-500' : 'text-red-500';
    }
    return 'text-orange-500';
  };

  const isInteractive = Boolean(onSelectHour);
  const trackHeight = compact ? 'h-6' : isInteractive ? 'h-11' : 'h-8';
  const currentHour =
    currentMinutes !== null ? Math.max(0, Math.min(23, Math.floor(currentMinutes / 60))) : null;

  return (
    <div className={`select-none ${compact ? 'pt-2.5' : 'pt-2.5'}`}>
      {/* 24 Hourly Bars: 1 strip = 1 hour; half-hour outages split horizontally top/bottom */}
      <div
        className={`relative flex items-stretch ${
          compact ? 'gap-[3px]' : 'gap-1 sm:gap-1.5'
        } ${trackHeight}`}
      >
        {Array.from({ length: 24 }).map((_, hour) => {
          const state = getHourState(hour);
          const isNowHour = currentHour === hour;
          const isSelected = isInteractive && selectedHour === hour;
          const radiusClass = compact ? 'rounded-[2px]' : 'rounded-[3px] sm:rounded-[5px]';
          const pad = (n: number) => String(n).padStart(2, '0');
          const hourLabel = `${pad(hour)}:00 – ${pad(hour + 1)}:00`;

          const barContent = (
            <div className={`w-full h-full overflow-hidden ${radiusClass}`}>
              {state.mode === 'on' && (
                <div className="w-full h-full bg-green-500" />
              )}
              {state.mode === 'off' && <div className="w-full h-full bg-red-500" />}
              {state.mode === 'top-off' && (
                <div className="w-full h-full flex flex-col">
                  <div className="h-1/2 w-full bg-red-500" />
                  <div className="h-1/2 w-full bg-green-500" />
                </div>
              )}
              {state.mode === 'bottom-off' && (
                <div className="w-full h-full flex flex-col">
                  <div className="h-1/2 w-full bg-green-500" />
                  <div className="h-1/2 w-full bg-red-500" />
                </div>
              )}
            </div>
          );

          const arrowIndicator = isNowHour ? (
            <svg
              aria-hidden="true"
              viewBox="0 0 10 6"
              className={`absolute left-1/2 -translate-x-1/2 pointer-events-none fill-current ${getArrowColorClass(
                state
              )} ${compact ? '-top-2.5 w-2 h-1.5' : '-top-3.5 w-2.5 h-1.5'}`}
            >
              <path d="M5 6L0 0h10L5 6z" />
            </svg>
          ) : null;

          if (isInteractive && onSelectHour) {
            return (
              <button
                key={hour}
                type="button"
                onClick={() => onSelectHour(hour)}
                title={hourLabel}
                aria-label={hourLabel}
                aria-pressed={isSelected}
                className={`relative flex-1 min-w-0 h-full p-0 border-0 bg-transparent cursor-pointer transition-all duration-200 focus-visible:outline-none ${radiusClass} ${
                  isSelected
                    ? '-translate-y-1.5 brightness-110 z-20 drop-shadow-md'
                    : 'hover:brightness-110'
                }`}
              >
                {arrowIndicator}
                {barContent}
              </button>
            );
          }

          return (
            <div key={hour} className={`relative flex-1 min-w-0 h-full ${radiusClass}`}>
              {arrowIndicator}
              {barContent}
            </div>
          );
        })}
      </div>
    </div>
  );
};
