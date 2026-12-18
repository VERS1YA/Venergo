import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
} from 'lucide-react';
import type {
  AutoRefreshIntervalMinutes,
  NotificationSettings,
  ScheduleData,
  ThemeMode,
} from '../types/schedule';
import { formatSyncDateTime } from '../utils/scheduleEngine';
import {
  AnimatedBellIcon,
  AnimatedMoonIcon,
  AnimatedRefreshIcon,
  AnimatedSunIcon,
  AnimatedWidgetsIcon,
} from './AnimatedIcons';
import { WidgetCard, type WidgetPreset } from './WidgetCard';

interface SettingsPageProps {
  theme: ThemeMode;
  isDarkPreview: boolean;
  onChangeTheme: (theme: ThemeMode) => void;
  notificationSettings: NotificationSettings;
  onUpdateNotifications: (patch: Partial<NotificationSettings>) => void;
  permission: NotificationPermission;
  onRequestPermission: () => Promise<NotificationPermission>;
  onSendTestNotification: () => Promise<void>;
  autoRefreshEnabled: boolean;
  autoRefreshMinutes: AutoRefreshIntervalMinutes;
  onToggleAutoRefresh: () => void;
  onChangeAutoRefreshMinutes: (minutes: AutoRefreshIntervalMinutes) => void;
  lastUpdatedAt: string | null;
  schedule: ScheduleData | null;
  pwaInstall: {
    isInstallable: boolean;
    isInstalled: boolean;
    isIOS: boolean;
    install: () => Promise<boolean>;
  };
  onOpenWidget: (preset: WidgetPreset) => void;
}

const LEAD_OPTIONS: ReadonlyArray<NotificationSettings['leadMinutes']> = [5, 15, 30];
const REFRESH_INTERVAL_OPTIONS: ReadonlyArray<AutoRefreshIntervalMinutes> = [5, 30, 60];
const THEME_OPTIONS: ReadonlyArray<{ id: Exclude<ThemeMode, 'smart'>; label: string }> = [
  { id: 'system', label: 'Авто' },
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
];
const WIDGET_OPTIONS: ReadonlyArray<{ id: WidgetPreset; label: string }> = [
  { id: 'status', label: 'Статус и таймер' },
  { id: 'timeline', label: 'Шкала 24 часа' },
];

function getGap3ThumbShift(index: number): string {
  if (index === 0) return 'translate-x-0';
  if (index === 1) return 'translate-x-[calc(100%+8px)]';
  return 'translate-x-[calc(200%+16px)]';
}

interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  disabled?: boolean;
}

const ToggleSwitch = React.memo<ToggleSwitchProps>(
  ({ checked, onToggle, label, disabled = false }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-[background-color,scale] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 cursor-pointer active:scale-[0.94] disabled:active:scale-100 ${
        checked ? 'bg-accent' : 'bg-switch-off'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full shadow-xs transition-[translate,background-color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          checked ? 'translate-x-6 bg-on-solid' : 'translate-x-1 bg-white'
        }`}
      />
    </button>
  )
);

export const SettingsPage = React.memo<SettingsPageProps>(
  ({
    theme,
    isDarkPreview,
    onChangeTheme,
    notificationSettings,
    onUpdateNotifications,
    permission,
    onRequestPermission,
    onSendTestNotification,
    autoRefreshEnabled,
    autoRefreshMinutes,
    onToggleAutoRefresh,
    onChangeAutoRefreshMinutes,
    lastUpdatedAt,
    schedule,
    pwaInstall,
    onOpenWidget,
  }) => {
    const [smartHintOpen, setSmartHintOpen] = useState(false);
    const [selectedWidget, setSelectedWidget] = useState<WidgetPreset>('status');
    const [copiedWidgetUrl, setCopiedWidgetUrl] = useState(false);
    const [showIOSGuide, setShowIOSGuide] = useState(false);
    const smartHintRef = useRef<HTMLDivElement | null>(null);
    const copiedTimerRef = useRef<number | null>(null);
    const lastBaseThemeRef = useRef<Exclude<ThemeMode, 'smart'>>(
      theme === 'smart' ? 'dark' : theme
    );

    useEffect(() => {
      if (theme !== 'smart') {
        lastBaseThemeRef.current = theme;
      }
    }, [theme]);

    useEffect(() => {
      return () => {
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current);
        }
      };
    }, []);

    useEffect(() => {
      if (!smartHintOpen) return;
      const handlePointerDown = (e: PointerEvent) => {
        if (smartHintRef.current && !smartHintRef.current.contains(e.target as Node)) {
          setSmartHintOpen(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setSmartHintOpen(false);
      };
      document.addEventListener('pointerdown', handlePointerDown);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('pointerdown', handlePointerDown);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [smartHintOpen]);

    const isSmart = theme === 'smart';

    const handleToggleSmart = () => {
      if (isSmart) {
        onChangeTheme(lastBaseThemeRef.current);
      } else {
        onChangeTheme('smart');
      }
    };

    const permissionText =
      permission === 'granted'
        ? 'Разрешены'
        : permission === 'denied'
        ? 'Заблокированы'
        : 'Не настроены';

    const leadIndex = LEAD_OPTIONS.indexOf(notificationSettings.leadMinutes);
    const refreshIndex = REFRESH_INTERVAL_OPTIONS.indexOf(autoRefreshMinutes);
    const themeIndex =
      theme === 'system' ? 0 : theme === 'light' ? 1 : theme === 'dark' ? 2 : -1;
    const themeThumbShift =
      themeIndex === 0
        ? 'translate-x-0'
        : themeIndex === 1
        ? 'translate-x-full'
        : 'translate-x-[200%]';

    return (
      <div className="space-y-3">
        <h1 className="text-xl leading-tight font-bold text-ink text-center venergo-section-enter">
          Настройки
        </h1>

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3 venergo-section-enter venergo-delay-1">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
                <AnimatedBellIcon active={notificationSettings.enabled} />
              </div>
              <h2 className="text-xl leading-tight font-bold text-ink">Уведомления</h2>
            </div>

            <ToggleSwitch
              checked={notificationSettings.enabled}
              onToggle={() =>
                onUpdateNotifications({ enabled: !notificationSettings.enabled })
              }
              label="Уведомления"
            />
          </div>

          <div
            className={`space-y-2.5 transition-opacity ${
              notificationSettings.enabled
                ? 'opacity-100'
                : 'opacity-45 pointer-events-none'
            }`}
          >
            <div className="rounded-xl bg-surface-well p-3.5">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-ink">Предварительные уведомления</span>
                <ToggleSwitch
                  checked={notificationSettings.preOutageEnabled}
                  disabled={!notificationSettings.enabled}
                  onToggle={() =>
                    onUpdateNotifications({
                      preOutageEnabled: !notificationSettings.preOutageEnabled,
                    })
                  }
                  label="Предварительные уведомления"
                />
              </div>

              <div
                aria-hidden={!notificationSettings.preOutageEnabled}
                inert={!notificationSettings.preOutageEnabled}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  notificationSettings.preOutageEnabled
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="pt-3.5">
                    <div className="relative grid grid-cols-3 sm:inline-grid gap-2 w-full sm:w-auto">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 grid grid-cols-3 gap-2 pointer-events-none z-0"
                      >
                        <span className="rounded-lg bg-surface" />
                        <span className="rounded-lg bg-surface" />
                        <span className="rounded-lg bg-surface" />
                      </div>
                      {leadIndex >= 0 && (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-y-0 left-0 w-[calc((100%-16px)/3)] rounded-lg bg-accent pointer-events-none z-10 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${getGap3ThumbShift(
                            leadIndex
                          )}`}
                        />
                      )}
                      {LEAD_OPTIONS.map((mins) => {
                        const active = notificationSettings.leadMinutes === mins;
                        return (
                          <button
                            key={mins}
                            type="button"
                            disabled={!notificationSettings.enabled}
                            onClick={() => onUpdateNotifications({ leadMinutes: mins })}
                            className={`relative z-20 flex items-center justify-center min-h-[40px] px-2.5 sm:px-3.5 py-2 text-sm tabular-nums rounded-lg transition-[color,background-color,scale] duration-150 active:scale-[0.97] whitespace-nowrap text-center cursor-pointer ${
                              active
                                ? 'text-on-solid'
                                : 'text-ink-secondary hover:bg-surface-hover hover:text-ink'
                            }`}
                          >
                            {mins} мин
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-well p-3.5 flex items-center justify-between gap-4">
              <span className="text-sm text-ink min-w-0">
                Уведомление об изменении в графике
              </span>
              <ToggleSwitch
                checked={notificationSettings.notifyOnScheduleChange}
                disabled={!notificationSettings.enabled}
                onToggle={() =>
                  onUpdateNotifications({
                    notifyOnScheduleChange: !notificationSettings.notifyOnScheduleChange,
                  })
                }
                label="Уведомление об изменении в графике"
              />
            </div>

            <div className="rounded-xl bg-surface-well p-3.5 flex items-center justify-between gap-4">
              <span className="text-sm text-ink min-w-0">
                Уведомление о публикации графика на завтра
              </span>
              <ToggleSwitch
                checked={notificationSettings.notifyOnTomorrowPublished}
                disabled={!notificationSettings.enabled}
                onToggle={() =>
                  onUpdateNotifications({
                    notifyOnTomorrowPublished:
                      !notificationSettings.notifyOnTomorrowPublished,
                  })
                }
                label="Уведомление о публикации графика на завтра"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-surface-well p-3.5">
              <div className="flex items-center gap-2.5 text-sm">
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 ${
                    permission === 'granted' ? 'text-power-on' : 'text-power-warn'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-ink-secondary">
                  Браузер: <span className="text-ink">{permissionText}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {permission !== 'granted' && (
                  <button
                    type="button"
                    onClick={() => void onRequestPermission()}
                    className="min-h-[40px] px-4 py-2 text-sm rounded-lg bg-surface text-ink hover:bg-surface-hover transition-[color,background-color,scale] duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer"
                  >
                    Разрешить
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onSendTestNotification()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-sm rounded-lg bg-accent text-on-solid hover:bg-accent-hover transition-[color,background-color,scale] duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer"
                >
                  <BellRing className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Тест</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3 venergo-section-enter venergo-delay-2">
          <div>
            <div className="flex items-center justify-between gap-1.5 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
                  <AnimatedRefreshIcon active={autoRefreshEnabled} />
                </div>
                <h2 className="text-xl leading-tight font-bold text-ink truncate">
                  Автообновление
                </h2>
              </div>

              <ToggleSwitch
                checked={autoRefreshEnabled}
                onToggle={onToggleAutoRefresh}
                label="Автообновление"
              />
            </div>

            <div
              aria-hidden={!autoRefreshEnabled}
              inert={!autoRefreshEnabled}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                autoRefreshEnabled
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                <div className="pt-3">
                  <div className="rounded-xl bg-surface-well p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm text-ink">Интервал автообновления</p>
                    <div className="relative grid grid-cols-3 sm:inline-grid gap-2 w-full sm:w-auto shrink-0">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 grid grid-cols-3 gap-2 pointer-events-none z-0"
                      >
                        <span className="rounded-lg bg-surface" />
                        <span className="rounded-lg bg-surface" />
                        <span className="rounded-lg bg-surface" />
                      </div>
                      {refreshIndex >= 0 && (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-y-0 left-0 w-[calc((100%-16px)/3)] rounded-lg bg-accent pointer-events-none z-10 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${getGap3ThumbShift(
                            refreshIndex
                          )}`}
                        />
                      )}
                      {REFRESH_INTERVAL_OPTIONS.map((mins) => {
                        const active = autoRefreshMinutes === mins;
                        return (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => onChangeAutoRefreshMinutes(mins)}
                            className={`relative z-20 flex items-center justify-center min-h-[40px] px-2.5 sm:px-3.5 py-2 text-sm tabular-nums rounded-lg transition-[color,background-color,scale] duration-150 active:scale-[0.97] whitespace-nowrap text-center cursor-pointer ${
                              active
                                ? 'text-on-solid'
                                : 'text-ink-secondary hover:bg-surface-hover hover:text-ink'
                            }`}
                          >
                            {mins} мин
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
            <span>Последнее обновление</span>
            <span className="text-ink tabular-nums">
              {lastUpdatedAt ? formatSyncDateTime(lastUpdatedAt) : '—'}
            </span>
          </div>
        </section>

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3 venergo-section-enter venergo-delay-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 overflow-hidden venergo-icon-box">
                <span
                  key={isDarkPreview ? 'moon' : 'sun'}
                  className="flex items-center justify-center venergo-icon-pop"
                >
                  {isDarkPreview ? <AnimatedMoonIcon /> : <AnimatedSunIcon />}
                </span>
              </div>
              <h2 className="text-xl leading-tight font-bold text-ink">Тема</h2>
            </div>

            <div
              role="group"
              aria-label="Выбор темы"
              className={`relative grid grid-cols-3 sm:inline-grid p-1 rounded-xl bg-surface-well w-full sm:w-auto transition-opacity ${
                isSmart ? 'opacity-60 hover:opacity-100' : 'opacity-100'
              }`}
            >
              {themeIndex >= 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-surface shadow-xs dark:shadow-none pointer-events-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${themeThumbShift}`}
                />
              )}
              {THEME_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTheme(item.id)}
                  className={`relative z-10 flex items-center justify-center min-h-[40px] px-2 sm:px-3.5 py-2 text-sm rounded-lg transition-[color,scale] duration-150 active:scale-[0.97] whitespace-nowrap text-center cursor-pointer ${
                    theme === item.id ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-surface-well p-3.5 flex items-center justify-between gap-4">
            <div ref={smartHintRef} className="relative flex items-center gap-1.5 min-w-0">
              <span className="text-sm text-ink">Умная тема</span>

              <button
                type="button"
                onClick={() => setSmartHintOpen((prev) => !prev)}
                aria-label="Описание умной темы"
                aria-expanded={smartHintOpen}
                className="inline-flex items-center justify-center w-7 h-7 rounded-full text-ink-muted hover:text-ink transition-colors shrink-0 cursor-pointer"
              >
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {smartHintOpen && (
                <div
                  role="tooltip"
                  className="absolute left-0 top-full mt-2 z-30 w-max max-w-[calc(100vw-6.5rem)] rounded-xl bg-surface border border-line shadow-lg p-3 space-y-1.5 text-sm tabular-nums text-ink-secondary origin-top-left venergo-popover-enter"
                >
                  <div>Светлая: 08:00 - 17:59</div>
                  <div>Тёмная: 18:00 - 07:59</div>
                </div>
              )}
            </div>

            <ToggleSwitch
              checked={isSmart}
              onToggle={handleToggleSmart}
              label="Умная тема"
            />
          </div>
        </section>

        <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none dark:border dark:border-line/60 p-4 sm:p-5 space-y-3 venergo-section-enter venergo-delay-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0 venergo-icon-box">
                  <AnimatedWidgetsIcon />
                </div>
                <h2 className="text-xl leading-tight font-bold text-ink">Виджеты</h2>
              </div>

              {pwaInstall.isInstalled ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-power-on">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>PWA установлено</span>
                </span>
              ) : pwaInstall.isInstallable ? (
                <button
                  type="button"
                  onClick={() => void pwaInstall.install()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-sm rounded-lg bg-accent text-on-solid hover:bg-accent-hover transition-[color,background-color,scale] duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Установить PWA</span>
                </button>
              ) : pwaInstall.isIOS ? (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-sm rounded-lg bg-surface-well text-ink hover:bg-surface-hover transition-[color,background-color,scale] duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Установить PWA</span>
                </button>
              ) : null}
            </div>

            {!pwaInstall.isInstalled && (
              <div
                aria-hidden={!showIOSGuide}
                inert={!showIOSGuide}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  showIOSGuide
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="pt-3">
                    <div className="rounded-xl bg-surface-well p-3.5 text-sm text-ink-secondary space-y-1.5">
                      <div>1. Нажмите кнопку «Поделиться» в панели Safari.</div>
                      <div>2. Выберите «На экран Домой» и подтвердите добавление.</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            role="group"
            aria-label="Выбор вида виджета"
            className="relative grid grid-cols-2 p-1 rounded-xl bg-surface-well w-full"
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-1 left-1 w-[calc((100%-8px)/2)] rounded-lg bg-surface shadow-xs dark:shadow-none pointer-events-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                selectedWidget === 'status' ? 'translate-x-0' : 'translate-x-full'
              }`}
            />
            {WIDGET_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedWidget(item.id)}
                className={`relative z-10 flex items-center justify-center min-h-[40px] px-1.5 sm:px-3 py-2 text-sm rounded-lg transition-[color,scale] duration-150 active:scale-[0.97] whitespace-nowrap text-center cursor-pointer ${
                  selectedWidget === item.id
                    ? 'text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <WidgetCard preset={selectedWidget} schedule={schedule} />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenWidget(selectedWidget)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-sm rounded-lg bg-accent text-on-solid hover:bg-accent-hover transition-[color,background-color,scale] duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Открыть</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/?embed=1&widget=${selectedWidget}`;
                void navigator.clipboard?.writeText(url).then(() => {
                  setCopiedWidgetUrl(true);
                  if (copiedTimerRef.current !== null) {
                    window.clearTimeout(copiedTimerRef.current);
                  }
                  copiedTimerRef.current = window.setTimeout(() => {
                    setCopiedWidgetUrl(false);
                    copiedTimerRef.current = null;
                  }, 2000);
                });
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-sm rounded-lg bg-surface-well text-ink hover:bg-surface-hover transition-[color,background-color,scale] duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer"
            >
              <span
                key={copiedWidgetUrl ? 'copied' : 'copy'}
                className="inline-flex items-center gap-1.5 venergo-fade-up"
              >
                {copiedWidgetUrl ? (
                  <>
                    <Check className="w-4 h-4 text-power-on shrink-0" aria-hidden="true" />
                    <span>Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Ссылка</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </section>
      </div>
    );
  }
);
