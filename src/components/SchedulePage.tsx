import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import type { DayKey, ScheduleData } from '../types/schedule';
import { useKyivMinute } from '../utils/clock';
import {
  formatShortDate,
  getHourlyBlocks,
  inspectTimePoint,
  normalizeIntervals,
} from '../utils/scheduleEngine';
import {
  AnimatedBarChartIcon,
  AnimatedBlocksGridIcon,
  AnimatedClockIcon,
} from './AnimatedIcons';
import { TimelineTrack } from './TimelineTrack';

interface SchedulePageProps {
  schedule: ScheduleData | null;
}

type HintTarget = 'scale' | 'blocks' | null;

const HOUR_STRINGS = Array.from(
  { length: 24 },
  (_, h) => `${String(h).padStart(2, '0')}:00`
);

const HintPopover: React.FC = () => (
  <div
    role="tooltip"
    className="absolute left-0 top-full mt-2 z-30 w-max max-w-[calc(100vw-4rem)] rounded-xl bg-surface border border-line shadow-lg p-3 space-y-2 text-sm text-ink-secondary origin-top-left venergo-popover-enter"
  >
    <div className="flex items-center gap-2">
      <span className="w-2.5 h-2.5 rounded-full bg-power-on shrink-0" aria-hidden="true" />
      <span>Есть</span>
    </div>
    <div className="flex items-center gap-2">
      <span className="w-2.5 h-2.5 rounded-full bg-power-off shrink-0" aria-hidden="true" />
      <span>Нет</span>
    </div>
  </div>
);

export const SchedulePage = React.memo<SchedulePageProps>(({ schedule }) => {
  const kyivMinute = useKyivMinute();
  const [selectedDay, setSelectedDay] = useState<DayKey>('today');
  const [selectedScaleHour, setSelectedScaleHour] = useState<number | null>(null);
  const [openHint, setOpenHint] = useState<HintTarget>(null);
  const hasSwitchedDayRef = useRef(false);
  const scaleTimerRef = useRef<number | null>(null);
  const scaleHintRef = useRef<HTMLDivElement | null>(null);
  const blocksHintRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (scaleTimerRef.current !== null) {
        window.clearTimeout(scaleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openHint) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        openHint === 'scale' &&
        scaleHintRef.current &&
        !scaleHintRef.current.contains(target)
      ) {
        setOpenHint(null);
      } else if (
        openHint === 'blocks' &&
        blocksHintRef.current &&
        !blocksHintRef.current.contains(target)
      ) {
        setOpenHint(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenHint(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openHint]);

  const clearScaleTimer = useCallback(() => {
    if (scaleTimerRef.current !== null) {
      window.clearTimeout(scaleTimerRef.current);
      scaleTimerRef.current = null;
    }
  }, []);

  const activeIntervals = useMemo(() => {
    if (!schedule) return [];
    const raw =
      selectedDay === 'today' ? schedule.intervals.today : schedule.intervals.tomorrow;
    return normalizeIntervals(raw);
  }, [schedule, selectedDay]);

  const isPublished = schedule
    ? selectedDay === 'today'
      ? schedule.published.today
      : schedule.published.tomorrow
    : false;

  const hourlyBlocks = useMemo(() => getHourlyBlocks(activeIntervals), [activeIntervals]);

  const selectedScaleBlock =
    selectedScaleHour !== null ? hourlyBlocks[selectedScaleHour] ?? null : null;

  const todayNorm = useMemo(
    () => (schedule ? normalizeIntervals(schedule.intervals.today) : []),
    [schedule]
  );

  const nowInspection = useMemo(
    () => inspectTimePoint(todayNorm, kyivMinute.minutesOfDay),
    [todayNorm, kyivMinute.minutesOfDay]
  );

  const handleSelectScaleHour = useCallback(
    (hour: number) => {
      clearScaleTimer();
      setSelectedScaleHour(hour);
      scaleTimerRef.current = window.setTimeout(() => {
        setSelectedScaleHour(null);
        scaleTimerRef.current = null;
      }, 3000);
    },
    [clearScaleTimer]
  );

  const handleSelectDay = (day: DayKey) => {
    if (day === selectedDay) return;
    hasSwitchedDayRef.current = true;
    clearScaleTimer();
    setSelectedDay(day);
    setSelectedScaleHour(null);
    setOpenHint(null);
  };

  if (!schedule) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-2xl bg-surface animate-pulse" />
        <div className="h-40 rounded-2xl bg-surface animate-pulse" />
      </div>
    );
  }

  const dayEnterClass = hasSwitchedDayRef.current
    ? selectedDay === 'tomorrow'
      ? 'venergo-day-next'
      : 'venergo-day-prev'
    : '';

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Выбор дня"
        className="relative grid grid-cols-2 p-1 rounded-xl bg-canvas-control w-full"
      >
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 left-1 w-[calc((100%-8px)/2)] rounded-lg bg-surface-raised shadow-xs dark:shadow-none pointer-events-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            selectedDay === 'today' ? 'translate-x-0' : 'translate-x-full'
          }`}
        />
        <button
          type="button"
          onClick={() => handleSelectDay('today')}
          className={`relative z-10 flex items-center justify-center min-h-[40px] px-3 py-2 text-sm rounded-lg transition-[color,scale] duration-150 active:scale-[0.98] whitespace-nowrap text-center cursor-pointer ${
            selectedDay === 'today' ? 'text-ink' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <span>
            Сегодня{' '}
            <span className="ml-1 text-ink-muted">
              {formatShortDate(schedule.todayDate)}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectDay('tomorrow')}
          className={`relative z-10 flex items-center justify-center min-h-[40px] px-3 py-2 text-sm rounded-lg transition-[color,scale] duration-150 active:scale-[0.98] whitespace-nowrap text-center cursor-pointer ${
            selectedDay === 'tomorrow' ? 'text-ink' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <span>
            Завтра{' '}
            <span className="ml-1 text-ink-muted">
              {formatShortDate(schedule.tomorrowDate)}
            </span>
          </span>
        </button>
      </div>

      <div key={selectedDay} className={`space-y-3 ${dayEnterClass}`}>
        {!isPublished && selectedDay === 'tomorrow' ? (
          <div className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 text-center space-y-2">
            <AnimatedClockIcon className="w-5 h-5 mx-auto text-power-warn" />
            <h2 className="text-xl leading-tight font-bold text-ink text-balance">
              График на завтра ещё не опубликован
            </h2>
          </div>
        ) : (
          <>
            <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div
                  ref={scaleHintRef}
                  className="relative flex items-center gap-2 sm:gap-3 min-w-0"
                >
                  <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
                    <AnimatedBarChartIcon />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-0.5 sm:gap-1">
                      <h2 className="text-xl leading-tight font-bold text-ink whitespace-nowrap">
                        Шкала
                      </h2>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHint((prev) => (prev === 'scale' ? null : 'scale'))
                        }
                        aria-label="Подсказка цветов"
                        aria-expanded={openHint === 'scale'}
                        className="inline-flex items-center justify-center w-6 h-6 rounded-full text-ink-muted hover:text-ink transition-colors shrink-0 cursor-pointer"
                      >
                        <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-sm">
                      <span className="text-ink-muted">Сейчас:</span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          nowInspection.isPowerOn ? 'bg-power-on' : 'bg-power-off'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`tabular-nums ${
                          nowInspection.isPowerOn ? 'text-power-on' : 'text-power-off'
                        }`}
                      >
                        {nowInspection.currentWindowLabel}
                      </span>
                      <span
                        className={
                          nowInspection.isPowerOn ? 'text-power-on' : 'text-power-off'
                        }
                      >
                        {nowInspection.isPowerOn ? 'Есть' : 'Нет'}
                      </span>
                    </div>
                  </div>
                  {openHint === 'scale' && <HintPopover />}
                </div>
              </div>

              <TimelineTrack
                intervals={activeIntervals}
                currentMinutes={selectedDay === 'today' ? kyivMinute.minutesOfDay : null}
                selectedHour={selectedScaleHour}
                onSelectHour={handleSelectScaleHour}
              />

              {selectedScaleBlock && (
                <div
                  key={selectedScaleBlock.hour}
                  className="w-full bg-surface-well px-3.5 py-2.5 rounded-xl space-y-1.5 venergo-fade-up"
                >
                  {selectedScaleBlock.status === 'partial' ? (
                    selectedScaleBlock.segments.map((seg, idx) => (
                      <div
                        key={`${seg.start}-${seg.end}-${idx}`}
                        className="flex items-center justify-between gap-3 text-sm tabular-nums text-ink"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              seg.isPowerOn ? 'bg-power-on' : 'bg-power-off'
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            {seg.start} – {seg.end}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={
                              seg.isPowerOn ? 'text-power-on' : 'text-power-off'
                            }
                          >
                            {seg.isPowerOn ? 'Есть' : 'Нет'}
                          </span>
                          <span className="text-ink-muted">{seg.durationMinutes} мин</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-between gap-3 text-sm tabular-nums text-ink">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            selectedScaleBlock.status === 'off'
                              ? 'bg-power-off'
                              : 'bg-power-on'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{selectedScaleBlock.rangeLabel}</span>
                      </div>
                      <span
                        className={`shrink-0 ${
                          selectedScaleBlock.status === 'off'
                            ? 'text-power-off'
                            : 'text-power-on'
                        }`}
                      >
                        {selectedScaleBlock.status === 'off' ? 'Нет' : 'Есть'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div
                  ref={blocksHintRef}
                  className="relative flex items-center gap-2 sm:gap-3 min-w-0"
                >
                  <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
                    <AnimatedBlocksGridIcon />
                  </div>
                  <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                    <h2 className="text-xl leading-tight font-bold text-ink whitespace-nowrap">
                      Блоки
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenHint((prev) => (prev === 'blocks' ? null : 'blocks'))
                      }
                      aria-label="Подсказка цветов"
                      aria-expanded={openHint === 'blocks'}
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-ink-muted hover:text-ink transition-colors shrink-0 cursor-pointer"
                    >
                      <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                  {openHint === 'blocks' && <HintPopover />}
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5">
                {hourlyBlocks.map((block) => {
                  const isNowHour =
                    selectedDay === 'today' && kyivMinute.hours === block.hour;
                  const isSelected = selectedScaleHour === block.hour;

                  const surfaceClasses =
                    block.status === 'off'
                      ? 'bg-power-off'
                      : block.status === 'partial'
                      ? block.firstHalfOffMinutes >= block.secondHalfOffMinutes
                        ? 'bg-gradient-to-br from-power-off from-50% to-power-on to-50%'
                        : 'bg-gradient-to-br from-power-on from-50% to-power-off to-50%'
                      : 'bg-power-on';

                  return (
                    <button
                      key={block.hour}
                      type="button"
                      onClick={() => handleSelectScaleHour(block.hour)}
                      title={block.rangeLabel}
                      aria-label={block.rangeLabel}
                      aria-pressed={isSelected}
                      className={`relative w-full rounded-lg px-1 pt-3 pb-2 text-center select-none cursor-pointer transition-[scale,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${surfaceClasses} ${
                        isSelected
                          ? 'z-20 scale-[1.08] shadow-md'
                          : 'scale-100 hover:z-10 hover:scale-[1.04]'
                      }`}
                    >
                      {isNowHour && (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 10 6"
                          className="absolute top-1 left-1/2 -translate-x-1/2 w-2 h-1.5 fill-current text-on-solid pointer-events-none"
                        >
                          <path d="M5 6L0 0h10L5 6z" />
                        </svg>
                      )}
                      <span className="block text-sm tabular-nums text-on-solid">
                        {HOUR_STRINGS[block.hour]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
});
