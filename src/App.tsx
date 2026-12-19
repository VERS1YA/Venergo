import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, WifiOff, X } from 'lucide-react';
import { AnimatedBellIcon } from './components/AnimatedIcons';
import { EmbedWidgetView } from './components/EmbedWidgetView';
import { OverviewPage } from './components/OverviewPage';
import { SchedulePage } from './components/SchedulePage';
import { SettingsPage } from './components/SettingsPage';
import { TopNav } from './components/TopNav';
import type { WidgetPreset } from './components/WidgetCard';
import { useNotifications } from './hooks/useNotifications';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import type {
  AppPage,
  AutoRefreshIntervalMinutes,
  ScheduleData,
  StatsHistoryMap,
  ThemeMode,
} from './types/schedule';
import {
  formatSyncTime,
  mergeStatsHistory,
  recordTodayStats,
} from './utils/scheduleEngine';

const SCHEDULE_CACHE_KEY = 'venergo:schedule-cache';
const STATS_HISTORY_STORAGE_KEY = 'venergo:stats-history';
const THEME_STORAGE_KEY = 'venergo:theme';
const AUTO_REFRESH_STORAGE_KEY = 'venergo:auto-refresh';

function loadStatsHistory(initialSchedule: ScheduleData | null): StatsHistoryMap {
  let map: StatsHistoryMap = {};
  try {
    const raw = localStorage.getItem(STATS_HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StatsHistoryMap;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        map = parsed;
      }
    }
  } catch {
    map = {};
  }
  if (initialSchedule) {
    map = recordTodayStats(map, initialSchedule);
  }
  return map;
}

function saveStatsHistory(history: StatsHistoryMap): void {
  try {
    localStorage.setItem(STATS_HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}

function loadCachedSchedule(): ScheduleData | null {
  try {
    const raw = localStorage.getItem(SCHEDULE_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ScheduleData;
  } catch {
    return null;
  }
}

function scheduleContentSignature(data: ScheduleData): string {
  return JSON.stringify([
    data.todayDate,
    data.tomorrowDate,
    data.published,
    data.intervals,
  ]);
}

function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system' || saved === 'smart') {
      return saved;
    }
    return 'dark';
  } catch {
    return 'dark';
  }
}

function resolveIsDark(theme: ThemeMode): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  if (theme === 'smart') {
    const localHour = new Date().getHours();
    return localHour < 8 || localHour >= 18;
  }
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  );
}

function loadAutoRefreshConfig(): {
  enabled: boolean;
  minutes: AutoRefreshIntervalMinutes;
} {
  try {
    const raw = localStorage.getItem(AUTO_REFRESH_STORAGE_KEY);
    if (!raw) return { enabled: true, minutes: 5 };
    const parsed = JSON.parse(raw) as { enabled?: boolean; minutes?: number };
    const minutes: AutoRefreshIntervalMinutes =
      parsed.minutes === 5 || parsed.minutes === 30 || parsed.minutes === 60
        ? parsed.minutes
        : 5;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      minutes,
    };
  } catch {
    return { enabled: true, minutes: 5 };
  }
}

function getInitialPage(): AppPage {
  if (typeof window === 'undefined') return 'overview';
  const param = new URLSearchParams(window.location.search).get('page');
  if (param === 'schedule' || param === 'settings' || param === 'overview') {
    return param;
  }
  return 'overview';
}

function getInitialEmbedWidget(): { isEmbed: boolean; preset: WidgetPreset } {
  if (typeof window === 'undefined') return { isEmbed: false, preset: 'timeline' };
  const params = new URLSearchParams(window.location.search);
  const isEmbed = params.get('embed') === '1';
  const preset: WidgetPreset = params.get('widget') === 'status' ? 'status' : 'timeline';
  return { isEmbed, preset };
}

interface InitialAppState {
  embed: { isEmbed: boolean; preset: WidgetPreset };
  schedule: ScheduleData | null;
  autoRefresh: { enabled: boolean; minutes: AutoRefreshIntervalMinutes };
  theme: ThemeMode;
}

function readInitialAppState(): InitialAppState {
  return {
    embed: getInitialEmbedWidget(),
    schedule: loadCachedSchedule(),
    autoRefresh: loadAutoRefreshConfig(),
    theme: loadTheme(),
  };
}

export default function App() {
  const initialRef = useRef<InitialAppState | null>(null);
  if (!initialRef.current) {
    initialRef.current = readInitialAppState();
  }
  const initial = initialRef.current;

  const [embedMode, setEmbedMode] = useState(initial.embed.isEmbed);
  const [widgetPreset, setWidgetPreset] = useState<WidgetPreset>(initial.embed.preset);

  const [activePage, setActivePage] = useState<AppPage>(getInitialPage);
  const [schedule, setSchedule] = useState<ScheduleData | null>(initial.schedule);
  const [statsHistory, setStatsHistory] = useState<StatsHistoryMap>(() =>
    loadStatsHistory(initial.schedule)
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorState, setErrorState] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(initial.autoRefresh.enabled);
  const [autoRefreshMinutes, setAutoRefreshMinutes] = useState<AutoRefreshIntervalMinutes>(
    initial.autoRefresh.minutes
  );
  const autoRefreshMinutesRef = useRef(initial.autoRefresh.minutes);
  const nextAutoRefreshAtRef = useRef(Date.now() + initial.autoRefresh.minutes * 60_000);
  const scheduleSigRef = useRef<string | null>(
    initial.schedule ? scheduleContentSignature(initial.schedule) : null
  );
  const todaySigRef = useRef<string | null>(
    initial.schedule
      ? `${initial.schedule.todayDate}:${JSON.stringify(initial.schedule.intervals.today)}`
      : null
  );

  const [theme, setTheme] = useState<ThemeMode>(initial.theme);
  const [isDarkResolved, setIsDarkResolved] = useState<boolean>(() =>
    resolveIsDark(initial.theme)
  );
  const [refreshToast, setRefreshToast] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(
    initial.schedule?.serverSyncedAt || initial.schedule?.fetchedAt || null
  );
  const toastTimerRef = useRef<number | null>(null);
  const isOnline = useOnlineStatus();
  const pwaInstall = usePWAInstall();

  const {
    settings: notificationSettings,
    updateSettings: updateNotificationSettings,
    permission,
    requestPermission,
    sendTestNotification,
    alerts,
    dismissAlert,
  } = useNotifications(schedule);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }

    const applyTheme = () => {
      const shouldBeDark = resolveIsDark(theme);
      setIsDarkResolved((prev) => (prev === shouldBeDark ? prev : shouldBeDark));
      document.documentElement.classList.toggle('dark', shouldBeDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', shouldBeDark ? '#141416' : '#EFE6D8');
      }
    };

    applyTheme();
    const media =
      theme === 'system' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    media?.addEventListener('change', applyTheme);
    const smartInterval =
      theme === 'smart' ? window.setInterval(applyTheme, 60_000) : null;
    return () => {
      media?.removeEventListener('change', applyTheme);
      if (smartInterval !== null) {
        window.clearInterval(smartInterval);
      }
    };
  }, [theme]);

  useEffect(() => {
    autoRefreshMinutesRef.current = autoRefreshMinutes;
    nextAutoRefreshAtRef.current = Date.now() + autoRefreshMinutes * 60_000;
    try {
      localStorage.setItem(
        AUTO_REFRESH_STORAGE_KEY,
        JSON.stringify({ enabled: autoRefreshEnabled, minutes: autoRefreshMinutes })
      );
    } catch {
      // ignore
    }
  }, [autoRefreshEnabled, autoRefreshMinutes]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showRefreshToast = useCallback((text: string) => {
    setRefreshToast(text);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setRefreshToast(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  const fetchServerStats = useCallback(() => {
    void fetch('/api/stats', {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })
      .then((statsRes) => {
        const contentType = statsRes.headers.get('content-type') || '';
        if (!statsRes.ok || statsRes.redirected || !contentType.includes('application/json')) {
          return null;
        }
        return statsRes.json();
      })
      .then((statsJson: { days?: StatsHistoryMap } | null) => {
        if (statsJson?.days) {
          setStatsHistory((prev) => {
            const merged = mergeStatsHistory(prev, statsJson.days!);
            if (merged !== prev) saveStatsHistory(merged);
            return merged;
          });
        }
      })
      .catch(() => {});
  }, []);

  const fetchSchedule = useCallback(
    async (force = false, fromButton = false, isRetry = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setErrorState((prev) => (prev?.code === 'network_error' ? null : prev));
        setIsRefreshing(false);
        return;
      }

      setIsRefreshing(true);
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const res = await fetch(`/api/schedule${force ? '?force=1' : ''}`, {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        const contentType = res.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');

        if (res.redirected || !isJson) {
          if (res.redirected || res.status === 401 || res.status === 403 || res.status === 200) {
            setErrorState({
              code: 'session_expired',
              message: 'Сессия истекла — обновите страницу для повторного входа.',
            });
            return;
          }
          setErrorState({
            code: 'server_unavailable',
            message: `Сервер временно недоступен (${res.status}).`,
          });
          return;
        }

        const json = await res.json();

        if (!res.ok) {
          setErrorState({
            code: json.error || 'fetch_error',
            message: json.message || 'Ошибка загрузки графика.',
          });
          return;
        }

        const data = json as ScheduleData;
        const syncedIso =
          data.serverSyncedAt || data.fetchedAt || new Date().toISOString();
        const nextSig = scheduleContentSignature(data);
        const nextTodaySig = `${data.todayDate}:${JSON.stringify(data.intervals.today)}`;
        const hadTodaySig = todaySigRef.current !== null;
        const contentChanged = nextSig !== scheduleSigRef.current;
        const todayChanged = nextTodaySig !== todaySigRef.current;

        scheduleSigRef.current = nextSig;
        todaySigRef.current = nextTodaySig;

        if (contentChanged) {
          setSchedule(data);
        }
        if (todayChanged) {
          setStatsHistory((prev) => {
            const next = recordTodayStats(prev, data);
            if (next !== prev) saveStatsHistory(next);
            return next;
          });
        }
        setLastUpdatedAt(syncedIso);
        setErrorState(null);
        nextAutoRefreshAtRef.current = Date.now() + autoRefreshMinutesRef.current * 60_000;
        if (fromButton) {
          showRefreshToast(`Обновлено в ${formatSyncTime(syncedIso)}`);
        }
        if (contentChanged || fromButton) {
          try {
            localStorage.setItem(SCHEDULE_CACHE_KEY, JSON.stringify(data));
          } catch {
            // ignore
          }
        }
        if ((hadTodaySig && todayChanged) || fromButton) {
          fetchServerStats();
        }
      } catch {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setErrorState((prev) => (prev?.code === 'network_error' ? null : prev));
          return;
        }
        if (!isRetry && !fromButton) {
          window.clearTimeout(timeoutId);
          await new Promise((resolve) => window.setTimeout(resolve, 1200));
          await fetchSchedule(force, false, true);
          return;
        }
        setErrorState({
          code: 'network_error',
          message: 'Нет соединения с сервером.',
        });
      } finally {
        window.clearTimeout(timeoutId);
        setIsRefreshing(false);
      }
    },
    [fetchServerStats, showRefreshToast]
  );

  useEffect(() => {
    void fetchSchedule(false);
    fetchServerStats();
  }, [fetchSchedule, fetchServerStats]);

  useEffect(() => {
    const handleOnline = () => {
      void fetchSchedule(false);
      fetchServerStats();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [fetchSchedule, fetchServerStats]);

  useEffect(() => {
    if (!autoRefreshEnabled) return;

    let timerId: number | null = null;
    const clearTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const scheduleTimer = () => {
      clearTimer();
      if (document.hidden) return;
      const delay = Math.max(1000, nextAutoRefreshAtRef.current - Date.now());
      timerId = window.setTimeout(() => {
        timerId = null;
        if (document.hidden) return;
        nextAutoRefreshAtRef.current = Date.now() + autoRefreshMinutes * 60_000;
        void fetchSchedule(true).finally(scheduleTimer);
      }, delay);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimer();
      } else if (Date.now() >= nextAutoRefreshAtRef.current) {
        nextAutoRefreshAtRef.current = Date.now() + autoRefreshMinutes * 60_000;
        void fetchSchedule(true).finally(scheduleTimer);
      } else {
        scheduleTimer();
      }
    };

    scheduleTimer();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearTimer();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [autoRefreshEnabled, autoRefreshMinutes, fetchSchedule]);

  const handleManualRefresh = useCallback(() => {
    void fetchSchedule(true, true);
  }, [fetchSchedule]);

  const handleEmbedRefresh = useCallback(() => {
    void fetchSchedule(true);
  }, [fetchSchedule]);

  const handleOpenNotifications = useCallback(() => {
    setActivePage('settings');
  }, []);

  const handleToggleAutoRefresh = useCallback(() => {
    setAutoRefreshEnabled((p) => !p);
  }, []);

  const handleOpenWidget = useCallback((preset: WidgetPreset) => {
    setWidgetPreset(preset);
    setEmbedMode(true);
    try {
      window.history.pushState({}, '', `/?embed=1&widget=${preset}`);
    } catch {
      // ignore
    }
  }, []);

  const handleExitEmbed = useCallback(() => {
    setEmbedMode(false);
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const state = getInitialEmbedWidget();
      setEmbedMode(state.isEmbed);
      setWidgetPreset(state.preset);
      setActivePage(getInitialPage());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (embedMode) {
    return (
      <EmbedWidgetView
        schedule={schedule}
        onRefresh={handleEmbedRefresh}
        isRefreshing={isRefreshing}
        preset={widgetPreset}
        onExitEmbed={handleExitEmbed}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink pb-12 md:pb-4 overflow-x-clip">
      <TopNav
        activePage={activePage}
        onNavigate={setActivePage}
        onRefresh={handleManualRefresh}
        isRefreshing={isRefreshing}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-5 pt-0 sm:pt-0.5 pb-3 sm:pb-4 space-y-3">
        {refreshToast && (
          <div
            key="refresh-toast"
            role="status"
            aria-live="polite"
            className="w-full flex items-center justify-between gap-3 rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 px-4 py-3 text-sm text-ink venergo-banner-enter"
          >
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2
                className="w-5 h-5 text-power-on shrink-0"
                aria-hidden="true"
              />
              <span className="truncate tabular-nums">{refreshToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshToast(null)}
              aria-label="Закрыть"
              className="p-1 rounded-lg text-ink-muted hover:text-ink shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {!isOnline && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl bg-power-warn/20 px-4 py-3 text-sm text-ink venergo-banner-enter"
          >
            <WifiOff className="w-5 h-5 text-power-warn shrink-0" aria-hidden="true" />
            <span>Офлайн-режим</span>
          </div>
        )}

        {errorState && (
          <div
            key={`error-${errorState.code}`}
            role="alert"
            className="flex items-start justify-between gap-4 rounded-2xl bg-power-off/20 px-4 py-3 text-sm text-ink venergo-banner-enter"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="w-5 h-5 mt-0.5 text-power-off shrink-0"
                aria-hidden="true"
              />
              <div>
                <p>{errorState.message}</p>
                {errorState.code === 'credentials_missing' && (
                  <p className="text-sm text-ink-secondary mt-1">
                    Добавьте KOLIBUDE_CLIENT_ID и KOLIBUDE_CLIENT_SECRET в Secrets.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={
                errorState.code === 'session_expired'
                  ? () => window.location.reload()
                  : handleManualRefresh
              }
              className="text-sm underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {errorState.code === 'session_expired' ? 'Обновить' : 'Повторить'}
            </button>
          </div>
        )}

        {alerts.length > 0 && (
          <div className="space-y-2" aria-live="polite">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start justify-between gap-4 rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 px-4 py-3 venergo-banner-enter"
              >
                <div className="flex items-start gap-3">
                  <AnimatedBellIcon className="w-5 h-5 text-accent mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm text-ink">
                      {alert.title}{' '}
                      <span className="tabular-nums text-ink-muted">
                        · {alert.timestamp}
                      </span>
                    </p>
                    <p className="text-sm text-ink-secondary mt-0.5">{alert.body}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  aria-label="Закрыть"
                  className="p-1.5 rounded-lg text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div key={activePage} className="venergo-page-enter">
          {activePage === 'overview' && (
            <OverviewPage
              schedule={schedule}
              statsHistory={statsHistory}
              notificationSettings={notificationSettings}
              onOpenNotifications={handleOpenNotifications}
            />
          )}

          {activePage === 'schedule' && <SchedulePage schedule={schedule} />}

          {activePage === 'settings' && (
            <SettingsPage
              theme={theme}
              isDarkPreview={isDarkResolved}
              onChangeTheme={setTheme}
              notificationSettings={notificationSettings}
              onUpdateNotifications={updateNotificationSettings}
              permission={permission}
              onRequestPermission={requestPermission}
              onSendTestNotification={sendTestNotification}
              autoRefreshEnabled={autoRefreshEnabled}
              autoRefreshMinutes={autoRefreshMinutes}
              onToggleAutoRefresh={handleToggleAutoRefresh}
              onChangeAutoRefreshMinutes={setAutoRefreshMinutes}
              lastUpdatedAt={lastUpdatedAt}
              schedule={schedule}
              pwaInstall={pwaInstall}
              onOpenWidget={handleOpenWidget}
            />
          )}
        </div>
      </main>
    </div>
  );
}
