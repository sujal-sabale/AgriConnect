import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Mic,
  Plus,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { AI_SUGGESTED_QUESTIONS } from '../../data/agriToolsData';
import {
  askGeminiAssistant,
  splitSpeechChunks,
  synthesizeGeminiSpeech,
} from '../../services/geminiService';
import { searchLiveInternetContext } from '../../services/liveSearchService';

const SUPPORTED_ASSISTANT_LANGS = ['en', 'hi', 'mr'];

const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English', speechLocale: 'en-IN' },
  { code: 'hi', label: 'हिंदी (Hindi)', speechLocale: 'hi-IN' },
  { code: 'mr', label: 'मराठी (Marathi)', speechLocale: 'mr-IN' },
];

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Warm & Friendly (Female)' },
  { id: 'Puck', label: 'Friendly & Clear (Male)' },
  { id: 'Aoede', label: 'Calm & Gentle (Female)' },
  { id: 'Charon', label: 'Deep & Steady (Male)' },
];

const WELCOME_MSG =
  'Namaste! Welcome to AgriConnect Krishi Mitra. Ask any farming question by typing or voice in English, Hindi, or Marathi — get clear, practical answers on crops, pests, soil, weather, mandi prices, and schemes in a warm human voice.';

function getAiChatsStorageKey(userId) {
  return userId ? `agriconnect_ai_chats_v2_${userId}` : 'agriconnect_ai_chats_v2_guest';
}

function resolveAssistantLang(lang) {
  return SUPPORTED_ASSISTANT_LANGS.includes(lang) ? lang : 'en';
}

function pickIndianBrowserVoice(voices, locale) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const lowerLocale = locale.toLowerCase();
  const baseLang = lowerLocale.split('-')[0];
  return (
    voices.find((v) => v.lang?.toLowerCase() === lowerLocale) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(`${baseLang}-`)) ||
    (baseLang === 'mr'
      ? voices.find((v) => v.lang?.toLowerCase() === 'hi-in') ||
        voices.find((v) => v.lang?.toLowerCase().startsWith('hi'))
      : null) ||
    voices.find((v) => v.lang?.toLowerCase() === 'en-in') ||
    null
  );
}

function createDefaultConversations() {
  return [
    {
      id: 'chat-1',
      title: 'General Farming Guidance',
      messages: [
        {
          id: 'm-init',
          role: 'assistant',
          text: WELCOME_MSG,
        },
      ],
    },
  ];
}

function loadLocalAiChats(userId) {
  try {
    const raw = localStorage.getItem(getAiChatsStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export default function FarmingAssistant() {
  const { currentUser, updateSessionUser } = useAuth();
  const { currentLang } = useLanguage();
  const { showToast } = useToast();

  const [assistantLang, setAssistantLang] = useState(() => resolveAssistantLang(currentLang));
  const [voiceName, setVoiceName] = useState('Kore');
  const [autoSpeak, setAutoSpeak] = useState(false);

  const [conversations, setConversations] = useState(() => {
    if (Array.isArray(currentUser?.aiChats) && currentUser.aiChats.length > 0) {
      return currentUser.aiChats;
    }
    return loadLocalAiChats(currentUser?.id) || createDefaultConversations();
  });
  const [activeChatId, setActiveChatId] = useState(
    () => conversations[0]?.id || 'chat-1'
  );
  const syncedChatsUserRef = useRef('');

  useEffect(() => {
    let active = true;
    const nextLang = resolveAssistantLang(currentLang);
    Promise.resolve().then(() => {
      if (active) setAssistantLang(nextLang);
    });
    return () => {
      active = false;
    };
  }, [currentLang]);

  const persistConversations = (nextChats) => {
    try {
      localStorage.setItem(getAiChatsStorageKey(currentUser?.id), JSON.stringify(nextChats));
    } catch {
      // Ignore storage quota issues.
    }
    if (currentUser?.id) {
      updateSessionUser({ aiChats: nextChats });
    }
  };

  useEffect(() => {
    const uid = currentUser?.id || '';
    if (!uid) return;
    if (syncedChatsUserRef.current === uid) return;

    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      syncedChatsUserRef.current = uid;
      const nextChats =
        Array.isArray(currentUser.aiChats) && currentUser.aiChats.length > 0
          ? currentUser.aiChats
          : loadLocalAiChats(uid) || createDefaultConversations();
      setConversations(nextChats);
      setActiveChatId((prev) =>
        nextChats.some((c) => c.id === prev) ? prev : nextChats[0].id
      );
    });
    return () => {
      active = false;
    };
  }, [currentUser?.id, currentUser?.aiChats]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [feedbackMap, setFeedbackMap] = useState({});
  const [listening, setListening] = useState(false);

  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [loadingAudioId, setLoadingAudioId] = useState(null);

  const messagesEndRef = useRef(null);
  const audioRef = useRef(null);
  const playbackTokenRef = useRef(0);
  const audioUrlCacheRef = useRef({});
  const inflightChunkRef = useRef({});

  const activeChat =
    conversations.find((c) => c.id === activeChatId) || conversations[0];
  const suggestions =
    AI_SUGGESTED_QUESTIONS[assistantLang] || AI_SUGGESTED_QUESTIONS.en;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages?.length, isSending]);

  const stopAudioPlayback = () => {
    playbackTokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
    setLoadingAudioId(null);
  };

  useEffect(() => {
    const cache = audioUrlCacheRef.current;
    return () => {
      playbackTokenRef.current += 1;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      Object.values(cache).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const getOrFetchChunkAudio = (chunkKey, chunkText, targetVoice) => {
    if (audioUrlCacheRef.current[chunkKey]) {
      return Promise.resolve(audioUrlCacheRef.current[chunkKey]);
    }
    if (inflightChunkRef.current[chunkKey]) {
      return inflightChunkRef.current[chunkKey];
    }

    const promise = synthesizeGeminiSpeech({
      text: chunkText,
      voiceName: targetVoice,
    })
      .then((res) => {
        audioUrlCacheRef.current[chunkKey] = res.audioUrl;
        delete inflightChunkRef.current[chunkKey];
        return res.audioUrl;
      })
      .catch((err) => {
        delete inflightChunkRef.current[chunkKey];
        throw err;
      });

    inflightChunkRef.current[chunkKey] = promise;
    return promise;
  };

  const prewarmVoice = (msgId, text, targetVoice) => {
    const chunks = splitSpeechChunks(text);
    if (chunks.length === 0) return;
    // Pre-fetch the first short sentence silently so Listen starts with near-zero wait
    const firstKey = `${msgId}:${targetVoice}:0`;
    getOrFetchChunkAudio(firstKey, chunks[0], targetVoice).catch(() => { });
  };

  const playAudioUrl = (url, token) =>
    new Promise((resolve, reject) => {
      if (playbackTokenRef.current !== token) {
        resolve(false);
        return;
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        audioRef.current = null;
        resolve(true);
      };
      audio.onerror = () => {
        audioRef.current = null;
        reject(new Error('Audio playback failed'));
      };
      audio.play().catch(reject);
    });

  const handleSpeak = async (msgId, text) => {
    if (speakingMsgId === msgId || loadingAudioId === msgId) {
      stopAudioPlayback();
      return;
    }

    stopAudioPlayback();
    const token = playbackTokenRef.current;
    const chunks = splitSpeechChunks(text);
    if (chunks.length === 0) return;

    const currentVoice = voiceName;
    // Start all chunk TTS requests in parallel so Chunk 2 finishes while Chunk 1 plays
    const chunkPromises = chunks.map((chunkText, idx) =>
      getOrFetchChunkAudio(`${msgId}:${currentVoice}:${idx}`, chunkText, currentVoice)
    );

    try {
      setLoadingAudioId(msgId);
      const firstUrl = await chunkPromises[0];
      if (playbackTokenRef.current !== token) return;

      setLoadingAudioId(null);
      setSpeakingMsgId(msgId);

      await playAudioUrl(firstUrl, token);
      for (let i = 1; i < chunkPromises.length; i += 1) {
        if (playbackTokenRef.current !== token) break;
        const nextUrl = await chunkPromises[i];
        if (playbackTokenRef.current !== token) break;
        await playAudioUrl(nextUrl, token);
      }

      if (playbackTokenRef.current === token) {
        setSpeakingMsgId(null);
      }
    } catch {
      if (playbackTokenRef.current !== token) return;
      setLoadingAudioId(null);
      if (!window.speechSynthesis) {
        setSpeakingMsgId(null);
        showToast('Could not generate voice right now.', true);
        return;
      }
      const locale =
        LANGUAGE_OPTIONS.find((l) => l.code === assistantLang)?.speechLocale || 'en-IN';
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      utterance.rate = 0.94;
      const pickedVoice = pickIndianBrowserVoice(window.speechSynthesis.getVoices(), locale);
      if (pickedVoice) {
        utterance.voice = pickedVoice;
      }
      setSpeakingMsgId(msgId);
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = () => setSpeakingMsgId(null);
      window.speechSynthesis.speak(utterance);
    }
  };

  const sendQuestion = async (questionText, { speakReply = false } = {}) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    const targetChatId = activeChat.id;
    const priorMessages = activeChat.messages;
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: trimmed };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetChatId
          ? {
            ...c,
            title: c.messages.length === 1 ? trimmed.slice(0, 34) : c.title,
            messages: [...c.messages, userMsg],
          }
          : c
      )
    );
    setInput('');
    setIsSending(true);
    setStatusNote('Fetching live internet sources...');

    try {
      const { contextSummary, sources } = await searchLiveInternetContext({
        question: trimmed,
        location: currentUser?.location || 'India',
      });

      setStatusNote('Generating verified answer...');
      const { text, model } = await askGeminiAssistant({
        history: priorMessages,
        question: trimmed,
        lang: assistantLang,
        location: currentUser?.location || 'India',
        liveContext: contextSummary,
      });

      const botMsgId = `a-${Date.now() + 1}`;
      const botMsg = {
        id: botMsgId,
        role: 'assistant',
        text,
        model,
        sources,
      };

      setConversations((prev) => {
        const next = prev.map((c) =>
          c.id === targetChatId ? { ...c, messages: [...c.messages, botMsg] } : c
        );
        persistConversations(next);
        return next;
      });

      if (autoSpeak || speakReply) {
        handleSpeak(botMsgId, text);
      } else {
        prewarmVoice(botMsgId, text, voiceName);
      }
    } catch (err) {
      const errMsg = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        text: `Unable to fetch live answer right now (${err?.message || 'network error'}). Please try again in a moment.`,
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetChatId ? { ...c, messages: [...c.messages, errMsg] } : c
        )
      );
      showToast('Assistant request failed. Please retry.', true);
    } finally {
      setStatusNote('');
      setIsSending(false);
    }
  };

  const handleNewChat = () => {
    stopAudioPlayback();
    const id = `chat-${Date.now()}`;
    setConversations((prev) => {
      const next = [
        {
          id,
          title: 'New Conversation',
          messages: [
            {
              id: `init-${Date.now()}`,
              role: 'assistant',
              text: 'Started a new Krishi Mitra consultation. Ask by voice or text in English, Hindi, or Marathi.',
            },
          ],
        },
        ...prev,
      ];
      persistConversations(next);
      return next;
    });
    setActiveChatId(id);
  };

  const handleDeleteChat = (chatId, e) => {
    e.stopPropagation();
    setConversations((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((c) => c.id !== chatId);
      if (activeChatId === chatId && next[0]) {
        setActiveChatId(next[0].id);
      }
      persistConversations(next);
      return next;
    });
  };

  const handleCopy = (id, text) => {
    navigator.clipboard?.writeText(text).catch(() => { });
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice recognition is not supported in this browser; please type your question.', true);
      return;
    }
    stopAudioPlayback();
    const recognition = new SpeechRec();
    recognition.lang =
      LANGUAGE_OPTIONS.find((l) => l.code === assistantLang)?.speechLocale || 'en-IN';
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setListening(false);
      if (transcript) {
        sendQuestion(transcript, { speakReply: true });
      }
    };
    recognition.onerror = () => {
      setListening(false);
      showToast('Could not capture voice input. Please try again.', true);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="AI Farming Assistant"
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={assistantLang}
                onChange={(e) => setAssistantLang(e.target.value)}
                aria-label="Assistant language"
                className="compact-select"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                aria-label="Human voice persona"
                className="compact-select"
                title="Human voice persona"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    Voice: {v.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`btn btn-sm ${autoSpeak ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next) stopAudioPlayback();
                }}
                title="Automatically read every reply aloud in human voice"
              >
                {autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
                {autoSpeak ? 'Auto-Voice ON' : 'Auto-Voice OFF'}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleNewChat}>
                <Plus size={14} /> New Chat
              </button>
            </div>
          }
        >
          <div className="assistant-layout">
            <aside className="assistant-history">
              <div className="dm-sidebar-title">Conversation History</div>
              {conversations.map((chat) => (
                <div
                  key={chat.id}
                  className={`dm-contact-item ${chat.id === activeChat.id ? 'active' : ''}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveChatId(chat.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      flex: 1,
                      minWidth: 0,
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <Sparkles size={15} className="text-brand" aria-hidden="true" />
                    <span className="dm-contact-preview">{chat.title}</span>
                  </button>
                  {conversations.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm"
                      onClick={(e) => handleDeleteChat(chat.id, e)}
                      aria-label={`Delete ${chat.title}`}
                      title="Delete chat"
                      style={{ padding: '4px 6px' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
            </aside>

            <div className="assistant-main">
              <div className="assistant-suggestions">
                {suggestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="hashtag-pill"
                    disabled={isSending}
                    onClick={() => sendQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="assistant-messages">
                {activeChat.messages.map((msg) => {
                  const isPlaying = speakingMsgId === msg.id;
                  const isLoadingAudio = loadingAudioId === msg.id;
                  return (
                    <div
                      key={msg.id}
                      className={`dm-bubble ${msg.role === 'user' ? 'mine' : 'theirs'}`}
                    >
                      <div className="dm-bubble-sender">
                        {msg.role === 'user'
                          ? 'You'
                          : `AgriConnect Gemini AI${msg.model ? ` (${msg.model})` : ''}`}
                      </div>
                      <div style={{ whiteSpace: 'pre-line' }}>{msg.text}</div>
                      {msg.sources?.length > 0 && (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '6px',
                            marginTop: '8px',
                            paddingTop: '8px',
                            borderTop: '1px solid var(--border-color)',
                          }}
                        >
                          <span className="post-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Globe size={12} /> Live Sources:
                          </span>
                          {msg.sources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hashtag-pill"
                              style={{ fontSize: '11px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              {src.label} <ExternalLink size={10} />
                            </a>
                          ))}
                        </div>
                      )}
                      {msg.role === 'assistant' && (
                        <div className="assistant-msg-actions">
                          <button
                            type="button"
                            onClick={() => handleSpeak(msg.id, msg.text)}
                            aria-label={isPlaying ? 'Stop voice playback' : 'Listen in human voice'}
                            title={isPlaying ? 'Stop' : 'Listen in human voice'}
                            className={isPlaying ? 'active-fb' : ''}
                          >
                            {isLoadingAudio ? (
                              <Loader2 size={13} className="spin" />
                            ) : isPlaying ? (
                              <Square size={12} />
                            ) : (
                              <Volume2 size={13} />
                            )}
                            {isLoadingAudio
                              ? 'Starting voice...'
                              : isPlaying
                                ? 'Stop'
                                : 'Listen'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            aria-label="Copy response"
                          >
                            {copiedId === msg.id ? <Check size={13} /> : <Copy size={13} />}
                            {copiedId === msg.id ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            className={feedbackMap[msg.id] === 'up' ? 'active-fb' : ''}
                            onClick={() =>
                              setFeedbackMap((prev) => ({ ...prev, [msg.id]: 'up' }))
                            }
                            aria-label="Helpful"
                          >
                            <ThumbsUp size={13} />
                          </button>
                          <button
                            type="button"
                            className={feedbackMap[msg.id] === 'down' ? 'active-fb' : ''}
                            onClick={() =>
                              setFeedbackMap((prev) => ({ ...prev, [msg.id]: 'down' }))
                            }
                            aria-label="Not helpful"
                          >
                            <ThumbsDown size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {isSending && (
                  <div className="dm-bubble theirs">
                    <div className="dm-bubble-sender">AgriConnect Gemini AI</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Loader2 size={15} className="spin" /> {statusNote || 'Preparing verified answer...'}
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                className="dm-input-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(input);
                }}
              >
                <button
                  type="button"
                  className={`btn btn-sm ${listening ? 'btn-secondary' : 'btn-outline'}`}
                  onClick={handleVoiceInput}
                  disabled={isSending}
                  aria-label="Speak your question"
                  title="Tap to speak — replies back in human voice"
                >
                  <Mic size={15} /> {listening ? 'Listening...' : 'Speak'}
                </button>
                <input
                  type="text"
                  className="comment-input"
                  placeholder="Ask in English, Hindi, or Marathi (crops, pests, soil, schemes, weather)..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isSending}
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSending}>
                  {isSending ? <Loader2 size={14} className="spin" /> : <Send size={14} />}
                  {isSending ? 'Asking...' : 'Ask'}
                </button>
              </form>
            </div>
          </div>
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
