import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const KOLIBUDE_BASE_URL = 'https://kolybude.com';
const TARGET_REGION = 'vinnytsia';
const TARGET_QUEUE = '6.1';

interface TokenCache {
  accessToken: string;
  expiresAtMs: number;
}

interface KolybudeSchedulePayload {
  region: string;
  todayDate: string;
  tomorrowDate: string;
  fetchedAt: string;
  published: {
    today: boolean;
    tomorrow: boolean;
  };
  schedules: Record<string, {
    today: [string, string][];
    tomorrow: [string, string][];
  }>;
}

interface ScheduleCache {
  data: KolybudeSchedulePayload;
  cachedAtMs: number;
}

interface DailyStatRecord {
  date: string;
  powerOnMinutes: number;
  outageMinutes: number;
  intervalCount: number;
  updatedAt: string;
}

type StatsHistoryMap = Record<string, DailyStatRecord>;

let tokenCache: TokenCache | null = null;
let scheduleCache: ScheduleCache | null = null;
let inFlightSchedule: Promise<KolybudeSchedulePayload> | null = null;
const SCHEDULE_CACHE_TTL_MS = 60_000;
const STATS_FILE_PATH = path.resolve(__dirname, 'data', 'stats-history.json');
const MAX_HISTORY_DAYS = 90;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KYIV_TIME_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kyiv',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function parseTimeMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

function normalizeServerIntervals(intervals: [string, string][]): [number, number][] {
  const sorted = intervals
    .map(([s, e]) => [parseTimeMinutes(s), parseTimeMinutes(e)] as [number, number])
    .filter(([s, e]) => e > s)
    .sort((a, b) => a[0] - b[0]);

  const merged: [number, number][] = [];
  for (const [s, e] of sorted) {
    if (merged.length === 0) {
      merged.push([s, e]);
      continue;
    }
    const prev = merged[merged.length - 1];
    if (s <= prev[1]) {
      if (e > prev[1]) prev[1] = e;
    } else {
      merged.push([s, e]);
    }
  }
  return merged;
}

function loadServerStatsHistory(): StatsHistoryMap {
  try {
    if (!fs.existsSync(STATS_FILE_PATH)) return {};
    const raw = fs.readFileSync(STATS_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: StatsHistoryMap = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!ISO_DATE_RE.test(key) || !val || typeof val !== 'object') continue;
      const rec = val as Partial<DailyStatRecord>;
      if (
        typeof rec.outageMinutes === 'number' &&
        typeof rec.powerOnMinutes === 'number' &&
        rec.outageMinutes >= 0 &&
        rec.outageMinutes <= 1440
      ) {
        clean[key] = {
          date: key,
          outageMinutes: Math.round(rec.outageMinutes),
          powerOnMinutes: Math.max(0, 1440 - Math.round(rec.outageMinutes)),
          intervalCount: typeof rec.intervalCount === 'number' ? rec.intervalCount : 0,
          updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

let statsHistory: StatsHistoryMap = loadServerStatsHistory();

function saveServerStatsHistory(map: StatsHistoryMap): void {
  try {
    const keys = Object.keys(map)
      .filter((k) => ISO_DATE_RE.test(k))
      .sort()
      .slice(-MAX_HISTORY_DAYS);
    const pruned: StatsHistoryMap = {};
    for (const key of keys) {
      pruned[key] = map[key];
    }
    statsHistory = pruned;
    fs.mkdirSync(path.dirname(STATS_FILE_PATH), { recursive: true });
    fs.writeFileSync(STATS_FILE_PATH, JSON.stringify(pruned, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist stats history:', err);
  }
}

function recordStatsFromPayload(payload: KolybudeSchedulePayload): void {
  if (!payload.todayDate || !ISO_DATE_RE.test(payload.todayDate)) return;
  const rawToday = Array.isArray(payload.schedules?.[TARGET_QUEUE]?.today)
    ? payload.schedules[TARGET_QUEUE].today
    : [];
  const merged = normalizeServerIntervals(rawToday);
  const outageMinutes = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
  const powerOnMinutes = Math.max(0, 1440 - outageMinutes);
  const intervalCount = merged.length;
  const updatedAt = new Date().toISOString();

  const existing = statsHistory[payload.todayDate];
  if (
    existing &&
    existing.outageMinutes === outageMinutes &&
    existing.powerOnMinutes === powerOnMinutes &&
    existing.intervalCount === intervalCount
  ) {
    return;
  }

  saveServerStatsHistory({
    ...statsHistory,
    [payload.todayDate]: {
      date: payload.todayDate,
      powerOnMinutes,
      outageMinutes,
      intervalCount,
      updatedAt,
    },
  });
}

function getCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.KOLIBUDE_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.KOLIBUDE_CLIENT_SECRET?.trim() || '';
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}

async function getPartnerAccessToken(forceRefresh = false): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && tokenCache && now < tokenCache.expiresAtMs - 30_000) {
    return tokenCache.accessToken;
  }

  const creds = getCredentials();
  if (!creds) {
    throw new Error('CREDENTIALS_MISSING');
  }

  const basicAuth = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');
  const response = await fetch(`${KOLIBUDE_BASE_URL}/api/partners/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    throw new Error(`OAUTH_ERROR_${response.status}: ${bodyText.slice(0, 200)}`);
  }

  const json = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!json.access_token) {
    throw new Error('OAUTH_NO_TOKEN');
  }

  const expiresInSec = typeof json.expires_in === 'number' ? json.expires_in : 600;
  tokenCache = {
    accessToken: json.access_token,
    expiresAtMs: now + expiresInSec * 1000,
  };

  return tokenCache.accessToken;
}

async function fetchVinnytsiaSchedule(forceRefresh = false): Promise<KolybudeSchedulePayload> {
  const now = Date.now();
  if (!forceRefresh && scheduleCache && now - scheduleCache.cachedAtMs < SCHEDULE_CACHE_TTL_MS) {
    return scheduleCache.data;
  }

  if (inFlightSchedule) {
    return inFlightSchedule;
  }

  inFlightSchedule = (async () => {
    let token = await getPartnerAccessToken(false);
    let res = await fetch(`${KOLIBUDE_BASE_URL}/api/partners/v1/schedules/${TARGET_REGION}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 401) {
      token = await getPartnerAccessToken(true);
      res = await fetch(`${KOLIBUDE_BASE_URL}/api/partners/v1/schedules/${TARGET_REGION}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      });
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`API_ERROR_${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as KolybudeSchedulePayload;
    scheduleCache = {
      data,
      cachedAtMs: Date.now(),
    };
    recordStatsFromPayload(data);
    return data;
  })().finally(() => {
    inFlightSchedule = null;
  });

  return inFlightSchedule;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req: Request, res: Response) => {
    const creds = getCredentials();
    res.json({
      ok: true,
      configured: Boolean(creds),
      region: TARGET_REGION,
      queue: TARGET_QUEUE,
    });
  });

  app.get('/api/schedule', async (req: Request, res: Response) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    const creds = getCredentials();

    if (!creds) {
      res.status(503).json({
        error: 'credentials_missing',
        message: 'Не настроены KOLIBUDE_CLIENT_ID и KOLIBUDE_CLIENT_SECRET в переменных окружения (Secrets).',
      });
      return;
    }

    try {
      const payload = await fetchVinnytsiaSchedule(force);
      const queueSchedule = payload.schedules?.[TARGET_QUEUE] ?? { today: [], tomorrow: [] };

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        region: payload.region || TARGET_REGION,
        regionName: 'Винницкая область',
        operatorName: 'АТ «Вінницяобленерго»',
        queue: TARGET_QUEUE,
        todayDate: payload.todayDate,
        tomorrowDate: payload.tomorrowDate,
        fetchedAt: payload.fetchedAt,
        serverSyncedAt: new Date().toISOString(),
        published: {
          today: Boolean(payload.published?.today),
          tomorrow: Boolean(payload.published?.tomorrow),
        },
        intervals: {
          today: Array.isArray(queueSchedule.today) ? queueSchedule.today : [],
          tomorrow: Array.isArray(queueSchedule.tomorrow) ? queueSchedule.tomorrow : [],
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      console.error('Failed to fetch schedule from Kolybude API:', msg);
      res.status(502).json({
        error: 'upstream_error',
        message: 'Не удалось получить актуальный график от сервера данных. Повторите попытку позже.',
      });
    }
  });

  app.get('/api/stats', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      queue: TARGET_QUEUE,
      days: statsHistory,
    });
  });

  const getKyivMinutes = () => {
    const parts = KYIV_TIME_FMT.formatToParts(new Date());
    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;
    const h = Number(map.hour === '24' ? '0' : map.hour);
    const m = Number(map.minute);
    return {
      minutesOfDay: h * 60 + m,
      hhmm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    };
  };

  app.get('/api/widget-data', async (req: Request, res: Response) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    const creds = getCredentials();

    if (!creds) {
      res.status(503).json({
        queue: TARGET_QUEUE,
        statusText: 'API не настроен',
        statusColor: 'Warning',
        countdownTitle: 'Статус',
        targetTimeLabel: 'Добавьте ключи API',
        currentWindow: '—',
        nextEventTitle: 'Очередь',
        nextEventWindow: TARGET_QUEUE,
        availabilityPercent: '—',
        outagesSummary: 'Нет данных',
        todayDate: '',
        updatedAt: getKyivMinutes().hhmm,
      });
      return;
    }

    try {
      const payload = await fetchVinnytsiaSchedule(force);
      const queueSchedule = payload.schedules?.[TARGET_QUEUE] ?? { today: [], tomorrow: [] };
      const todayList = Array.isArray(queueSchedule.today) ? queueSchedule.today : [];
      const tomorrowList = Array.isArray(queueSchedule.tomorrow) ? queueSchedule.tomorrow : [];
      const { minutesOfDay, hhmm } = getKyivMinutes();

      let activeOutage: [string, string] | null = null;
      let prevEnd = '00:00';
      let nextTodayOutage: [string, string] | null = null;
      let outageMinutes = 0;

      for (const item of todayList) {
        const s = parseTimeMinutes(item[0]);
        const e = parseTimeMinutes(item[1]);
        outageMinutes += Math.max(0, e - s);
        if (minutesOfDay >= s && minutesOfDay < e) {
          activeOutage = item;
        } else if (e <= minutesOfDay) {
          prevEnd = item[1];
        } else if (s > minutesOfDay && !nextTodayOutage) {
          nextTodayOutage = item;
        }
      }

      const isPowerOn = !activeOutage;
      const availabilityPercent = `${Math.round(((1440 - outageMinutes) / 1440) * 100)}%`;

      let currentWindow = `${prevEnd} – 24:00`;
      let targetTimeLabel = 'Без отключений';
      let nextEventTitle = 'Следующее отключение';
      let nextEventWindow = payload.published?.tomorrow ? 'Не запланировано' : 'Сегодня больше нет';

      if (activeOutage) {
        currentWindow = `${activeOutage[0]} – ${activeOutage[1]}`;
        targetTimeLabel = `в ${activeOutage[1]}`;
        nextEventTitle = 'Включение';
        nextEventWindow = `в ${activeOutage[1]}`;
      } else if (nextTodayOutage) {
        currentWindow = `${prevEnd} – ${nextTodayOutage[0]}`;
        targetTimeLabel = `в ${nextTodayOutage[0]}`;
        nextEventWindow = `${nextTodayOutage[0]} – ${nextTodayOutage[1]}`;
      } else if (tomorrowList.length > 0) {
        const firstTom = tomorrowList[0];
        targetTimeLabel = `завтра в ${firstTom[0]}`;
        nextEventWindow = `Завтра ${firstTom[0]} – ${firstTom[1]}`;
      }

      const outagesSummary =
        todayList.length > 0
          ? todayList.map(([s, e]) => `${s} – ${e}`).join(', ')
          : 'Без отключений';

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        queue: TARGET_QUEUE,
        todayDate: payload.todayDate || '',
        statusText: isPowerOn ? 'Есть электроэнергия' : 'Без электроэнергии',
        statusColor: isPowerOn ? 'Good' : 'Attention',
        countdownTitle: isPowerOn ? 'Отключение' : 'Включение',
        targetTimeLabel,
        currentWindow,
        nextEventTitle,
        nextEventWindow,
        availabilityPercent,
        outagesSummary,
        updatedAt: hhmm,
      });
    } catch {
      res.status(502).json({
        queue: TARGET_QUEUE,
        statusText: 'Ошибка обновления',
        statusColor: 'Warning',
        countdownTitle: 'Статус',
        targetTimeLabel: 'Повторите позже',
        currentWindow: '—',
        nextEventTitle: 'Очередь',
        nextEventWindow: TARGET_QUEUE,
        availabilityPercent: '—',
        outagesSummary: 'Нет соединения',
        todayDate: '',
        updatedAt: getKyivMinutes().hhmm,
      });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'not_found',
      message: 'Маршрут API не найден.',
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: !hmrDisabled,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const noCacheFiles = new Set([
      '/index.html',
      '/sw.js',
      '/registerSW.js',
      '/manifest.webmanifest',
    ]);
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const rel = '/' + path.relative(distPath, filePath).replace(/\\/g, '/');
          if (noCacheFiles.has(rel)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (rel.startsWith('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (rel.endsWith('.png') || rel.endsWith('.json')) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Venergo server listening on http://0.0.0.0:${PORT}`);
    if (getCredentials()) {
      void fetchVinnytsiaSchedule(false).catch(() => {});
      setInterval(() => {
        if (getCredentials()) {
          void fetchVinnytsiaSchedule(true).catch(() => {});
        }
      }, 30 * 60 * 1000);
    }
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
