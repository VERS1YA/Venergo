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
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3225] dark:focus-visible:ring-blue-500 disabled:opacity-40 cursor-pointer ${
      checked ? 'bg-[#4A3225] dark:bg-blue-600' : 'bg-[#C8B79D] dark:bg-neutral-700'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-[#EFE6D8] dark:bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-1'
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
      <h1 className="font-display type-heading tracking-tight text-[#3D281E] dark:text-white">
        Настройки
      </h1>

      {/* Блок 1: Уведомления */}
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#DCCEB8] dark:bg-[#141416] text-[#4A3225] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="font-display type-heading text-[#3D281E] dark:text-white">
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
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <span className="type-body text-[#3D281E] dark:text-white">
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
                      className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 type-body font-mono rounded-lg transition-colors whitespace-nowrap text-center ${
                        active
                          ? 'bg-[#4A3225] text-[#E5D9C6] dark:bg-blue-600 dark:text-white'
                          : 'bg-[#E5D9C6] dark:bg-[#1C1C1F] text-[#5A4234] dark:text-neutral-300 hover:bg-[#D2C2A8] dark:hover:bg-neutral-800'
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
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 flex items-center justify-between gap-4">
            <span className="type-body text-[#3D281E] dark:text-white min-w-0 leading-snug">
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
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 flex items-center justify-between gap-4">
            <span className="type-body text-[#3D281E] dark:text-white min-w-0 leading-snug">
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5">
            <div className="flex items-center gap-2.5 type-body">
              <CheckCircle2
                className={`w-5 h-5 shrink-0 ${
                  permission === 'granted'
                    ? 'text-green-700 dark:text-green-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
                aria-hidden="true"
              />
              <span className="text-[#5A4234] dark:text-neutral-300">
                Браузер: <span className="text-[#3D281E] dark:text-white">{permissionText}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {permission !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void onRequestPermission()}
                  className="min-h-[36px] px-3.5 py-1.5 type-body rounded-lg bg-[#E5D9C6] dark:bg-[#1C1C1F] text-[#3D281E] dark:text-neutral-100 hover:bg-[#D2C2A8] dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
                >
                  Разрешить
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSendTestNotification()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 type-body rounded-lg bg-[#4A3225] text-[#E5D9C6] hover:bg-[#5B3F2F] dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                <BellRing className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Тест</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Блок 2: Автообновление */}
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#DCCEB8] dark:bg-[#141416] text-[#4A3225] dark:text-blue-400 flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="font-display type-heading text-[#3D281E] dark:text-white truncate">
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
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="type-body text-[#3D281E] dark:text-white">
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
                    className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 type-body font-mono rounded-lg transition-colors whitespace-nowrap text-center ${
                      active
                        ? 'bg-[#4A3225] text-[#E5D9C6] dark:bg-blue-600 dark:text-white'
                        : 'bg-[#E5D9C6] dark:bg-[#1C1C1F] text-[#5A4234] dark:text-neutral-300 hover:bg-[#D2C2A8] dark:hover:bg-neutral-800'
                    }`}
                  >
                    {mins} мин
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 type-caption text-[#6E5444] dark:text-neutral-400">
          <span>Последнее обновление</span>
          <span className="font-mono text-[#3D281E] dark:text-neutral-200">
            {lastUpdatedAt ? formatSyncDateTime(lastUpdatedAt) : '—'}
          </span>
        </div>
      </section>

      {/* Блок 3: Тема */}
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#DCCEB8] dark:bg-[#141416] flex items-center justify-center shrink-0">
              {isDarkPreview ? (
                <Moon className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
              ) : (
                <Sun className="w-5 h-5 text-amber-500 shrink-0" aria-hidden="true" />
              )}
            </div>
            <h2 className="font-display type-heading text-[#3D281E] dark:text-white">
              Тема
            </h2>
          </div>

          <div
            role="group"
            aria-label="Выбор темы"
            className={`grid grid-cols-3 sm:flex sm:flex-nowrap items-center gap-1 p-1 rounded-xl bg-[#DCCEB8] dark:bg-[#141416] w-full sm:w-auto transition-opacity ${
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
                className={`min-h-[36px] px-2 sm:px-3.5 py-1.5 type-body rounded-lg transition-colors whitespace-nowrap text-center ${
                  theme === item.id
                    ? 'bg-[#E5D9C6] dark:bg-[#1C1C1F] text-[#3D281E] dark:text-white shadow-xs dark:shadow-none'
                    : 'text-[#6E5444] dark:text-neutral-400 hover:text-[#3D281E] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 flex items-center justify-between gap-4">
          <div ref={smartHintRef} className="relative flex items-center gap-1.5 min-w-0">
            <span className="type-body text-[#3D281E] dark:text-white leading-snug">
              Умная тема
            </span>

            <button
              type="button"
              onClick={() => setSmartHintOpen((prev) => !prev)}
              aria-label="Описание умной темы"
              aria-expanded={smartHintOpen}
              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[#6E5444] hover:text-[#3D281E] dark:text-neutral-400 dark:hover:text-neutral-200 transition-colors shrink-0"
            >
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            {smartHintOpen && (
              <div
                role="tooltip"
                className="absolute left-0 top-full mt-2 z-30 w-max max-w-[calc(100vw-6.5rem)] rounded-xl bg-[#E5D9C6] dark:bg-[#141416] shadow-lg p-3 space-y-1 type-caption leading-relaxed text-[#5A4234] dark:text-neutral-200"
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
      <section className="rounded-2xl bg-[#E5D9C6] shadow-xs dark:shadow-none dark:bg-[#1C1C1F] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#DCCEB8] dark:bg-[#141416] text-[#4A3225] dark:text-blue-400 flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="font-display type-heading text-[#3D281E] dark:text-white">
              Виджеты
            </h2>
          </div>

          {pwaInstall.isInstalled ? (
            <span className="inline-flex items-center gap-1.5 type-caption text-green-700 dark:text-green-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>PWA установлено</span>
            </span>
          ) : pwaInstall.isInstallable ? (
            <button
              type="button"
              onClick={() => void pwaInstall.install()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 type-body rounded-lg bg-[#4A3225] text-[#E5D9C6] hover:bg-[#5B3F2F] dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Установить PWA</span>
            </button>
          ) : pwaInstall.isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 type-body rounded-lg bg-[#DCCEB8] text-[#3D281E] hover:bg-[#D2C2A8] dark:bg-[#141416] dark:text-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Установить PWA</span>
            </button>
          ) : null}
        </div>

        {showIOSGuide && !pwaInstall.isInstalled && (
          <div className="rounded-xl bg-[#DCCEB8] dark:bg-[#141416] p-3.5 type-caption text-[#5A4234] dark:text-neutral-300 space-y-1">
            <div>1. Нажмите кнопку «Поделиться» в панели Safari.</div>
            <div>2. Выберите «На экран Домой» и подтвердите добавление.</div>
          </div>
        )}

        <div
          role="group"
          aria-label="Выбор вида виджета"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#DCCEB8] dark:bg-[#141416] w-full"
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
              className={`min-h-[36px] px-3 py-1.5 type-body rounded-lg transition-colors whitespace-nowrap text-center ${
                selectedWidget === item.id
                  ? 'bg-[#E5D9C6] dark:bg-[#1C1C1F] text-[#3D281E] dark:text-white shadow-xs dark:shadow-none'
                  : 'text-[#6E5444] dark:text-neutral-400 hover:text-[#3D281E] dark:hover:text-white'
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 type-body rounded-lg bg-[#4A3225] text-[#E5D9C6] hover:bg-[#5B3F2F] dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 type-body rounded-lg bg-[#DCCEB8] text-[#3D281E] hover:bg-[#D2C2A8] dark:bg-[#141416] dark:text-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            {copiedWidgetUrl ? (
              <>
                <Check className="w-4 h-4 text-green-700 dark:text-green-400 shrink-0" aria-hidden="true" />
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
