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

let tokenCache: TokenCache | null = null;
let scheduleCache: ScheduleCache | null = null;
const SCHEDULE_CACHE_TTL_MS = 60_000;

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
    cachedAtMs: now,
  };
  return data;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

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
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Venergo server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
