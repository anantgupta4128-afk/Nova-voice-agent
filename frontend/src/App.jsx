import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Loader2 } from 'lucide-react';
import Header from './components/Header.jsx';
import Sidebar from './components/Sidebar.jsx';
import EmptyState from './components/EmptyState.jsx';
import MessageBubble from './components/MessageBubble.jsx';
import Composer from './components/Composer.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import VoiceModeModal from './components/VoiceModeModal.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import {
  checkHealth,
  fetchMe,
  sendChatMessage,
  transcribeAudio,
} from './services/api.js';
import { speakText, stopSpeaking } from './services/voice.js';
import {
  loadConversations,
  loadSettings,
  loadTheme,
  loadToken,
  saveConversations,
  saveSettings,
  saveTheme,
  saveToken,
} from './services/storage.js';

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function deriveTitle(text) {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > 36 ? `${clean.slice(0, 36)}…` : clean || 'New Conversation';
}

export default function App() {
  const [theme, setTheme] = useState(loadTheme);
  const [settings, setSettings] = useState(loadSettings);
  const [conversations, setConversations] = useState(loadConversations);
  const [activeId, setActiveId] = useState(() => loadConversations()[0]?.id || null);

  const [token, setToken] = useState(loadToken);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(loadToken()));
  const [backendStatus, setBackendStatus] = useState('checking'); // 'checking' | 'online' | 'offline'

  const [input, setInput] = useState('');
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState(null);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const abortRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const bottomRef = useRef(null);
  const stickToBottomRef = useRef(true);
  const voiceModeOpenRef = useRef(false);

  useEffect(() => {
    voiceModeOpenRef.current = voiceModeOpen;
  }, [voiceModeOpen]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist settings, conversations, token
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveToken(token);
  }, [token]);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // Backend health probe
  const probeBackend = useCallback(async () => {
    try {
      await checkHealth(settings.apiBaseUrl);
      setBackendStatus('online');
    } catch {
      setBackendStatus('offline');
    }
  }, [settings.apiBaseUrl]);

  useEffect(() => {
    probeBackend();
  }, [probeBackend]);

  // Verify existing auth token on startup / API base change
  useEffect(() => {
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    setAuthLoading(true);
    fetchMe({ baseUrl: settings.apiBaseUrl, token })
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          setBackendStatus('online');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setToken('');
          setUser(null);
        } else {
          setBackendStatus('offline');
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, settings.apiBaseUrl]);

  const handleSignOut = useCallback(() => {
    stopSpeaking();
    abortRef.current?.abort();
    setVoiceModeOpen(false);
    setSpeakingMessageId(null);
    setToken('');
    setUser(null);
  }, []);

  const handleAuthenticated = useCallback(({ token: nextToken, user: nextUser }) => {
    setToken(nextToken);
    setUser(nextUser);
    setBackendStatus('online');
    setAuthLoading(false);
  }, []);

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setSpeakingMessageId(null);
  }, []);

  const handleSpeakMessage = useCallback(
    (msg) => {
      if (!msg?.content) return;
      setSpeakingMessageId(msg.id);
      speakText({
        text: msg.content,
        voiceURI: settings.voice.voiceURI,
        lang: settings.voice.lang,
        rate: settings.voice.speechRate,
        pitch: settings.voice.speechPitch,
        onStart: () => setSpeakingMessageId(msg.id),
        onEnd: () => {
          setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
        },
        onError: () => {
          setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
        },
      });
    },
    [settings.voice]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages || [];

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant' && !messages[i].isError) {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom(isGenerating ? 'auto' : 'smooth');
    }
  }, [messages, isGenerating, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    stickToBottomRef.current = nearBottom;
    setShowScrollButton(!nearBottom && messages.length > 0);
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileSidebarOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => !prev);
    }
  };

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    handleStopSpeaking();
  }, [handleStopSpeaking]);

  const handleNewChat = useCallback(() => {
    handleStop();
    setActiveId(null);
    setInput('');
  }, [handleStop]);

  const handleDeleteChat = useCallback(
    (id) => {
      if (id === activeId) {
        handleStop();
        setActiveId(null);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeId, handleStop]
  );

  const handleClearChats = useCallback(() => {
    handleStop();
    setConversations([]);
    setActiveId(null);
  }, [handleStop]);

  const updateAssistantMessage = useCallback((convId, msgId, updater) => {
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== convId) return conv;
        return {
          ...conv,
          messages: conv.messages.map((m) =>
            m.id === msgId ? { ...m, ...updater(m) } : m
          ),
        };
      })
    );
  }, []);

  const handleTranscribe = useCallback(
    async ({ audioBase64, mimeType, language }) => {
      try {
        return await transcribeAudio({
          baseUrl: settings.apiBaseUrl,
          token,
          audioBase64,
          mimeType,
          language,
        });
      } catch (err) {
        if (err?.status === 401) {
          handleSignOut();
        }
        throw err;
      }
    },
    [settings.apiBaseUrl, token, handleSignOut]
  );

  const runAssistantTurn = useCallback(
    async ({ convId, prompt, history, viaVoice = false }) => {
      const assistantMsgId = createId();
      const placeholder = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        steps: [],
        sources: [],
        statusLabel: 'Thinking…',
        createdAt: new Date().toISOString(),
        isError: false,
      };

      handleStopSpeaking();

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: new Date().toISOString(),
                messages: [...c.messages, placeholder],
              }
            : c
        )
      );

      const controller = new AbortController();
      abortRef.current = controller;
      setIsGenerating(true);
      setStreamingMessageId(assistantMsgId);
      stickToBottomRef.current = true;

      try {
        const result = await sendChatMessage({
          baseUrl: settings.apiBaseUrl,
          token,
          message: prompt,
          history,
          signal: controller.signal,
        });

        setBackendStatus('online');

        updateAssistantMessage(convId, assistantMsgId, () => ({
          content: result.content,
          steps: result.steps || [],
          sources: result.sources || [],
          statusLabel: '',
          isError: false,
        }));

        const shouldSpeak =
          (settings.voice.autoSpeak || viaVoice || voiceModeOpenRef.current) &&
          result.content;

        if (shouldSpeak) {
          handleSpeakMessage({ id: assistantMsgId, content: result.content });
        }
      } catch (err) {
        if (err?.status === 401) {
          handleSignOut();
          return;
        }
        if (err?.name === 'AbortError') {
          updateAssistantMessage(convId, assistantMsgId, (curr) => ({
            content: curr.content || '*Generation stopped.*',
            statusLabel: '',
          }));
        } else {
          if (!err?.status) setBackendStatus('offline');
          updateAssistantMessage(convId, assistantMsgId, () => ({
            content: err?.message || 'Unable to connect to the Nove backend.',
            isError: true,
            statusLabel: '',
          }));
        }
      } finally {
        setIsGenerating(false);
        setStreamingMessageId(null);
        abortRef.current = null;
      }
    },
    [
      settings.apiBaseUrl,
      settings.voice.autoSpeak,
      token,
      handleStopSpeaking,
      handleSpeakMessage,
      handleSignOut,
      updateAssistantMessage,
    ]
  );

  const handleSend = useCallback(
    async (promptOverride, { viaVoice = false } = {}) => {
      const text = (promptOverride ?? input).trim();
      if (!text || isGenerating) return;

      if (promptOverride === undefined) setInput('');

      const userMsg = {
        id: createId(),
        role: 'user',
        content: text,
        viaVoice,
        createdAt: new Date().toISOString(),
      };

      let targetConvId = activeId;
      let priorHistory = [];

      if (!targetConvId || !conversations.some((c) => c.id === targetConvId)) {
        targetConvId = createId();
        const newConv = {
          id: targetConvId,
          title: deriveTitle(text),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [userMsg],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveId(targetConvId);
      } else {
        const existing = conversations.find((c) => c.id === targetConvId);
        priorHistory = existing?.messages || [];
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: [...c.messages, userMsg],
                }
              : c
          )
        );
      }

      await runAssistantTurn({
        convId: targetConvId,
        prompt: text,
        history: priorHistory,
        viaVoice,
      });
    },
    [activeId, conversations, input, isGenerating, runAssistantTurn]
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isGenerating) return;
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;

    const lastUserMsg = msgs[lastUserIdx];
    const trimmed = msgs.slice(0, lastUserIdx + 1);
    const historyBefore = msgs.slice(0, lastUserIdx);

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id ? { ...c, messages: trimmed } : c
      )
    );

    await runAssistantTurn({
      convId: activeConversation.id,
      prompt: lastUserMsg.content,
      history: historyBefore,
      viaVoice: Boolean(lastUserMsg.viaVoice),
    });
  }, [activeConversation, isGenerating, runAssistantTurn]);

  if (authLoading) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-stone-50 text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-500" />
        <span className="text-sm">Connecting to Nove…</span>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <AuthScreen
        baseUrl={settings.apiBaseUrl}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        backendStatus={backendStatus}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-stone-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        conversations={conversations}
        activeId={activeId}
        onSelect={(id) => {
          handleStop();
          setActiveId(id);
        }}
        onNewChat={handleNewChat}
        onDelete={handleDeleteChat}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignOut={handleSignOut}
        user={user}
      />

      <main className="chai-glow relative flex min-w-0 flex-1 flex-col">
        <Header
          title={activeConversation?.title}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleSidebar={handleToggleSidebar}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenVoiceMode={() => setVoiceModeOpen(true)}
          autoSpeak={settings.voice.autoSpeak}
          onToggleAutoSpeak={() =>
            setSettings((prev) => ({
              ...prev,
              voice: { ...prev.voice, autoSpeak: !prev.voice.autoSpeak },
            }))
          }
          backendStatus={backendStatus}
        />

        {/* Messages viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="custom-scrollbar relative flex-1 overflow-y-auto"
        >
          {messages.length === 0 ? (
            <EmptyState
              user={user}
              onSelectPrompt={(prompt) => handleSend(prompt)}
              onOpenVoiceMode={() => setVoiceModeOpen(true)}
            />
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-3 py-6 sm:px-6">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isLastAssistant={msg.id === lastAssistantMessage?.id}
                  isStreaming={isGenerating && msg.id === streamingMessageId}
                  isSpeakingThis={speakingMessageId === msg.id}
                  onSpeak={handleSpeakMessage}
                  onStopSpeaking={handleStopSpeaking}
                  onRegenerate={handleRegenerate}
                />
              ))}
              <div ref={bottomRef} className="h-2" />
            </div>
          )}
        </div>

        {/* Floating scroll-to-bottom button */}
        <AnimatePresence>
          {showScrollButton && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              onClick={() => {
                stickToBottomRef.current = true;
                scrollToBottom('smooth');
              }}
              aria-label="Scroll to bottom"
              className="absolute right-6 bottom-28 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 shadow-lg transition hover:border-amber-500/40 hover:text-amber-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-amber-400"
            >
              <ArrowDown className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>

        <Composer
          value={input}
          onChange={setInput}
          onSend={() => handleSend()}
          onStop={handleStop}
          onOpenVoiceMode={() => setVoiceModeOpen(true)}
          onTranscribe={handleTranscribe}
          voiceSettings={settings.voice}
          isGenerating={isGenerating}
          backendStatus={backendStatus}
        />
      </main>

      <VoiceModeModal
        open={voiceModeOpen}
        onClose={() => setVoiceModeOpen(false)}
        voiceSettings={settings.voice}
        onUpdateVoiceSettings={(nextVoice) =>
          setSettings((prev) => ({ ...prev, voice: nextVoice }))
        }
        onVoiceTurn={(spokenText) => handleSend(spokenText, { viaVoice: true })}
        onTranscribe={handleTranscribe}
        isSpeaking={Boolean(speakingMessageId)}
        isThinking={isGenerating}
        onStopSpeaking={handleStopSpeaking}
        lastAssistantReply={lastAssistantMessage?.content || ''}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={setSettings}
        onClearChats={handleClearChats}
        token={token}
        user={user}
      />
    </div>
  );
}
