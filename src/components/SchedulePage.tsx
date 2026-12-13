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
      className="absolute left-0 top-full mt-2 z-30 w-max max-w-[calc(100vw-4rem)] rounded-xl bg-[#E5D9C6] dark:bg-[#141416] shadow-lg p-3 space-y-2 type-caption text-[#5A4234] dark:text-neutral-200"
    >
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" aria-hidden="true" />
        <span>Есть</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
        <span>Нет</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" aria-hidden="true" />
        <span>Возможно</span>
      </div>
    </div>
  );

  if (!schedule) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-2xl bg-[#E5D9C6] dark:bg-[#1C1C1F] animate-pulse" />
        <div className="h-40 rounded-2xl bg-[#E5D9C6] dark:bg-[#1C1C1F] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Выбор дня"
        className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#DCCEB8] dark:bg-[#1C1C1F] w-full"
      >
        <button
          type="button"
          onClick={() => handleSelectDay('today')}
          className={`min-h-[36px] px-3 py-1.5 type-body rounded-lg transition-colors whitespace-nowrap text-center ${
            selectedDay === 'today'
              ? 'bg-[#E5D9C6] dark:bg-[#2A2A2E] text-[#3D281E] dark:text-white shadow-xs dark:shadow-none'
              : 'text-[#6E5444] dark:text-neutral-400 hover:text-[#3D281E] dark:hover:text-white'
          }`}
        >
          Сегодня <span className="ml-1 type-caption opacity-75">{formatShortDate(schedule.todayDate)}</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectDay('tomorrow')}
          className={`min-h-[36px] px-3 py-1.5 type-body rounded-lg transition-colors whitespace-nowrap text-center ${
            selectedDay === 'tomorrow'
              ? 'bg-[#E5D9C6] dark:bg-[#2A2A2E] text-[#3D281E] dark:text-white shadow-xs dark:shadow-none'
              : 'text-[#6E5444] dark:text-neutral-400 hover:text-[#3D281E] dark:hover:text-white'
          }`}
        >
          Завтра <span className="ml-1 type-caption opacity-75">{formatShortDate(schedule.tomorrowDate)}</span>
        </button>
      </div>

      {!isPublished && selectedDay === 'tomorrow' ? (
        <div className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 text-center space-y-2">
          <Clock className="w-5 h-5 mx-auto text-amber-500 dark:text-amber-400" aria-hidden="true" />
          <h2 className="font-display type-heading text-[#3D281E] dark:text-white">
            График на завтра ещё не опубликован
          </h2>
        </div>
      ) : (
        <>
          <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div ref={scaleHintRef} className="relative flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#DCCEB8] dark:bg-[#141416] text-[#5A4234] dark:text-neutral-200 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5 shrink-0" aria-hidden="true" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h2 className="font-display type-heading text-[#3D281E] dark:text-white whitespace-nowrap">
                      Почасовая шкала
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenHint((prev) => (prev === 'scale' ? null : 'scale'))
                      }
                      aria-label="Подсказка цветов"
                      aria-expanded={openHint === 'scale'}
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[#6E5444] hover:text-[#3D281E] dark:text-neutral-400 dark:hover:text-neutral-200 transition-colors shrink-0"
                    >
                      <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    <span className="type-caption text-[#6E5444] dark:text-neutral-400">
                      Сейчас:
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        nowInspection.isPowerOn ? 'bg-green-500' : 'bg-red-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`font-mono type-body ${
                        nowInspection.isPowerOn
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {nowInspection.currentWindowLabel}
                    </span>
                    <span
                      className={`type-body ${
                        nowInspection.isPowerOn
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-red-700 dark:text-red-400'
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
              <div className="w-full bg-[#DCCEB8] dark:bg-[#141416] px-3.5 py-2.5 rounded-xl space-y-1.5">
                {selectedScaleBlock.status === 'partial' ? (
                  selectedScaleBlock.segments.map((seg, idx) => (
                    <div
                      key={`${seg.start}-${seg.end}-${idx}`}
                      className="flex items-center justify-between gap-3 type-body font-mono text-[#3D281E] dark:text-neutral-200"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            seg.isPowerOn ? 'bg-green-500' : 'bg-red-500'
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
                            seg.isPowerOn
                              ? 'text-green-700 dark:text-green-400'
                              : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {seg.isPowerOn ? 'Есть' : 'Нет'}
                        </span>
                        <span className="type-caption text-[#6E5444] dark:text-neutral-400">
                          {seg.durationMinutes} мин
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-between gap-3 type-body font-mono text-[#3D281E] dark:text-neutral-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          selectedScaleBlock.status === 'off' ? 'bg-red-500' : 'bg-green-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{selectedScaleBlock.rangeLabel}</span>
                    </div>
                    <span
                      className={`shrink-0 ${
                        selectedScaleBlock.status === 'off'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-green-700 dark:text-green-400'
                      }`}
                    >
                      {selectedScaleBlock.status === 'off' ? 'Нет' : 'Есть'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div ref={blocksHintRef} className="relative flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#DCCEB8] dark:bg-[#141416] text-[#5A4234] dark:text-neutral-200 flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-5 h-5 shrink-0" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h2 className="font-display type-heading text-[#3D281E] dark:text-white whitespace-nowrap">
                      Почасовые блоки
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenHint((prev) => (prev === 'blocks' ? null : 'blocks'))
                      }
                      aria-label="Подсказка цветов"
                      aria-expanded={openHint === 'blocks'}
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[#6E5444] hover:text-[#3D281E] dark:text-neutral-400 dark:hover:text-neutral-200 transition-colors shrink-0"
                    >
                      <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    <span className="type-caption text-[#6E5444] dark:text-neutral-400">
                      Сейчас:
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        nowInspection.isPowerOn ? 'bg-green-500' : 'bg-red-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`font-mono type-body ${
                        nowInspection.isPowerOn
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {nowInspection.currentWindowLabel}
                    </span>
                    <span
                      className={`type-body ${
                        nowInspection.isPowerOn
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {nowInspection.isPowerOn ? 'Есть' : 'Нет'}
                    </span>
                  </div>
                </div>
                {openHint === 'blocks' && renderHintPopover()}
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5">
              {hourlyBlocks.map((block) => {
                const isNowHour =
                  selectedDay === 'today' && kyivNow.hours === block.hour;

                const surfaceClasses =
                  block.status === 'off'
                    ? 'bg-red-500/30 dark:bg-red-500/25'
                    : block.status === 'partial'
                    ? block.firstHalfOffMinutes >= block.secondHalfOffMinutes
                      ? 'bg-gradient-to-br from-red-500/30 from-50% to-green-500/30 to-50% dark:from-red-500/25 dark:to-green-500/25'
                      : 'bg-gradient-to-br from-green-500/30 from-50% to-red-500/30 to-50% dark:from-green-500/25 dark:to-red-500/25'
                    : 'bg-green-500/30 dark:bg-green-500/25';

                return (
                  <div
                    key={block.hour}
                    title={block.rangeLabel}
                    className={`relative rounded-lg px-1 pt-3 pb-2 text-center select-none ${surfaceClasses}`}
                  >
                    {isNowHour && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 10 6"
                        className="absolute top-1 left-1/2 -translate-x-1/2 w-2 h-1.5 fill-current text-white pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] dark:drop-shadow-xs"
                      >
                        <path d="M5 6L0 0h10L5 6z" />
                      </svg>
                    )}
                    <div className="font-mono type-body font-bold text-[#5A4234] dark:text-neutral-200 leading-none">
                      {String(block.hour).padStart(2, '0')}:00
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
