import { apiClient, isBackendConfigured } from './apiClient';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
const CONFIGURED_MODEL = (import.meta.env.VITE_GEMINI_MODEL || 'gemini-1.5-flash').trim();

const RETIRED_V1BETA_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
]);

// Fastest verified live Flash models on v1beta first so there is zero 404 round-trip delay.
const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

const unavailableModels = new Set(RETIRED_V1BETA_MODELS);

function getModelCandidates() {
  const ordered = [CONFIGURED_MODEL, ...FALLBACK_MODELS].filter(Boolean);
  return [...new Set(ordered)].filter((m) => !unavailableModels.has(m));
}

export function isGeminiConfigured() {
  return isBackendConfigured || Boolean(GEMINI_API_KEY);
}

export function getConfiguredGeminiModel() {
  return CONFIGURED_MODEL;
}

function parseJsonBlock(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBracket = cleaned.indexOf('[');
    const firstBrace = cleaned.indexOf('{');
    const start =
      firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)
        ? firstBracket
        : firstBrace;
    if (start === -1) throw new Error('Invalid JSON response from Gemini');

    const endBracket = cleaned.lastIndexOf(']');
    const endBrace = cleaned.lastIndexOf('}');
    const end = Math.max(endBracket, endBrace);
    if (end <= start) throw new Error('Incomplete JSON response from Gemini');
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

export async function generateWithGemini({
  contents,
  systemInstruction,
  responseMimeType,
  temperature = 0.5,
}) {
  const body = {
    contents,
    generationConfig: {
      temperature,
      ...(responseMimeType ? { responseMimeType } : {}),
    },
    ...(systemInstruction
      ? {
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
        }
      : {}),
  };

  if (isBackendConfigured) {
    try {
      const res = await apiClient.post('/api/ai/generate', body);
      if (res?.data?.text) {
        return { text: res.data.text, model: res.data.model || 'gemini-server' };
      }
    } catch (err) {
      if (!GEMINI_API_KEY) {
        throw new Error(
          err?.response?.data?.error || err?.message || 'AI server proxy failed'
        );
      }
    }
  }

  if (!GEMINI_API_KEY) {
    throw new Error('Gemini backend proxy unreachable and VITE_GEMINI_API_KEY is unset');
  }

  let models = getModelCandidates();
  if (models.length === 0) {
    unavailableModels.clear();
    models = [CONFIGURED_MODEL, ...FALLBACK_MODELS].filter(Boolean);
  }

  let lastError = null;
  for (const model of models) {
    try {
      const res = await fetch(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );

      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        const msg = errPayload?.error?.message || `HTTP ${res.status}`;
        if (res.status === 404) {
          unavailableModels.add(model);
        }
        if (res.status === 404 || res.status === 429 || res.status === 503) {
          lastError = new Error(`${model}: ${msg}`);
          continue;
        }
        throw new Error(msg);
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .map((p) => p.text || '')
        .join('')
        .trim();

      if (!text) {
        lastError = new Error(`${model}: Empty response`);
        continue;
      }

      return { text, model };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Unable to reach Gemini API');
}

const LANG_LABEL = {
  en: 'simple, clear everyday Indian English',
  hi: 'simple, warm rural-farmer-friendly Hindi in Devanagari script (सरल, आत्मीय और किसान-मित्र बोली)',
  mr: 'simple, warm rural-farmer-friendly Marathi in Devanagari script (सोपी, आपुलकीची आणि शेतकरी-मित्र भाषा)',
};

export async function askGeminiAssistant({
  history = [],
  question,
  lang = 'en',
  location = 'India',
  liveContext = '',
}) {
  const safeLang = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
  const languageInstruction = `Always reply strictly in ${LANG_LABEL[safeLang]}.`;

  const today = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const systemInstruction = [
    'You are AgriConnect Krishi Mitra, a warm, respectful agricultural advisor talking directly with Indian rural farmers.',
    `Today's date: ${today}. User location: ${location || 'India'}.`,
    languageInstruction,
    'Always provide genuine, accurate, practical answers grounded in the live internet data below when available.',
    'Speak like a friendly human guide sitting beside the farmer: use short, everyday spoken sentences without heavy technical jargon, symbols, bullet clutter, or markdown formatting so it sounds completely natural when read aloud. Keep replies concise (85-135 words).',
    liveContext
      ? `\n\nLive Internet & Market Context:\n${liveContext}`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const prior = history
    .filter((m) => m.id !== 'm-init' && !String(m.id || '').startsWith('init-'))
    .slice(-8)
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    }));

  return generateWithGemini({
    contents: [...prior, { role: 'user', parts: [{ text: question }] }],
    systemInstruction,
    temperature: 0.4,
  });
}

export async function fetchGeminiGovernmentSchemes({
  query = '',
  level = 'all',
  category = 'all',
  lang = 'en',
}) {
  const languageName = LANG_LABEL[lang] || 'English';
  const systemInstruction = [
    'You provide factual summaries of active Indian Central and State Government agricultural schemes for farmers.',
    `Return text fields in ${languageName}.`,
    'Only include real, established Indian government schemes with genuine official .gov.in / .nic.in portal URLs (such as pmkisan.gov.in, pmfby.gov.in, myscheme.gov.in, pmksy.gov.in, pmkusum.mnre.gov.in, mahadbt.maharashtra.gov.in, enam.gov.in, soilhealth.dac.gov.in, agrimachinery.nic.in).',
    'Return ONLY a JSON array.',
  ].join(' ');

  const prompt = `
Find 5 real Indian government agricultural schemes matching:
- Search query: "${query || 'major active farmer welfare, insurance, irrigation, mechanization and solar schemes'}"
- Level filter: "${level}" ("Central", "State", or "all")
- Category filter: "${category}"

Each item in the JSON array MUST have:
- "id": string slug
- "name": string
- "level": "Central" or "State"
- "category": string (one of "Income Support", "Crop Insurance", "Credit & Loans", "Equipment & Irrigation", "Solar & Energy", "Market & Organic")
- "shortDesc": string
- "benefits": string
- "eligibility": string
- "documents": string[]
- "deadline": string
- "officialUrl": string (valid https://...gov.in or .nic.in URL)
`.trim();

  const { text, model } = await generateWithGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction,
    responseMimeType: 'application/json',
    temperature: 0.25,
  });

  const parsed = parseJsonBlock(text);
  const list = Array.isArray(parsed) ? parsed : parsed?.schemes || [];
  return {
    schemes: list.filter((s) => s && s.name && /^https?:\/\//i.test(s.officialUrl || '')),
    model,
  };
}

// Fastest TTS model first to minimize audio generation latency
const TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.1-flash-tts-preview',
];

function cleanTextForSpeech(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitSpeechChunks(text) {
  const clean = cleanTextForSpeech(text);
  if (!clean) return [];
  if (clean.length <= 130) return [clean];

  const sentences = clean.split(/(?<=[.!?।॥])\s+/).filter(Boolean);
  if (sentences.length <= 1) {
    const cut = clean.lastIndexOf(' ', 125);
    const splitAt = cut > 50 ? cut : 125;
    return [clean.slice(0, splitAt).trim(), clean.slice(splitAt).trim()].filter(Boolean);
  }

  let firstChunk = sentences[0];
  let idx = 1;
  while (idx < sentences.length && firstChunk.length < 75 && (firstChunk.length + sentences[idx].length) <= 145) {
    firstChunk += ` ${sentences[idx]}`;
    idx += 1;
  }

  const rest = sentences.slice(idx).join(' ').trim();
  return rest ? [firstChunk.trim(), rest] : [firstChunk.trim()];
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function wrapPcmAsWav(pcmBytes, sampleRate = 24000, channels = 1) {
  const buffer = new ArrayBuffer(44 + pcmBytes.length);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.length, true);
  new Uint8Array(buffer, 44).set(pcmBytes);
  return new Blob([buffer], { type: 'audio/wav' });
}

export async function synthesizeGeminiSpeech({ text, voiceName = 'Kore' }) {
  const spokenText = cleanTextForSpeech(text);
  if (!spokenText) {
    throw new Error('No text provided for speech synthesis');
  }

  const decodeToAudioUrl = (base64Data, rawMime) => {
    const rawBytes = base64ToUint8Array(base64Data);
    const mimeType = (rawMime || 'audio/wav').toLowerCase();
    let blob;
    if (mimeType.includes('l16') || mimeType.includes('pcm')) {
      const rateMatch = mimeType.match(/rate=(\d+)/);
      const chanMatch = mimeType.match(/channels=(\d+)/);
      const rate = rateMatch ? Number(rateMatch[1]) : 24000;
      const channels = chanMatch ? Number(chanMatch[1]) : 1;
      blob = wrapPcmAsWav(rawBytes, rate, channels);
    } else {
      blob = new Blob([rawBytes], { type: rawMime || 'audio/wav' });
    }
    return URL.createObjectURL(blob);
  };

  if (isBackendConfigured) {
    try {
      const res = await apiClient.post('/api/ai/tts', {
        text: spokenText,
        voiceName,
      });
      if (res?.data?.data) {
        return {
          audioUrl: decodeToAudioUrl(res.data.data, res.data.mimeType),
          model: res.data.model || 'gemini-tts-server',
        };
      }
    } catch (err) {
      if (!GEMINI_API_KEY) {
        throw new Error(
          err?.response?.data?.error || err?.message || 'Voice synthesis failed'
        );
      }
    }
  }

  if (!GEMINI_API_KEY) {
    throw new Error('Gemini TTS backend unreachable');
  }

  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: spokenText }],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName,
          },
        },
      },
    },
  };

  let lastError = null;
  for (const model of TTS_MODELS) {
    try {
      const res = await fetch(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );

      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        lastError = new Error(errPayload?.error?.message || `HTTP ${res.status}`);
        continue;
      }

      const data = await res.json();
      const audioPart = data?.candidates?.[0]?.content?.parts?.find(
        (p) => p?.inlineData?.data
      );
      if (!audioPart?.inlineData?.data) {
        lastError = new Error(`${model}: No audio returned`);
        continue;
      }

      return {
        audioUrl: decodeToAudioUrl(
          audioPart.inlineData.data,
          audioPart.inlineData.mimeType
        ),
        model,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Unable to synthesize speech');
}
