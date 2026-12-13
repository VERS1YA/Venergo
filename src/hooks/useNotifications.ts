import { useCallback, useEffect, useRef, useState } from 'react';
import type { InAppAlert, NotificationSettings, ScheduleData } from '../types/schedule';
import { computePowerState, getKyivNow } from '../utils/scheduleEngine';

const SETTINGS_STORAGE_KEY = 'venergo:notification-settings';
const SENT_STORAGE_KEY = 'venergo:sent-notifications';

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: true,
  preOutageEnabled: true,
  leadMinutes: 15,
  notifyOnScheduleChange: true,
  notifyOnTomorrowPublished: true,
  notifyOnRestore: true,
  soundEnabled: true,
};

function loadSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<NotificationSettings>;
    const validLead =
      parsed.leadMinutes === 5 || parsed.leadMinutes === 15 || parsed.leadMinutes === 30
        ? parsed.leadMinutes
        : DEFAULT_SETTINGS.leadMinutes;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      leadMinutes: validLead,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSentKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(SENT_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr.slice(-50) : []);
  } catch {
    return new Set();
  }
}

function saveSentKeys(set: Set<string>) {
  try {
    localStorage.setItem(SENT_STORAGE_KEY, JSON.stringify([...set].slice(-50)));
  } catch {
    // ignore storage quota errors
  }
}

function playNotificationTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.35);
    });
  } catch {
    // ignore audio playback restrictions
  }
}

async function dispatchBrowserNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `venergo-${Date.now()}`,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // ignore notification API exceptions in restricted contexts
  }
}

export function useNotifications(schedule: ScheduleData | null) {
  const [settings, setSettings] = useState<NotificationSettings>(loadSettings);
  const [permission, setPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'denied';
  });
  const [alerts, setAlerts] = useState<InAppAlert[]>([]);
  const sentKeysRef = useRef<Set<string>>(loadSentKeys());
  const prevPowerOnRef = useRef<boolean | null>(null);
  const prevTomorrowPubRef = useRef<boolean | null>(null);
  const prevTodaySnapshotRef = useRef<{ date: string; signature: string } | null>(null);

  const updateSettings = useCallback((patch: Partial<NotificationSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const pushAlert = useCallback(
    (title: string, body: string, kind: InAppAlert['kind'], triggerBrowser = true) => {
      const kyiv = getKyivNow();
      const newAlert: InAppAlert = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        body,
        timestamp: kyiv.shortTimeLabel,
        kind,
      };
      setAlerts((prev) => [newAlert, ...prev].slice(0, 6));
      if (settings.soundEnabled) {
        playNotificationTone();
      }
      if (triggerBrowser) {
        void dispatchBrowserNotification(title, body);
      }
    },
    [settings.soundEnabled]
  );

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'denied' as NotificationPermission;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const sendTestNotification = useCallback(async () => {
    let currentPerm = permission;
    if (currentPerm === 'default') {
      currentPerm = await requestPermission();
    }
    pushAlert(
      'Venergo · Очередь 6.1',
      `Тестовое уведомление: предупреждение за ${settings.leadMinutes} мин до отключения активно.`,
      'warning',
      currentPerm === 'granted'
    );
  }, [permission, pushAlert, requestPermission, settings.leadMinutes]);

  // Detect schedule changes on the current day
  useEffect(() => {
    if (!schedule) return;
    const signature = JSON.stringify(schedule.intervals.today);
    const prev = prevTodaySnapshotRef.current;

    if (
      prev &&
      prev.date === schedule.todayDate &&
      prev.signature !== signature &&
      settings.enabled &&
      settings.notifyOnScheduleChange
    ) {
      const kyiv = getKyivNow();
      const key = `change:${schedule.todayDate}:${signature}`;
      if (!sentKeysRef.current.has(key)) {
        sentKeysRef.current.add(key);
        saveSentKeys(sentKeysRef.current);
        pushAlert(
          'График 6.1 изменён',
          `Обновлены интервалы отключений на сегодня (${kyiv.shortTimeLabel}).`,
          'warning',
          true
        );
      }
    }

    prevTodaySnapshotRef.current = { date: schedule.todayDate, signature };
  }, [schedule, settings.enabled, settings.notifyOnScheduleChange, pushAlert]);

  useEffect(() => {
    if (!schedule || !settings.enabled) return;

    const evaluate = () => {
      const kyiv = getKyivNow();
      const state = computePowerState(schedule, kyiv);

      // 1. Pre-outage lead notification
      if (settings.preOutageEnabled && state.isPowerOn && state.nextOutage) {
        const minsLeft = Math.ceil(state.nextOutage.secondsUntil / 60);
        const targetDate = state.nextOutage.isTomorrow
          ? schedule.tomorrowDate
          : schedule.todayDate;
        const key = `pre:${targetDate}:${state.nextOutage.start}:${settings.leadMinutes}`;

        if (minsLeft > 0 && minsLeft <= settings.leadMinutes && !sentKeysRef.current.has(key)) {
          sentKeysRef.current.add(key);
          saveSentKeys(sentKeysRef.current);
          pushAlert(
            `Скоро отключение света (через ${minsLeft} мин)`,
            `Очередь 6.1 · Отключение в ${state.nextOutage.start} до ${state.nextOutage.end}. Зарядите устройства.`,
            'warning',
            true
          );
        }
      }

      // 2. Power restoration transition
      if (
        prevPowerOnRef.current === false &&
        state.isPowerOn &&
        settings.notifyOnRestore
      ) {
        const key = `restore:${kyiv.dateStr}:${kyiv.hours}`;
        if (!sentKeysRef.current.has(key)) {
          sentKeysRef.current.add(key);
          saveSentKeys(sentKeysRef.current);
          pushAlert(
            'Свет включен по графику 6.1',
            state.nextOutage
              ? `Следующее плановое отключение в ${state.nextOutage.start}.`
              : 'До конца суток отключений больше не запланировано.',
            'restore',
            true
          );
        }
      }
      prevPowerOnRef.current = state.isPowerOn;

      // 3. Tomorrow schedule published transition
      if (
        prevTomorrowPubRef.current === false &&
        schedule.published.tomorrow &&
        settings.notifyOnTomorrowPublished
      ) {
        const key = `tom-pub:${schedule.tomorrowDate}`;
        if (!sentKeysRef.current.has(key)) {
          sentKeysRef.current.add(key);
          saveSentKeys(sentKeysRef.current);
          pushAlert(
            'Опубликован график на завтра',
            `Доступно расписание для очереди 6.1 на ${schedule.tomorrowDate}.`,
            'info',
            true
          );
        }
      }
      prevTomorrowPubRef.current = schedule.published.tomorrow;
    };

    evaluate();
    const timer = window.setInterval(evaluate, 15_000);
    return () => window.clearInterval(timer);
  }, [
    schedule,
    settings.enabled,
    settings.preOutageEnabled,
    settings.leadMinutes,
    settings.notifyOnRestore,
    settings.notifyOnTomorrowPublished,
    pushAlert,
  ]);

  return {
    settings,
    updateSettings,
    permission,
    requestPermission,
    sendTestNotification,
    alerts,
    dismissAlert,
  };
}
