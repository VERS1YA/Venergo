import React from 'react';
import { useKyivSecond } from '../utils/clock';
import { formatCountdownHMS } from '../utils/scheduleEngine';
import { AnimatedDigits } from './AnimatedDigits';

interface PowerCountdownProps {
  dateStr: string;
  fallbackSecondsOfDay: number;
  label: string;
  hasNextChange: boolean;
  windowStartSec: number;
  windowEndSec: number;
  rangeStart: string | null;
  rangeEnd: string | null;
  isTomorrowEnd?: boolean;
  strokeClass: string;
  trackClass: string;
  variant: 'overview' | 'widget';
}

export const PowerCountdown = React.memo<PowerCountdownProps>(
  ({
    dateStr,
    fallbackSecondsOfDay,
    label,
    hasNextChange,
    windowStartSec,
    windowEndSec,
    rangeStart,
    rangeEnd,
    isTomorrowEnd = false,
    strokeClass,
    trackClass,
    variant,
  }) => {
    const kyivSec = useKyivSecond();
    const nowSec =
      kyivSec.dateStr === dateStr ? kyivSec.secondsOfDay : fallbackSecondsOfDay;
    const spanSec = Math.max(1, windowEndSec - windowStartSec);
    const rawPercent = Math.min(
      100,
      Math.max(0, ((nowSec - windowStartSec) / spanSec) * 100)
    );
    const progressStep = Math.round(rawPercent * 5) / 5;
    const roundedPercent = Math.round(rawPercent);
    const secondsLeft = hasNextChange ? Math.max(0, windowEndSec - nowSec) : null;

    const rangeRow = rangeStart !== null && rangeEnd !== null && (
      <div className="flex items-center justify-between text-sm tabular-nums text-ink-muted">
        <span>
          {rangeStart} – {isTomorrowEnd ? 'завтра ' : ''}
          {rangeEnd}
        </span>
        <span>{roundedPercent}%</span>
      </div>
    );

    const progressBar = rangeStart !== null && rangeEnd !== null && (
      <div
        className={`${
          variant === 'overview' ? 'h-2.5' : 'h-2'
        } w-full rounded-full ${trackClass} overflow-hidden`}
      >
        <svg
          viewBox="0 0 100 10"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="block w-full h-full"
        >
          <line
            x1="0"
            y1="5"
            x2="100"
            y2="5"
            strokeWidth="10"
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={100 - progressStep}
            strokeLinecap="butt"
            className={`transition-[stroke-dashoffset,stroke] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${strokeClass}`}
          />
        </svg>
      </div>
    );

    if (variant === 'widget') {
      return (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
            <span className="text-sm uppercase text-ink-muted">{label}</span>
            <span className="text-sm tabular-nums text-ink">
              {secondsLeft !== null ? (
                <AnimatedDigits value={formatCountdownHMS(secondsLeft)} />
              ) : (
                'Без отключений'
              )}
            </span>
          </div>
          {rangeStart !== null && rangeEnd !== null && (
            <div className="space-y-1">
              {progressBar}
              {rangeRow}
            </div>
          )}
        </>
      );
    }

    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-sm uppercase text-ink-muted whitespace-nowrap">{label}</p>
          <div className="text-sm tabular-nums text-ink whitespace-nowrap">
            {secondsLeft !== null ? (
              <AnimatedDigits value={formatCountdownHMS(secondsLeft)} />
            ) : (
              'Без отключений'
            )}
          </div>
        </div>
        {rangeStart !== null && rangeEnd !== null && (
          <div className="space-y-1.5">
            {rangeRow}
            {progressBar}
          </div>
        )}
      </>
    );
  }
);
