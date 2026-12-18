export type TimeInterval = [string, string];

export interface ScheduleData {
  region: string;
  regionName: string;
  operatorName: string;
  queue: string;
  todayDate: string;
  tomorrowDate: string;
  fetchedAt: string;
  serverSyncedAt: string;
  published: {
    today: boolean;
    tomorrow: boolean;
  };
  intervals: {
    today: TimeInterval[];
    tomorrow: TimeInterval[];
  };
}

export type DayKey = 'today' | 'tomorrow';

export type AppPage = 'overview' | 'schedule' | 'settings';

export type ThemeMode = 'light' | 'dark' | 'system' | 'smart';

export type AutoRefreshIntervalMinutes = 5 | 30 | 60;

export interface NotificationSettings {
  enabled: boolean;
  preOutageEnabled: boolean;
  leadMinutes: 5 | 15 | 30;
  notifyOnScheduleChange: boolean;
  notifyOnTomorrowPublished: boolean;
}

export type StatsPeriod = 'today' | 'week' | 'month';

export interface DailyStatRecord {
  date: string;
  powerOnMinutes: number;
  outageMinutes: number;
  intervalCount: number;
  updatedAt: string;
}

export type StatsHistoryMap = Record<string, DailyStatRecord>;

export interface InAppAlert {
  id: string;
  title: string;
  body: string;
  timestamp: string;
}
