import enLocale from '../locales/en/translation.json';
import hiLocale from '../locales/hi/translation.json';
import mrLocale from '../locales/mr/translation.json';

const CACHE_STORAGE_KEY = 'agriconnect_dyn_i18n_cache_v2';
const LEGACY_CACHE_KEYS = ['agriconnect_dyn_i18n_cache_v1'];
const TRANSLATE_ENDPOINT = import.meta.env.VITE_TRANSLATE_API_URL || '';
const BATCH_DELIM = '\n|||\n';

const memoryCache = loadCache();
seedCacheFromCoreLocales();
const inFlightRequests = new Map();

const PROTECTED_BRAND_KEYS = [
  'en:hi:AgriConnect',
  'en:mr:AgriConnect',
  'en:hi:AgriConnect Portal',
  'en:mr:AgriConnect Portal',
];

function loadCache() {
  try {
    LEGACY_CACHE_KEYS.forEach((oldKey) => localStorage.removeItem(oldKey));
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    PROTECTED_BRAND_KEYS.forEach((k) => {
      delete parsed[k];
    });
    return parsed;
  } catch {
    return {};
  }
}

function seedCacheFromCoreLocales() {
  const pairs = [
    ['hi', hiLocale],
    ['mr', mrLocale],
  ];
  pairs.forEach(([lang, dict]) => {
    Object.keys(enLocale).forEach((key) => {
      const enVal = enLocale[key]?.trim();
      const targetVal = dict[key]?.trim();
      if (enVal && targetVal && isValidTranslation(targetVal, lang)) {
        const cacheKey = `en:${lang}:${enVal}`;
        if (!memoryCache[cacheKey]) {
          memoryCache[cacheKey] = targetVal;
        }
      }
    });
  });
}

function persistCache() {
  try {
    const keys = Object.keys(memoryCache);
    if (keys.length > 2000) {
      keys.slice(0, keys.length - 1600).forEach((k) => {
        delete memoryCache[k];
      });
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(memoryCache));
  } catch {
    // Ignore storage quota limits.
  }
}

export function isTranslatableText(text) {
  if (!text) return false;
  const trimmed = text.trim();
  if (trimmed.length < 2 || trimmed.length > 450) return false;
  if (!/[A-Za-z]|\p{Script=Devanagari}/u.test(trimmed)) return false;
  if (/^(https?:\/\/|mailto:|#|ORD-|TRK)/i.test(trimmed)) return false;
  if (/^AgriConnect(\s+Portal)?$/i.test(trimmed)) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return false;
  return true;
}

export function getCachedTranslation(text, targetLang, sourceLang = 'en') {
  const trimmed = (text || '').trim();
  if (!trimmed || targetLang === sourceLang) return null;
  const cached = memoryCache[`${sourceLang}:${targetLang}:${trimmed}`];
  return isValidTranslation(cached, targetLang) ? cached : null;
}

function isValidTranslation(translated, targetLang) {
  if (!translated || !translated.trim()) return false;
  const clean = translated.trim();
  if (/^(NAME OF TRANSLATORS|MYMEMORY WARNING|PLEASE SELECT|QUERY LENGTH LIMIT)/i.test(clean)) {
    return false;
  }
  if ((targetLang === 'hi' || targetLang === 'mr') && !/\p{Script=Devanagari}/u.test(clean)) {
    return false;
  }
  return true;
}

async function fetchFromCustomEndpoint(text, targetLang, sourceLang) {
  const res = await fetch(TRANSLATE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      q: text,
      source: sourceLang,
      target: targetLang,
      format: 'text',
    }),
  });
  if (!res.ok) throw new Error(`Translation endpoint failed (${res.status})`);
  const data = await res.json();
  const translated = data?.translatedText || data?.data?.translatedText;
  if (!isValidTranslation(translated, targetLang)) {
    throw new Error('Invalid translation response');
  }
  return translated.trim();
}

async function fetchFromGoogleGtx(text, targetLang, sourceLang) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
    sourceLang
  )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Translate service error (${res.status})`);
  const data = await res.json();
  const segments = Array.isArray(data?.[0]) ? data[0] : [];
  const combined = segments.map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('');
  return combined.trim();
}

async function fetchFromMyMemory(text, targetLang, sourceLang) {
  const pair = `${sourceLang}|${targetLang}`;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    text
  )}&langpair=${encodeURIComponent(pair)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MyMemory service error (${res.status})`);
  const data = await res.json();
  if (data?.responseStatus === 429) {
    throw new Error('Translation quota limit reached');
  }

  const primary = data?.responseData?.translatedText;
  if (isValidTranslation(primary, targetLang)) {
    return primary.trim();
  }

  const fallbackMatch = (data?.matches || []).find((m) =>
    isValidTranslation(m?.translation, targetLang)
  );
  if (fallbackMatch) {
    return fallbackMatch.translation.trim();
  }

  throw new Error('No valid translation available');
}

async function fetchDynamicTranslation(text, targetLang, sourceLang = 'en') {
  if (TRANSLATE_ENDPOINT) {
    try {
      return await fetchFromCustomEndpoint(text, targetLang, sourceLang);
    } catch {
      // Fall back to public translation endpoints.
    }
  }

  try {
    const out = await fetchFromGoogleGtx(text, targetLang, sourceLang);
    if (isValidTranslation(out, targetLang)) return out;
    throw new Error('Invalid gtx output');
  } catch {
    return await fetchFromMyMemory(text, targetLang, sourceLang);
  }
}

export async function translateText(text, targetLang, sourceLang = 'en') {
  const trimmed = (text || '').trim();
  if (!isTranslatableText(trimmed) || targetLang === sourceLang) {
    return text;
  }

  const cacheKey = `${sourceLang}:${targetLang}:${trimmed}`;
  if (memoryCache[cacheKey]) {
    return memoryCache[cacheKey];
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const requestPromise = fetchDynamicTranslation(trimmed, targetLang, sourceLang)
    .then((translated) => {
      if (isValidTranslation(translated, targetLang)) {
        memoryCache[cacheKey] = translated.trim();
        persistCache();
        return translated.trim();
      }
      return text;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

function buildCharLimitedChunks(items, maxChars = 1100, maxItems = 25) {
  const chunks = [];
  let current = [];
  let len = 0;

  items.forEach((item) => {
    const clean = item.replace(/\|\|\|/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const addedLen = encodeURIComponent(clean).length + 12;
    if (current.length > 0 && (len + addedLen > maxChars || current.length >= maxItems)) {
      chunks.push(current);
      current = [];
      len = 0;
    }
    current.push({ orig: item, clean });
    len += addedLen;
  });

  if (current.length > 0) chunks.push(current);
  return chunks;
}

async function translateGoogleBatchChunk(chunk, targetLang, sourceLang) {
  if (TRANSLATE_ENDPOINT) {
    throw new Error('Use custom endpoint per item');
  }
  const joined = chunk.map((c) => c.clean).join(BATCH_DELIM);
  const combined = await fetchFromGoogleGtx(joined, targetLang, sourceLang);
  const parts = combined.split('|||').map((p) => p.trim());
  if (parts.length !== chunk.length) {
    throw new Error('Batch delimiter mismatch');
  }

  const out = {};
  chunk.forEach((item, idx) => {
    const translated = parts[idx];
    if (isValidTranslation(translated, targetLang)) {
      memoryCache[`${sourceLang}:${targetLang}:${item.orig}`] = translated;
      out[item.orig] = translated;
    }
  });
  return out;
}

export async function translateBatch(texts, targetLang, sourceLang = 'en') {
  const unique = [
    ...new Set(
      texts
        .map((t) => (t || '').trim())
        .filter((t) => isTranslatableText(t))
    ),
  ];

  const results = {};
  const missing = [];

  unique.forEach((item) => {
    const cached = getCachedTranslation(item, targetLang, sourceLang);
    if (cached) {
      results[item] = cached;
    } else {
      missing.push(item);
    }
  });

  if (missing.length === 0) {
    return { results, failedCount: 0 };
  }

  let failedCount = 0;
  const chunks = buildCharLimitedChunks(missing);

  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const batchOut = await translateGoogleBatchChunk(chunk, targetLang, sourceLang);
        Object.assign(results, batchOut);
        const unresolved = chunk.filter((c) => !batchOut[c.orig]);
        if (unresolved.length === 0) return;

        const settled = await Promise.allSettled(
          unresolved.map((c) => translateText(c.orig, targetLang, sourceLang))
        );
        settled.forEach((outcome, idx) => {
          const orig = unresolved[idx].orig;
          if (outcome.status === 'fulfilled' && isValidTranslation(outcome.value, targetLang)) {
            results[orig] = outcome.value;
          } else {
            failedCount += 1;
          }
        });
      } catch {
        const settled = await Promise.allSettled(
          chunk.map((c) => translateText(c.orig, targetLang, sourceLang))
        );
        settled.forEach((outcome, idx) => {
          const orig = chunk[idx].orig;
          if (outcome.status === 'fulfilled' && isValidTranslation(outcome.value, targetLang)) {
            results[orig] = outcome.value;
          } else {
            failedCount += 1;
          }
        });
      }
    })
  );

  persistCache();
  return { results, failedCount };
}
