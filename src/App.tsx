import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, WifiOff, X } from 'lucide-react';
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
  getKyivNow,
  mergeStatsHistory,
  recordTodayStats,
  type KyivNow,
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

export default function App() {
  const initialEmbed = getInitialEmbedWidget();
  const [embedMode, setEmbedMode] = useState(initialEmbed.isEmbed);
  const [widgetPreset, setWidgetPreset] = useState<WidgetPreset>(initialEmbed.preset);

  const [activePage, setActivePage] = useState<AppPage>(getInitialPage);
  const [schedule, setSchedule] = useState<ScheduleData | null>(loadCachedSchedule);
  const [statsHistory, setStatsHistory] = useState<StatsHistoryMap>(() =>
    loadStatsHistory(loadCachedSchedule())
  );
  const [kyivNow, setKyivNow] = useState<KyivNow>(() => getKyivNow());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorState, setErrorState] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const initialAutoRefresh = loadAutoRefreshConfig();
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(initialAutoRefresh.enabled);
  const [autoRefreshMinutes, setAutoRefreshMinutes] = useState<AutoRefreshIntervalMinutes>(
    initialAutoRefresh.minutes
  );
  const [, setSecondsToAutoRefresh] = useState(initialAutoRefresh.minutes * 60);

  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const [refreshToast, setRefreshToast] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(() => {
    const cached = loadCachedSchedule();
    return cached?.serverSyncedAt || cached?.fetchedAt || null;
  });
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
      const prefersDark =
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const localHour = new Date().getHours();
      const smartIsDark = localHour < 8 || localHour >= 18;
      const shouldBeDark =
        theme === 'dark' ||
        (theme === 'system' && prefersDark) ||
        (theme === 'smart' && smartIsDark);
      document.documentElement.classList.toggle('dark', shouldBeDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', shouldBeDark ? '#141416' : '#EFE6D8');
      }
    };

    applyTheme();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', applyTheme);
    const smartInterval =
      theme === 'smart' ? window.setInterval(applyTheme, 30_000) : null;
    return () => {
      media.removeEventListener('change', applyTheme);
      if (smartInterval !== null) {
        window.clearInterval(smartInterval);
      }
    };
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(
        AUTO_REFRESH_STORAGE_KEY,
        JSON.stringify({ enabled: autoRefreshEnabled, minutes: autoRefreshMinutes })
      );
    } catch {
      // ignore
    }
  }, [autoRefreshEnabled, autoRefreshMinutes]);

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

  const fetchSchedule = useCallback(async (force = false, fromButton = false) => {
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/schedule${force ? '?force=1' : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json();

      if (!res.ok) {
        setErrorState({
          code: json.error || 'fetch_error',
          message:
            json.message || 'Ошибка загрузки графика.',
        });
        return;
      }

      const data = json as ScheduleData;
      const syncedIso = data.serverSyncedAt || data.fetchedAt || new Date().toISOString();
      setSchedule(data);
      setStatsHistory((prev) => {
        const next = recordTodayStats(prev, data);
        saveStatsHistory(next);
        return next;
      });
      setLastUpdatedAt(syncedIso);
      setErrorState(null);
      setSecondsToAutoRefresh(autoRefreshMinutes * 60);
      if (fromButton) {
        showRefreshToast(`Обновлено в ${formatSyncTime(syncedIso)}`);
      }
      try {
        localStorage.setItem(SCHEDULE_CACHE_KEY, JSON.stringify(data));
      } catch {
        // ignore
      }
      void fetch('/api/stats', { cache: 'no-store' })
        .then((statsRes) => (statsRes.ok ? statsRes.json() : null))
        .then((statsJson: { days?: StatsHistoryMap } | null) => {
          if (statsJson?.days) {
            setStatsHistory((prev) => {
              const merged = mergeStatsHistory(prev, statsJson.days!);
              saveStatsHistory(merged);
              return merged;
            });
          }
        })
        .catch(() => {});
    } catch {
      setErrorState({
        code: 'network_error',
        message: 'Нет соединения с сервером.',
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [autoRefreshMinutes, showRefreshToast]);

  useEffect(() => {
    void fetchSchedule(false);
  }, [fetchSchedule]);

  useEffect(() => {
    setSecondsToAutoRefresh(autoRefreshMinutes * 60);
  }, [autoRefreshMinutes]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setKyivNow(getKyivNow());
      if (autoRefreshEnabled) {
        setSecondsToAutoRefresh((prev) => {
          if (prev <= 1) {
            void fetchSchedule(true);
            return autoRefreshMinutes * 60;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, autoRefreshMinutes, fetchSchedule]);

  const handleOpenWidget = useCallback((preset: WidgetPreset) => {
    setWidgetPreset(preset);
    setEmbedMode(true);
    try {
      const nextUrl = `/?embed=1&widget=${preset}`;
      window.history.pushState({}, '', nextUrl);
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
        kyivNow={kyivNow}
        onRefresh={() => void fetchSchedule(true)}
        isRefreshing={isRefreshing}
        preset={widgetPreset}
        onExitEmbed={handleExitEmbed}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#EFE6D8] text-[#3D281E] dark:bg-[#141416] dark:text-neutral-100 pb-12 md:pb-4 overflow-x-hidden">
      <TopNav
        activePage={activePage}
        onNavigate={setActivePage}
        onRefresh={() => void fetchSchedule(true, true)}
        isRefreshing={isRefreshing}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-5 py-3 sm:py-4 space-y-3">
        {refreshToast && (
          <div
            role="status"
            aria-live="polite"
            className="w-full flex items-center justify-between gap-3 rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] px-4 py-3 type-body text-[#3D281E] dark:text-neutral-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-green-700 dark:text-green-400 shrink-0" aria-hidden="true" />
              <span className="font-mono type-body truncate">{refreshToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshToast(null)}
              aria-label="Закрыть"
              className="p-1 rounded-lg text-[#6E5444] hover:text-[#3D281E] dark:text-neutral-400 dark:hover:text-neutral-200 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {!isOnline && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl bg-amber-500/15 px-4 py-3 type-body text-amber-950 dark:text-amber-200"
          >
            <WifiOff className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Офлайн-режим</span>
          </div>
        )}

        {errorState && (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-2xl bg-red-500/30 dark:bg-red-500/25 px-4 py-3 type-body text-red-950 dark:text-red-200"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p>{errorState.message}</p>
                {errorState.code === 'credentials_missing' && (
                  <p className="type-caption opacity-85 mt-1">
                    Добавьте KOLIBUDE_CLIENT_ID и KOLIBUDE_CLIENT_SECRET в Secrets.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchSchedule(true, true)}
              className="type-caption underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Повторить
            </button>
          </div>
        )}

        {alerts.length > 0 && (
          <div className="space-y-2" aria-live="polite">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start justify-between gap-4 rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] px-4 py-3"
              >
                <div className="flex items-start gap-3">
                  <Bell className="w-5 h-5 text-[#4A3225] dark:text-blue-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="type-body text-[#3D281E] dark:text-white">
                      {alert.title}{' '}
                      <span className="font-mono type-caption text-[#6E5444] dark:text-neutral-400">
                        · {alert.timestamp}
                      </span>
                    </p>
                    <p className="type-caption text-[#6E5444] dark:text-neutral-300 mt-0.5">
                      {alert.body}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  aria-label="Закрыть"
                  className="p-1.5 rounded-lg text-[#6E5444] hover:text-[#3D281E] dark:text-neutral-400 dark:hover:text-neutral-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {activePage === 'overview' && (
          <OverviewPage
            schedule={schedule}
            statsHistory={statsHistory}
            kyivNow={kyivNow}
            notificationSettings={notificationSettings}
            onOpenNotifications={() => setActivePage('settings')}
          />
        )}

        {activePage === 'schedule' && (
          <SchedulePage schedule={schedule} kyivNow={kyivNow} />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            theme={theme}
            onChangeTheme={setTheme}
            notificationSettings={notificationSettings}
            onUpdateNotifications={updateNotificationSettings}
            permission={permission}
            onRequestPermission={requestPermission}
            onSendTestNotification={sendTestNotification}
            autoRefreshEnabled={autoRefreshEnabled}
            autoRefreshMinutes={autoRefreshMinutes}
            onToggleAutoRefresh={() => setAutoRefreshEnabled((p) => !p)}
            onChangeAutoRefreshMinutes={setAutoRefreshMinutes}
            lastUpdatedAt={lastUpdatedAt}
            schedule={schedule}
            kyivNow={kyivNow}
            pwaInstall={pwaInstall}
            onOpenWidget={handleOpenWidget}
          />
        )}
      </main>
    </div>
  );
}
