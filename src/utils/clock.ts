import { useSyncExternalStore } from 'react';
import { getKyivNow, type KyivNow } from './scheduleEngine';

type Listener = () => void;

const secondListeners = new Set<Listener>();
const minuteListeners = new Set<Listener>();

let secondSnapshot: KyivNow = getKyivNow();
let minuteSnapshot: KyivNow = secondSnapshot;
let timerId: number | null = null;
let visibilityBound = false;

function isHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

function updatePausedClass(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('venergo-paused', document.hidden);
}

function syncSnapshot(notify: boolean): void {
  const next = getKyivNow();
  const minuteChanged =
    next.minutesOfDay !== minuteSnapshot.minutesOfDay ||
    next.dateStr !== minuteSnapshot.dateStr;
  const secondChanged =
    minuteChanged || next.secondsOfDay !== secondSnapshot.secondsOfDay;

  if (!secondChanged) return;
  secondSnapshot = next;
  if (minuteChanged) {
    minuteSnapshot = next;
  }
  if (!notify) return;

  if (minuteChanged) {
    for (const listener of minuteListeners) listener();
  }
  for (const listener of secondListeners) listener();
}

function clearClockTimer(): void {
  if (timerId !== null) {
    window.clearTimeout(timerId);
    timerId = null;
  }
}

function scheduleNext(): void {
  clearClockTimer();
  if (typeof window === 'undefined' || isHidden()) return;
  if (secondListeners.size === 0 && minuteListeners.size === 0) return;

  const nowMs = Date.now();
  const delay =
    secondListeners.size > 0
      ? 1000 - (nowMs % 1000) + 15
      : 60_000 - (nowMs % 60_000) + 40;

  timerId = window.setTimeout(() => {
    timerId = null;
    if (isHidden()) return;
    syncSnapshot(true);
    scheduleNext();
  }, delay);
}

function handleVisibilityChange(): void {
  updatePausedClass();
  if (isHidden()) {
    clearClockTimer();
  } else {
    syncSnapshot(true);
    scheduleNext();
  }
}

function bindVisibility(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  updatePausedClass();
  document.addEventListener('visibilitychange', handleVisibilityChange);
}

function subscribeSecond(listener: Listener): () => void {
  bindVisibility();
  const wasInactive = secondListeners.size === 0;
  secondListeners.add(listener);
  if (wasInactive) {
    syncSnapshot(false);
    scheduleNext();
  }
  return () => {
    secondListeners.delete(listener);
    if (secondListeners.size === 0) {
      scheduleNext();
    }
  };
}

function subscribeMinute(listener: Listener): () => void {
  bindVisibility();
  const wasInactive = secondListeners.size === 0 && minuteListeners.size === 0;
  minuteListeners.add(listener);
  if (wasInactive) {
    syncSnapshot(false);
    scheduleNext();
  }
  return () => {
    minuteListeners.delete(listener);
    if (secondListeners.size === 0 && minuteListeners.size === 0) {
      clearClockTimer();
    }
  };
}

function getSecondSnapshot(): KyivNow {
  return secondSnapshot;
}

function getMinuteSnapshot(): KyivNow {
  return minuteSnapshot;
}

export function initVisibilityPause(): void {
  bindVisibility();
}

export function useKyivSecond(): KyivNow {
  return useSyncExternalStore(subscribeSecond, getSecondSnapshot, getSecondSnapshot);
}

export function useKyivMinute(): KyivNow {
  return useSyncExternalStore(subscribeMinute, getMinuteSnapshot, getMinuteSnapshot);
}
