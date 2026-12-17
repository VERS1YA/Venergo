import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Clock, Info, LayoutGrid } from 'lucide-react';
import type { DayKey, ScheduleData } from '../types/schedule';
import {
  formatShortDate,
  getHourlyBlocks,
  inspectTimePoint,
  normalizeIntervals,
  type KyivNow,
} from '../utils/scheduleEngine';
import { TimelineTrack } from './TimelineTrack';

interface SchedulePageProps {
  schedule: ScheduleData | null;
  kyivNow: KyivNow;
}

type HintTarget = 'scale' | 'blocks' | null;

export const SchedulePage: React.FC<SchedulePageProps> = ({ schedule, kyivNow }) => {
  const [selectedDay, setSelectedDay] = useState<DayKey>('today');
  const [selectedScaleHour, setSelectedScaleHour] = useState<number | null>(null);
  const [openHint, setOpenHint] = useState<HintTarget>(null);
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

  const clearScaleTimer = () => {
    if (scaleTimerRef.current !== null) {
      window.clearTimeout(scaleTimerRef.current);
      scaleTimerRef.current = null;
    }
  };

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
    () => inspectTimePoint(todayNorm, kyivNow.minutesOfDay),
    [todayNorm, kyivNow.minutesOfDay]
  );

  const handleSelectScaleHour = (hour: number) => {
    clearScaleTimer();
    setSelectedScaleHour(hour);
    scaleTimerRef.current = window.setTimeout(() => {
      setSelectedScaleHour(null);
      scaleTimerRef.current = null;
    }, 3000);
  };

  const handleSelectDay = (day: DayKey) => {
    clearScaleTimer();
    setSelectedDay(day);
    setSelectedScaleHour(null);
    setOpenHint(null);
  };

  const renderHintPopover = () => (
    <div
      role="tooltip"
      className="absolute left-0 top-full mt-2 z-30 w-max max-w-[calc(100vw-4rem)] rounded-xl bg-surface border border-line shadow-lg p-3 space-y-2 text-xs leading-normal text-ink-secondary"
    >
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-power-on shrink-0" aria-hidden="true" />
        <span>Есть</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-power-off shrink-0" aria-hidden="true" />
        <span>Нет</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-power-possible shrink-0" aria-hidden="true" />
        <span>Возможно</span>
      </div>
    </div>
  );

  if (!schedule) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-2xl bg-surface animate-pulse" />
        <div className="h-40 rounded-2xl bg-surface animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Выбор дня"
        className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-canvas-control w-full"
      >
        <button
          type="button"
          onClick={() => handleSelectDay('today')}
          className={`min-h-[36px] px-3 py-1.5 text-sm leading-none rounded-lg transition-colors whitespace-nowrap text-center ${
            selectedDay === 'today'
              ? 'bg-surface-raised text-ink shadow-xs dark:shadow-none'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          Сегодня <span className="ml-1 text-xs leading-none text-ink-muted">{formatShortDate(schedule.todayDate)}</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectDay('tomorrow')}
          className={`min-h-[36px] px-3 py-1.5 text-sm leading-none rounded-lg transition-colors whitespace-nowrap text-center ${
            selectedDay === 'tomorrow'
              ? 'bg-surface-raised text-ink shadow-xs dark:shadow-none'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          Завтра <span className="ml-1 text-xs leading-none text-ink-muted">{formatShortDate(schedule.tomorrowDate)}</span>
        </button>
      </div>

      {!isPublished && selectedDay === 'tomorrow' ? (
        <div className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 text-center space-y-2">
          <Clock className="w-5 h-5 mx-auto text-power-warn" aria-hidden="true" />
          <h2 className="text-base sm:text-lg leading-snug font-bold tracking-tight text-ink">
            График на завтра ещё не опубликован
          </h2>
        </div>
      ) : (
        <>
          <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div ref={scaleHintRef} className="relative flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5 shrink-0" aria-hidden="true" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink whitespace-nowrap">
                      Почасовая шкала
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenHint((prev) => (prev === 'scale' ? null : 'scale'))
                      }
                      aria-label="Подсказка цветов"
                      aria-expanded={openHint === 'scale'}
                      className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full text-ink-muted hover:text-ink transition-colors shrink-0"
                    >
                      <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    <span className="text-xs leading-normal text-ink-muted">
                      Сейчас:
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        nowInspection.isPowerOn ? 'bg-power-on' : 'bg-power-off'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-xs sm:text-sm leading-normal tabular-nums ${
                        nowInspection.isPowerOn ? 'text-power-on' : 'text-power-off'
                      }`}
                    >
                      {nowInspection.currentWindowLabel}
                    </span>
                    <span
                      className={`text-xs sm:text-sm leading-normal ${
                        nowInspection.isPowerOn ? 'text-power-on' : 'text-power-off'
                      }`}
                    >
                      {nowInspection.isPowerOn ? 'Есть' : 'Нет'}
                    </span>
                  </div>
                </div>
                {openHint === 'scale' && renderHintPopover()}
              </div>
            </div>

            <TimelineTrack
              intervals={activeIntervals}
              currentMinutes={selectedDay === 'today' ? kyivNow.minutesOfDay : null}
              selectedHour={selectedScaleHour}
              onSelectHour={handleSelectScaleHour}
            />

            {selectedScaleBlock && (
              <div className="w-full bg-surface-well px-3.5 py-2.5 rounded-xl space-y-1.5">
                {selectedScaleBlock.status === 'partial' ? (
                  selectedScaleBlock.segments.map((seg, idx) => (
                    <div
                      key={`${seg.start}-${seg.end}-${idx}`}
                      className="flex items-center justify-between gap-3 text-sm leading-snug tabular-nums text-ink"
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
                        <span className="text-xs leading-snug text-ink-muted">
                          {seg.durationMinutes} мин
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-between gap-3 text-sm leading-snug tabular-nums text-ink">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          selectedScaleBlock.status === 'off' ? 'bg-power-off' : 'bg-power-on'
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

          <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div ref={blocksHintRef} className="relative flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-5 h-5 shrink-0" aria-hidden="true" />
                </div>
                <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                  <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink whitespace-nowrap">
                    Почасовые блоки
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenHint((prev) => (prev === 'blocks' ? null : 'blocks'))
                    }
                    aria-label="Подсказка цветов"
                    aria-expanded={openHint === 'blocks'}
                    className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full text-ink-muted hover:text-ink transition-colors shrink-0"
                  >
                    <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
                {openHint === 'blocks' && renderHintPopover()}
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5">
              {hourlyBlocks.map((block) => {
                const isNowHour =
                  selectedDay === 'today' && kyivNow.hours === block.hour;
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
                    className={`relative rounded-lg px-1 pt-3 pb-2 text-center select-none cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${surfaceClasses} ${
                      isSelected
                        ? 'scale-[1.08] z-20 shadow-md'
                        : 'hover:scale-[1.03] hover:z-10'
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
                    <div className="text-xs sm:text-sm leading-tight tabular-nums text-on-solid">
                      {String(block.hour).padStart(2, '0')}:00
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
