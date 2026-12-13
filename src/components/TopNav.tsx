import React from 'react';
import { CalendarClock, RefreshCw, Settings, Zap } from 'lucide-react';
import type { AppPage } from '../types/schedule';

interface TopNavProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

const NAV_ITEMS: { id: AppPage; label: string; mobileLabel: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Обзор', mobileLabel: 'Обзор', icon: Zap },
  { id: 'schedule', label: 'График 6.1', mobileLabel: 'График', icon: CalendarClock },
];

export const TopNav: React.FC<TopNavProps> = ({
  activePage,
  onNavigate,
  onRefresh,
  isRefreshing,
}) => {
  const isSettingsActive = activePage === 'settings';

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#EFE6D8]/90 dark:bg-[#141416]/90 backdrop-blur-md">
        <div className="relative max-w-5xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-2.5 font-display type-heading tracking-tight text-[#3D281E] dark:text-neutral-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3225] dark:focus-visible:ring-blue-500 rounded-md px-1 -ml-1"
            >
              <span
                aria-hidden="true"
                className="block dark:hidden h-5 sm:h-6 aspect-[920/705] shrink-0 bg-[#D68F00] mask-[url('/logo.png')] mask-contain mask-no-repeat mask-center"
              />
              <img
                src="/logo.png"
                alt=""
                aria-hidden="true"
                className="hidden dark:block h-5 sm:h-6 w-auto object-contain shrink-0"
              />
              <span>Venergo</span>
            </button>

            <nav
              aria-label="Основная навигация"
              className="hidden md:flex items-center gap-4 md:absolute md:left-1/2 md:-translate-x-1/2"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-label={item.label}
                    title={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3225] dark:focus-visible:ring-blue-500 ${
                      isActive
                        ? 'text-[#3D281E] dark:text-white'
                        : 'text-[#8A715F] hover:text-[#3D281E] dark:text-neutral-500 dark:hover:text-neutral-200'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-1 -bottom-2 h-[2.5px] rounded-full bg-[#3D281E] dark:bg-white"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Обновить"
                title="Обновить"
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#DCCEB8] text-[#3D281E] hover:bg-[#D2C2A8] dark:bg-[#1C1C1F] dark:text-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-60 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3225] dark:focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#EFE6D8] dark:focus-visible:ring-offset-[#141416]"
              >
                <RefreshCw
                  className={`w-5 h-5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => onNavigate(isSettingsActive ? 'overview' : 'settings')}
                aria-label="Настройки"
                title="Настройки"
                aria-pressed={isSettingsActive}
                className={`inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3225] dark:focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#EFE6D8] dark:focus-visible:ring-offset-[#141416] ${
                  isSettingsActive
                    ? 'bg-[#4A3225] text-[#E5D9C6] hover:bg-[#5B3F2F] dark:bg-blue-600 dark:text-white dark:hover:bg-blue-700'
                    : 'bg-[#DCCEB8] text-[#3D281E] hover:bg-[#D2C2A8] dark:bg-[#1C1C1F] dark:text-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <nav
          aria-label="Мобильная навигация"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#E5D9C6]/95 dark:bg-[#1C1C1F]/95 backdrop-blur-md border-t border-[#D2C2A8]/60 dark:border-neutral-800/80"
        >
          <div className="grid grid-cols-2 h-14">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-label={item.label}
                  title={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex items-center justify-center min-h-[44px] transition-colors ${
                    isActive
                      ? 'text-[#3D281E] dark:text-white'
                      : 'text-[#8A715F] hover:text-[#3D281E] dark:text-neutral-500 dark:hover:text-neutral-200'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-px inset-x-0 h-[2.5px] bg-[#3D281E] dark:bg-white"
                    />
                  )}
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </nav>
    </>
  );
};
