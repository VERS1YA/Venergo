import React from 'react';
import { CalendarClock, RefreshCw, Settings, Zap } from 'lucide-react';
import type { AppPage } from '../types/schedule';

interface TopNavProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

const NAV_ITEMS: {
  id: AppPage;
  label: string;
  mobileLabel: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'overview', label: 'Обзор', mobileLabel: 'Обзор', icon: Zap },
  { id: 'schedule', label: 'График 6.1', mobileLabel: 'График', icon: CalendarClock },
];

export const TopNav = React.memo<TopNavProps>(
  ({ activePage, onNavigate, onRefresh, isRefreshing }) => {
    const isSettingsActive = activePage === 'settings';

    return (
      <>
        <header className="sticky top-0 z-30 bg-canvas">
          <div className="relative max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-2 text-xl leading-tight font-bold text-ink whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md px-1 -ml-1 transition-transform duration-150 active:scale-[0.96] cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="block dark:hidden h-5 aspect-[920/705] shrink-0 bg-[#D68F00] mask-[url('/logo.png')] mask-contain mask-no-repeat mask-center"
              />
              <img
                src="/logo.png"
                alt=""
                aria-hidden="true"
                width={26}
                height={20}
                decoding="async"
                className="hidden dark:block h-5 w-auto object-contain shrink-0"
              />
              <span>Venergo</span>
            </button>

            <nav
              aria-label="Основная навигация"
              className="hidden md:flex items-center gap-2 md:absolute md:left-1/2 md:-translate-x-1/2"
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
                    className={`inline-flex items-center justify-center h-9 rounded-lg transition-[color,padding,scale] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
                      isActive
                        ? 'px-2.5 text-ink'
                        : 'px-2 text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon
                      className="w-5 h-5 shrink-0"
                      strokeWidth={isActive ? 2.3 : 1.75}
                      aria-hidden="true"
                    />
                    <span
                      aria-hidden="true"
                      className={`grid transition-[grid-template-columns,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive
                          ? 'grid-cols-[1fr] opacity-100 ml-1.5'
                          : 'grid-cols-[0fr] opacity-0 ml-0'
                      }`}
                    >
                      <span className="overflow-hidden whitespace-nowrap text-sm">
                        {item.mobileLabel}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Обновить"
                title="Обновить"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-canvas-control text-ink hover:bg-surface-hover disabled:opacity-60 transition-[color,background-color,scale] duration-150 active:scale-[0.9] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer"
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
                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-[color,background-color,scale] duration-150 active:scale-[0.9] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer ${
                  isSettingsActive
                    ? 'bg-accent text-on-solid hover:bg-accent-hover'
                    : 'bg-canvas-control text-ink hover:bg-surface-hover'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isSettingsActive ? 'rotate-[60deg]' : 'rotate-0'
                  }`}
                >
                  <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>
        </header>

        <nav
          aria-label="Мобильная навигация"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-line/70"
        >
          <div className="grid grid-cols-2 h-11">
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
                  className={`flex items-center justify-center min-h-[44px] transition-[color,scale] duration-150 active:scale-[0.94] cursor-pointer ${
                    isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={isActive ? 2.3 : 1.75}
                    aria-hidden="true"
                  />
                  <span
                    aria-hidden="true"
                    className={`grid transition-[grid-template-columns,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? 'grid-cols-[1fr] opacity-100 ml-1.5'
                        : 'grid-cols-[0fr] opacity-0 ml-0'
                    }`}
                  >
                    <span className="overflow-hidden whitespace-nowrap text-sm">
                      {item.mobileLabel}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </>
    );
  }
);
