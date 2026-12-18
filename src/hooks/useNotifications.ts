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
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SETTINGS.enabled,
      preOutageEnabled:
        typeof parsed.preOutageEnabled === 'boolean'
          ? parsed.preOutageEnabled
          : DEFAULT_SETTINGS.preOutageEnabled,
      leadMinutes: validLead,
      notifyOnScheduleChange:
        typeof parsed.notifyOnScheduleChange === 'boolean'
          ? parsed.notifyOnScheduleChange
          : DEFAULT_SETTINGS.notifyOnScheduleChange,
      notifyOnTomorrowPublished:
        typeof parsed.notifyOnTomorrowPublished === 'boolean'
          ? parsed.notifyOnTomorrowPublished
          : DEFAULT_SETTINGS.notifyOnTomorrowPublished,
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

async function dispatchBrowserNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png?v=2',
          badge: '/logo.png',
          tag: `venergo-${Date.now()}`,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png?v=2',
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
  const sentKeysRef = useRef<Set<string> | null>(null);
  const getSentKeys = useCallback(() => {
    if (!sentKeysRef.current) {
      sentKeysRef.current = loadSentKeys();
    }
    return sentKeysRef.current;
  }, []);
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
    (title: string, body: string, triggerBrowser = true) => {
      const kyiv = getKyivNow();
      const newAlert: InAppAlert = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        body,
        timestamp: kyiv.shortTimeLabel,
      };
      setAlerts((prev) => [newAlert, ...prev].slice(0, 6));
      if (triggerBrowser) {
        void dispatchBrowserNotification(title, body);
      }
    },
    []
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
      const sentKeys = getSentKeys();
      if (!sentKeys.has(key)) {
        sentKeys.add(key);
        saveSentKeys(sentKeys);
        pushAlert(
          'График 6.1 изменён',
          `Обновлены интервалы отключений на сегодня (${kyiv.shortTimeLabel}).`,
          true
        );
      }
    }

    prevTodaySnapshotRef.current = { date: schedule.todayDate, signature };
  }, [schedule, settings.enabled, settings.notifyOnScheduleChange, pushAlert, getSentKeys]);

  useEffect(() => {
    if (!schedule || !settings.enabled) return;

    const evaluate = () => {
      const kyiv = getKyivNow();
      const state = computePowerState(schedule, kyiv);

      const sentKeys = getSentKeys();

      // 1. Pre-outage lead notification
      if (settings.preOutageEnabled && state.isPowerOn && state.nextOutage) {
        const minsLeft = Math.ceil(state.nextOutage.secondsUntil / 60);
        const targetDate = state.nextOutage.isTomorrow
          ? schedule.tomorrowDate
          : schedule.todayDate;
        const key = `pre:${targetDate}:${state.nextOutage.start}:${settings.leadMinutes}`;

        if (minsLeft > 0 && minsLeft <= settings.leadMinutes && !sentKeys.has(key)) {
          sentKeys.add(key);
          saveSentKeys(sentKeys);
          pushAlert(
            `Скоро отключение света (через ${minsLeft} мин)`,
            `Очередь 6.1 · Отключение в ${state.nextOutage.start} до ${state.nextOutage.end}. Зарядите устройства.`,
            true
          );
        }
      }

      // 2. Tomorrow schedule published transition
      if (
        prevTomorrowPubRef.current === false &&
        schedule.published.tomorrow &&
        settings.notifyOnTomorrowPublished
      ) {
        const key = `tom-pub:${schedule.tomorrowDate}`;
        if (!sentKeys.has(key)) {
          sentKeys.add(key);
          saveSentKeys(sentKeys);
          pushAlert(
            'Опубликован график на завтра',
            `Доступно расписание для очереди 6.1 на ${schedule.tomorrowDate}.`,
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
    settings.notifyOnTomorrowPublished,
    pushAlert,
    getSentKeys,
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
