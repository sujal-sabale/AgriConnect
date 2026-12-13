import { isBackendConfigured } from './apiClient';
import { weatherService } from './index';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const NEWS_URL_BASE = isBackendConfigured
  ? `${API_BASE}/api/external/news`
  : '/news-rss/rss/search';
const DDG_URL_BASE = isBackendConfigured
  ? `${API_BASE}/api/external/ddg`
  : '/ddg-api/';
const AGMARKNET_V1_BASE = isBackendConfigured
  ? `${API_BASE}/api/external/agmarknet/v1`
  : '/agmarknet-api/v1';

function withTimeout(promise, ms = 1800) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Search timeout')), ms)
    ),
  ]);
}

function stripHtmlTags(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchGoogleNewsSnippets(query) {
  const url = `${NEWS_URL_BASE}?q=${encodeURIComponent(
    `${query} India agriculture`
  )}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const xmlText = await res.text();
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  return Array.from(doc.querySelectorAll('item'))
    .slice(0, 4)
    .map((item) => {
      const rawTitle = item.querySelector('title')?.textContent?.trim() || '';
      const link = item.querySelector('link')?.textContent?.trim() || '';
      const pubDate = item.querySelector('pubDate')?.textContent?.trim() || '';
      const source = item.querySelector('source')?.textContent?.trim() || 'News';
      return {
        title: rawTitle.replace(/\s+-\s+[^-]+$/, '').trim(),
        snippet: pubDate ? `${source} (${pubDate.slice(0, 16)})` : source,
        url: link,
        label: source,
      };
    })
    .filter((item) => item.title && item.url);
}

async function fetchDuckDuckGoSummary(query) {
  const url = `${DDG_URL_BASE}?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const results = [];
  if (data?.AbstractText) {
    results.push({
      title: data.Heading || query,
      snippet: data.AbstractText,
      url: data.AbstractURL || 'https://duckduckgo.com',
      label: data.AbstractSource || 'DuckDuckGo',
    });
  }
  const related = Array.isArray(data?.RelatedTopics) ? data.RelatedTopics : [];
  for (const topic of related.slice(0, 2)) {
    if (topic?.Text && topic?.FirstURL) {
      results.push({
        title: topic.Text.split(' - ')[0].slice(0, 80),
        snippet: topic.Text,
        url: topic.FirstURL,
        label: 'Web Reference',
      });
    }
  }
  return results;
}

async function fetchWikipediaSnippets(query) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srprop=snippet&srlimit=2&format=json&origin=*`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const items = data?.query?.search || [];
  return items.map((item) => ({
    title: item.title,
    snippet: stripHtmlTags(item.snippet),
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
      String(item.title || '').replace(/\s+/g, '_')
    )}`,
    label: 'Wikipedia',
  }));
}

async function fetchQuickMandiContext(question) {
  if (
    !/price|mandi|rate|msp|market|bhav|quintal|wheat|onion|tomato|rice|paddy|cotton|soybean|sugarcane|bajra|jowar|gram|भाव|दर|मंडी|बाजार|किंमत/i.test(
      question
    )
  ) {
    return null;
  }

  for (let offset = 0; offset <= 2; offset += 1) {
    const dt = new Date();
    dt.setDate(dt.getDate() - offset);
    const ymd = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(dt.getDate()).padStart(2, '0')}`;
    const res = await fetch(
      `${AGMARKNET_V1_BASE}/dashboard-default-data/?dashboard=cumm_data_sp&date=${ymd}`
    );
    if (!res.ok) continue;
    const json = await res.json().catch(() => null);
    const recs = json?.data?.records || [];
    if (recs.length > 0) {
      const qLower = question.toLowerCase();
      const matched = recs.filter((r) =>
        qLower.includes(String(r.cmdt_name || '').toLowerCase())
      );
      const chosen = (matched.length > 0 ? matched : recs).slice(0, 8);
      const lines = chosen.map(
        (r) =>
          `${r.cmdt_name}: ₹${Math.round(Number(r.as_on || 0))}/qtl (${r.reported_date}${
            r.msp_price ? `, MSP ₹${Math.round(Number(r.msp_price))}` : ''
          })`
      );
      return {
        text: `Live Agmarknet Rates: ${lines.join(' | ')}`,
        source: {
          title: 'Agmarknet Official Live Rates',
          url: 'https://www.agmarknet.gov.in/',
          label: 'Agmarknet',
        },
      };
    }
  }
  return null;
}

async function fetchQuickWeatherContext(question, location) {
  if (
    !weatherService.isAvailable ||
    !/weather|rain|forecast|temp|humidity|monsoon|wind|spray|irrigation|climate|मौसम|बारिश|पाऊस|हवामान/i.test(
      question
    )
  ) {
    return null;
  }
  const city = String(location || 'Pune').split(',')[0].trim() || 'Pune';
  const data = await weatherService.fetchCurrent({ q: city }).catch(() => null);
  if (!data?.main) return null;

  return {
    text: `Live OpenWeather for ${data.name || city}: ${Math.round(
      data.main.temp
    )}°C, ${data.main.humidity}% humidity, wind ${Math.round(
      (data.wind?.speed || 0) * 3.6
    )} km/h, condition: ${data.weather?.[0]?.description || 'clear'}.`,
    source: {
      title: `OpenWeather Live (${data.name || city})`,
      url: 'https://openweathermap.org/',
      label: 'OpenWeather',
    },
  };
}

export async function searchLiveInternetContext({ question, location }) {
  const tasks = [
    withTimeout(fetchDuckDuckGoSummary(question), 1400),
    withTimeout(fetchWikipediaSnippets(question), 1600),
    withTimeout(fetchGoogleNewsSnippets(question), 1800),
    withTimeout(fetchQuickMandiContext(question), 1800),
    withTimeout(fetchQuickWeatherContext(question, location), 1500),
  ];

  const settled = await Promise.allSettled(tasks);
  const snippets = [];
  const sources = [];
  const seenUrls = new Set();

  const addSource = (src) => {
    if (!src?.url || seenUrls.has(src.url)) return;
    seenUrls.add(src.url);
    sources.push({
      title: src.title || src.label || 'Web Source',
      url: src.url,
      label: src.label || 'Source',
    });
  };

  settled.forEach((result, idx) => {
    if (result.status !== 'fulfilled' || !result.value) return;
    if (idx <= 2 && Array.isArray(result.value)) {
      result.value.forEach((item) => {
        snippets.push(
          `[${item.label}] ${item.title}: ${item.snippet}`.slice(0, 260)
        );
        addSource(item);
      });
    } else if (idx >= 3 && result.value?.text) {
      snippets.push(result.value.text);
      addSource(result.value.source);
    }
  });

  return {
    contextSummary: snippets.slice(0, 7).join('\n'),
    sources: sources.slice(0, 5),
  };
}
