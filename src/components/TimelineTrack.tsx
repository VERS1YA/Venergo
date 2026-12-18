import React, { useMemo } from 'react';
import type { TimeInterval } from '../types/schedule';
import { normalizeIntervals, timeToMinutes } from '../utils/scheduleEngine';

interface TimelineTrackProps {
  intervals: TimeInterval[];
  currentMinutes?: number | null;
  selectedHour?: number | null;
  onSelectHour?: (hour: number) => void;
  compact?: boolean;
}

type HourMode = 'on' | 'off' | 'top-off' | 'bottom-off';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_LABELS = HOURS.map(
  (h) => `${String(h).padStart(2, '0')}:00 – ${String(h + 1).padStart(2, '0')}:00`
);

function getArrowColorClass(mode: HourMode, minutes: number): string {
  if (mode === 'on') return 'text-power-on';
  if (mode === 'off') return 'text-power-off';
  const inFirstHalf = minutes % 60 < 30;
  if (mode === 'top-off') {
    return inFirstHalf ? 'text-power-off' : 'text-power-on';
  }
  return inFirstHalf ? 'text-power-on' : 'text-power-off';
}

export const TimelineTrack = React.memo<TimelineTrackProps>(
  ({
    intervals,
    currentMinutes = null,
    selectedHour = null,
    onSelectHour,
    compact = false,
  }) => {
    const hourModes = useMemo<HourMode[]>(() => {
      const norm = normalizeIntervals(intervals);
      const ranges = norm.map(([s, e]) => [timeToMinutes(s), timeToMinutes(e)] as const);

      return HOURS.map((hour) => {
        const hStart = hour * 60;
        const hMid = hStart + 30;
        const hEnd = hStart + 60;
        let firstHalfOff = 0;
        let secondHalfOff = 0;

        for (const [iStart, iEnd] of ranges) {
          if (iEnd <= hStart) continue;
          if (iStart >= hEnd) break;
          const o1 = Math.min(hMid, iEnd) - Math.max(hStart, iStart);
          if (o1 > 0) firstHalfOff += o1;
          const o2 = Math.min(hEnd, iEnd) - Math.max(hMid, iStart);
          if (o2 > 0) secondHalfOff += o2;
        }

        const totalOff = firstHalfOff + secondHalfOff;
        if (totalOff === 0) return 'on';
        if (totalOff >= 60) return 'off';
        return firstHalfOff >= secondHalfOff ? 'top-off' : 'bottom-off';
      });
    }, [intervals]);

    const isInteractive = Boolean(onSelectHour);
    const trackHeight = compact ? 'h-6' : 'h-11';
    const radiusClass = compact ? 'rounded-[2px]' : 'rounded-[3px] sm:rounded-[5px]';
    const currentHour =
      currentMinutes !== null
        ? Math.max(0, Math.min(23, Math.floor(currentMinutes / 60)))
        : null;

    return (
      <div className="select-none pt-2.5">
        <div
          className={`relative flex items-stretch venergo-track-enter ${
            compact ? 'gap-[3px]' : 'gap-1 sm:gap-1.5'
          } ${trackHeight}`}
        >
          {HOURS.map((hour) => {
            const mode = hourModes[hour];
            const isNowHour = currentHour === hour;
            const isSelected = isInteractive && selectedHour === hour;

            const barContent = (
              <div className={`w-full h-full overflow-hidden ${radiusClass}`}>
                {mode === 'on' && <div className="w-full h-full bg-power-on" />}
                {mode === 'off' && <div className="w-full h-full bg-power-off" />}
                {mode === 'top-off' && (
                  <div className="w-full h-full flex flex-col">
                    <div className="h-1/2 w-full bg-power-off" />
                    <div className="h-1/2 w-full bg-power-on" />
                  </div>
                )}
                {mode === 'bottom-off' && (
                  <div className="w-full h-full flex flex-col">
                    <div className="h-1/2 w-full bg-power-on" />
                    <div className="h-1/2 w-full bg-power-off" />
                  </div>
                )}
              </div>
            );

            const arrowIndicator =
              isNowHour && currentMinutes !== null ? (
                <span
                  aria-hidden="true"
                  className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${getArrowColorClass(
                    mode,
                    currentMinutes
                  )} ${compact ? '-top-2.5 w-2 h-1.5' : '-top-3.5 w-2.5 h-1.5'}`}
                >
                  <svg
                    viewBox="0 0 10 6"
                    className="block w-full h-full fill-current icon-arrow-bob"
                  >
                    <path d="M5 6L0 0h10L5 6z" />
                  </svg>
                </span>
              ) : null;

            if (isInteractive && onSelectHour) {
              return (
                <button
                  key={hour}
                  type="button"
                  onClick={() => onSelectHour(hour)}
                  title={HOUR_LABELS[hour]}
                  aria-label={HOUR_LABELS[hour]}
                  aria-pressed={isSelected}
                  className={`relative flex-1 min-w-0 h-full p-0 border-0 bg-transparent cursor-pointer focus-visible:outline-none transition-[translate,scale,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-y-95 ${radiusClass} ${
                    isSelected
                      ? 'z-20 -translate-y-1.5 shadow-md'
                      : 'translate-y-0 hover:-translate-y-0.5'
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
  }
);
