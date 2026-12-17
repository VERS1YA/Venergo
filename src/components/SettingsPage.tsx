import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
  LayoutGrid,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import type {
  AutoRefreshIntervalMinutes,
  NotificationSettings,
  ScheduleData,
  ThemeMode,
} from '../types/schedule';
import { formatSyncDateTime, type KyivNow } from '../utils/scheduleEngine';
import { WidgetCard, type WidgetPreset } from './WidgetCard';

interface SettingsPageProps {
  theme: ThemeMode;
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
  kyivNow: KyivNow;
  pwaInstall: {
    isInstallable: boolean;
    isInstalled: boolean;
    isIOS: boolean;
    install: () => Promise<boolean>;
  };
  onOpenWidget: (preset: WidgetPreset) => void;
}

const LEAD_OPTIONS: Array<NotificationSettings['leadMinutes']> = [5, 15, 30];
const REFRESH_INTERVAL_OPTIONS: AutoRefreshIntervalMinutes[] = [5, 30, 60];

interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  disabled?: boolean;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onToggle,
  label,
  disabled = false,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onToggle}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 cursor-pointer ${
      checked ? 'bg-accent' : 'bg-switch-off'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
        checked ? 'translate-x-6 bg-on-solid' : 'translate-x-1 bg-white'
      }`}
    />
  </button>
);

export const SettingsPage: React.FC<SettingsPageProps> = ({
  theme,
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
  kyivNow,
  pwaInstall,
  onOpenWidget,
}) => {
  const [smartHintOpen, setSmartHintOpen] = useState(false);
  const [selectedWidget, setSelectedWidget] = useState<WidgetPreset>('status');
  const [copiedWidgetUrl, setCopiedWidgetUrl] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const smartHintRef = useRef<HTMLDivElement | null>(null);
  const lastBaseThemeRef = useRef<Exclude<ThemeMode, 'smart'>>(
    theme === 'smart' ? 'dark' : theme
  );

  useEffect(() => {
    if (theme !== 'smart') {
      lastBaseThemeRef.current = theme;
    }
  }, [theme]);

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
  const localHour = new Date().getHours();
  const isDarkPreview =
    theme === 'dark' ||
    (theme === 'smart' && (localHour < 8 || localHour >= 18)) ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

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

  return (
    <div className="space-y-3">
      <h1 className="text-xl sm:text-2xl leading-tight font-bold tracking-tight text-ink text-center">
        Настройки
      </h1>

      {/* Блок 1: Уведомления */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink">
              Уведомления
            </h2>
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
            notificationSettings.enabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
          }`}
        >
          {/* Предварительные уведомления + панель 5/15/30 мин */}
          <div className="rounded-xl bg-surface-well p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm leading-snug text-ink">
                Предварительные уведомления
              </span>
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

            {notificationSettings.preOutageEnabled && (
              <div className="pt-1 grid grid-cols-3 sm:inline-grid gap-2 w-full sm:w-auto">
                {LEAD_OPTIONS.map((mins) => {
                  const active = notificationSettings.leadMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={!notificationSettings.enabled}
                      onClick={() => onUpdateNotifications({ leadMinutes: mins })}
                      className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm leading-none tabular-nums rounded-lg transition-colors whitespace-nowrap text-center ${
                        active
                          ? 'bg-accent text-on-solid'
                          : 'bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink'
                      }`}
                    >
                      {mins} мин
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Уведомление об изменении в графике */}
          <div className="rounded-xl bg-surface-well p-3.5 flex items-center justify-between gap-4">
            <span className="text-sm leading-snug text-ink min-w-0">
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

          {/* Уведомление о публикации графика на завтра */}
          <div className="rounded-xl bg-surface-well p-3.5 flex items-center justify-between gap-4">
            <span className="text-sm leading-snug text-ink min-w-0">
              Уведомление о публикации графика на завтра
            </span>
            <ToggleSwitch
              checked={notificationSettings.notifyOnTomorrowPublished}
              disabled={!notificationSettings.enabled}
              onToggle={() =>
                onUpdateNotifications({
                  notifyOnTomorrowPublished: !notificationSettings.notifyOnTomorrowPublished,
                })
              }
              label="Уведомление о публикации графика на завтра"
            />
          </div>

          {/* Статус разрешения браузера и тест */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-surface-well p-3.5">
            <div className="flex items-center gap-2.5 text-sm leading-snug">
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
                  className="min-h-[36px] px-3.5 py-1.5 text-sm leading-none rounded-lg bg-surface text-ink hover:bg-surface-hover transition-colors whitespace-nowrap"
                >
                  Разрешить
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSendTestNotification()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-sm leading-none rounded-lg bg-accent text-on-solid hover:bg-accent-hover transition-colors whitespace-nowrap"
              >
                <BellRing className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Тест</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Блок 2: Автообновление */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-1.5 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink truncate">
              Автообновление
            </h2>
          </div>

          <ToggleSwitch
            checked={autoRefreshEnabled}
            onToggle={onToggleAutoRefresh}
            label="Автообновление"
          />
        </div>

        {autoRefreshEnabled && (
          <div className="rounded-xl bg-surface-well p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm leading-snug text-ink">
              Интервал автообновления
            </p>
            <div className="grid grid-cols-3 sm:inline-grid gap-2 w-full sm:w-auto shrink-0">
              {REFRESH_INTERVAL_OPTIONS.map((mins) => {
                const active = autoRefreshMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onChangeAutoRefreshMinutes(mins)}
                    className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm leading-none tabular-nums rounded-lg transition-colors whitespace-nowrap text-center ${
                      active
                        ? 'bg-accent text-on-solid'
                        : 'bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink'
                    }`}
                  >
                    {mins} мин
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs leading-normal text-ink-muted">
          <span>Последнее обновление</span>
          <span className="text-ink tabular-nums">
            {lastUpdatedAt ? formatSyncDateTime(lastUpdatedAt) : '—'}
          </span>
        </div>
      </section>

      {/* Блок 3: Тема */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
              {isDarkPreview ? (
                <Moon className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Sun className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
            </div>
            <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink">
              Тема
            </h2>
          </div>

          <div
            role="group"
            aria-label="Выбор темы"
            className={`grid grid-cols-3 sm:flex sm:flex-nowrap items-center gap-1 p-1 rounded-xl bg-surface-well w-full sm:w-auto transition-opacity ${
              isSmart ? 'opacity-60 hover:opacity-100' : 'opacity-100'
            }`}
          >
            {(
              [
                { id: 'system', label: 'Авто' },
                { id: 'light', label: 'Светлая' },
                { id: 'dark', label: 'Тёмная' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTheme(item.id)}
                className={`min-h-[36px] px-2 sm:px-3.5 py-1.5 text-xs sm:text-sm leading-none rounded-lg transition-colors whitespace-nowrap text-center ${
                  theme === item.id
                    ? 'bg-surface text-ink shadow-xs dark:shadow-none'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-surface-well p-3.5 flex items-center justify-between gap-4">
          <div ref={smartHintRef} className="relative flex items-center gap-1.5 min-w-0">
            <span className="text-sm leading-snug text-ink">
              Умная тема
            </span>

            <button
              type="button"
              onClick={() => setSmartHintOpen((prev) => !prev)}
              aria-label="Описание умной темы"
              aria-expanded={smartHintOpen}
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-ink-muted hover:text-ink transition-colors shrink-0"
            >
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            {smartHintOpen && (
              <div
                role="tooltip"
                className="absolute left-0 top-full mt-2 z-30 w-max max-w-[calc(100vw-6.5rem)] rounded-xl bg-surface border border-line shadow-lg p-3 space-y-1.5 text-xs leading-normal tabular-nums text-ink-secondary"
              >
                <div>Светлая: 08:00 - 17:59</div>
                <div>Тёмная: 18:00 - 7:59</div>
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

      {/* Блок 4: Виджеты */}
      <section className="rounded-2xl bg-surface shadow-xs dark:shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-solid flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="text-lg sm:text-xl leading-tight font-bold tracking-tight text-ink">
              Виджеты
            </h2>
          </div>

          {pwaInstall.isInstalled ? (
            <span className="inline-flex items-center gap-1.5 text-xs leading-normal text-power-on">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>PWA установлено</span>
            </span>
          ) : pwaInstall.isInstallable ? (
            <button
              type="button"
              onClick={() => void pwaInstall.install()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-sm leading-none rounded-lg bg-accent text-on-solid hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Установить PWA</span>
            </button>
          ) : pwaInstall.isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-sm leading-none rounded-lg bg-surface-well text-ink hover:bg-surface-hover transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Установить PWA</span>
            </button>
          ) : null}
        </div>

        {showIOSGuide && !pwaInstall.isInstalled && (
          <div className="rounded-xl bg-surface-well p-3.5 text-xs leading-normal text-ink-secondary space-y-1.5">
            <div>1. Нажмите кнопку «Поделиться» в панели Safari.</div>
            <div>2. Выберите «На экран Домой» и подтвердите добавление.</div>
          </div>
        )}

        <div
          role="group"
          aria-label="Выбор вида виджета"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-well w-full"
        >
          {(
            [
              { id: 'status', label: 'Статус и таймер' },
              { id: 'timeline', label: 'Шкала 24 часа' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedWidget(item.id)}
              className={`min-h-[36px] px-1.5 sm:px-3 py-1.5 text-xs sm:text-sm leading-none rounded-lg transition-colors whitespace-nowrap text-center ${
                selectedWidget === item.id
                  ? 'bg-surface text-ink shadow-xs dark:shadow-none'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <WidgetCard
          preset={selectedWidget}
          schedule={schedule}
          kyivNow={kyivNow}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOpenWidget(selectedWidget)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-sm leading-none rounded-lg bg-accent text-on-solid hover:bg-accent-hover transition-colors whitespace-nowrap"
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
                window.setTimeout(() => setCopiedWidgetUrl(false), 2000);
              });
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-sm leading-none rounded-lg bg-surface-well text-ink hover:bg-surface-hover transition-colors whitespace-nowrap"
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
          </button>
        </div>
      </section>
    </div>
  );
};
