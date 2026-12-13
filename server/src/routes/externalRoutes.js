import { Router } from 'express';

const router = Router();

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const WEATHER_BASE = 'https://api.openweathermap.org/data/2.5';
const AGMARKNET_ORIGIN = 'https://api.agmarknet.gov.in';
const NEWS_RSS_ORIGIN = 'https://news.google.com/rss/search';
const DDG_ORIGIN = 'https://api.duckduckgo.com';

const RETIRED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
]);

const TEXT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

const TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.1-flash-tts-preview',
];

const cache = new Map();
function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}
function setCache(key, value, ttlMs = 300_000) {
  if (cache.size > 200) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

router.post('/ai/generate', async (req, res) => {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server.' });
  }
  const configured = (process.env.GEMINI_MODEL || '').trim();
  const candidates = [...new Set([configured, ...TEXT_MODELS].filter(Boolean))].filter(
    (m) => !RETIRED_MODELS.has(m)
  );

  let lastStatus = 502;
  let lastError = 'Gemini request failed';

  for (const model of candidates) {
    try {
      const upstream = await fetch(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req.body || {}),
        }
      );

      if (!upstream.ok) {
        const errJson = await upstream.json().catch(() => ({}));
        lastStatus = upstream.status;
        lastError = errJson?.error?.message || `HTTP ${upstream.status}`;
        if ([404, 429, 503].includes(upstream.status)) continue;
        return res.status(upstream.status).json({ error: lastError });
      }

      const data = await upstream.json();
      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();
      if (!text) continue;
      return res.json({ text, model });
    } catch (err) {
      lastError = err.message;
    }
  }

  return res.status(lastStatus).json({ error: lastError });
});

router.post('/ai/tts', async (req, res) => {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server.' });
  }

  const { text, voiceName = 'Kore' } = req.body || {};
  if (!text?.trim()) {
    return res.status(400).json({ error: 'Text is required for TTS.' });
  }

  const body = {
    contents: [{ role: 'user', parts: [{ text: text.trim() }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  };

  let lastError = 'TTS unavailable';
  for (const model of TTS_MODELS) {
    try {
      const upstream = await fetch(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      if (!upstream.ok) {
        const errJson = await upstream.json().catch(() => ({}));
        lastError = errJson?.error?.message || `HTTP ${upstream.status}`;
        continue;
      }
      const data = await upstream.json();
      const audioPart = data?.candidates?.[0]?.content?.parts?.find(
        (p) => p?.inlineData?.data
      );
      if (!audioPart?.inlineData?.data) continue;
      return res.json({
        data: audioPart.inlineData.data,
        mimeType: audioPart.inlineData.mimeType || 'audio/wav',
        model,
      });
    } catch (err) {
      lastError = err.message;
    }
  }

  return res.status(502).json({ error: lastError });
});

router.get('/weather', async (req, res) => {
  const key = (process.env.WEATHER_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'WEATHER_API_KEY not configured on server.' });
  }

  const { q, lat, lon, mode = 'current' } = req.query || {};
  const qs = lat && lon
    ? `lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
    : `q=${encodeURIComponent(q || 'Pune')}`;
  const cacheKey = `weather:${mode}:${qs}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json(cached);

  try {
    const endpoint = mode === 'forecast' ? 'forecast' : 'weather';
    const upstream = await fetch(
      `${WEATHER_BASE}/${endpoint}?${qs}&appid=${encodeURIComponent(key)}&units=metric`
    );
    const data = await upstream.json();
    if (!upstream.ok) {
      return res.status(upstream.status).json(data);
    }
    setCache(cacheKey, data, 300_000);
    return res.json(data);
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Weather API unreachable.' });
  }
});

router.all('/external/agmarknet/*', async (req, res) => {
  try {
    const subpath = req.params[0] || '';
    const queryIdx = req.originalUrl.indexOf('?');
    const querySuffix = queryIdx !== -1 ? req.originalUrl.slice(queryIdx) : '';
    const targetUrl = `${AGMARKNET_ORIGIN}/${subpath}${querySuffix}`;

    const isFilters = req.method === 'GET' && subpath.includes('filters');
    if (isFilters) {
      const cached = getCache(`agm:${targetUrl}`);
      if (cached) return res.json(cached);
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: {
        Origin: 'https://www.agmarknet.gov.in',
        Referer: 'https://www.agmarknet.gov.in/',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json',
        ...(req.method !== 'GET' ? { 'Content-Type': 'application/json' } : {}),
      },
      body: req.method === 'GET' ? undefined : JSON.stringify(req.body || {}),
    });

    const json = await upstream.json().catch(() => null);
    if (isFilters && upstream.ok && json) {
      setCache(`agm:${targetUrl}`, json, 600_000);
    }
    return res.status(upstream.status).json(json || {});
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Agmarknet proxy failed.' });
  }
});

router.get('/external/news', async (req, res) => {
  try {
    const queryIdx = req.originalUrl.indexOf('?');
    const querySuffix = queryIdx !== -1 ? req.originalUrl.slice(queryIdx) : '';
    const cacheKey = `news:${querySuffix}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.set('Content-Type', 'application/xml');
      return res.send(cached);
    }

    const upstream = await fetch(`${NEWS_RSS_ORIGIN}${querySuffix}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    const text = await upstream.text();
    if (upstream.ok) setCache(cacheKey, text, 300_000);
    res.set('Content-Type', 'application/xml');
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({ error: err.message || 'News RSS proxy failed.' });
  }
});

router.get('/external/ddg', async (req, res) => {
  try {
    const queryIdx = req.originalUrl.indexOf('?');
    const querySuffix = queryIdx !== -1 ? req.originalUrl.slice(queryIdx) : '';
    const upstream = await fetch(`${DDG_ORIGIN}/${querySuffix}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    const json = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(json);
  } catch (err) {
    return res.status(502).json({ error: err.message || 'DDG proxy failed.' });
  }
});

export default router;
