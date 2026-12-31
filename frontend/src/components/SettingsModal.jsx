import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Loader2,
  Mic,
  Play,
  Plug,
  Shield,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  checkHealth,
  fetchUsers,
  normalizeApiBaseUrl,
  updateUserRole,
} from '../services/api.js';
import {
  VOICE_LANGUAGES,
  getAvailableVoices,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../services/voice.js';

export default function SettingsModal({
  open,
  onClose,
  settings,
  onSave,
  onClearChats,
  token,
  user,
}) {
  const [tab, setTab] = useState('voice'); // 'voice' | 'backend' | 'team'
  const [draft, setDraft] = useState(settings);
  const [voices, setVoices] = useState([]);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Admin team management state
  const [team, setTeam] = useState([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const isAdmin = user?.role === 'admin';
  const speechRecAvailable = isSpeechRecognitionSupported();
  const speechSynAvailable = isSpeechSynthesisSupported();

  useEffect(() => {
    if (!open) return;
    setDraft(settings);
    setTestResult(null);
    setTab('voice');

    const loadVoices = () => setVoices(getAvailableVoices());
    loadVoices();
    if (speechSynAvailable) {
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      };
    }
    return undefined;
  }, [open, settings, speechSynAvailable]);

  useEffect(() => {
    if (!open || tab !== 'team' || !isAdmin || !token) return;
    let cancelled = false;
    setTeamLoading(true);
    setTeamError('');
    fetchUsers({ baseUrl: draft.apiBaseUrl, token })
      .then((res) => {
        if (!cancelled) setTeam(res?.users || []);
      })
      .catch((err) => {
        if (!cancelled) setTeamError(err?.message || 'Could not load users.');
      })
      .finally(() => {
        if (!cancelled) setTeamLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, isAdmin, token, draft.apiBaseUrl]);

  const updateVoice = (patch) => {
    setDraft((prev) => ({
      ...prev,
      voice: { ...prev.voice, ...patch },
    }));
  };

  const handleTestBackend = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const start = performance.now();
      const res = await checkHealth(draft.apiBaseUrl);
      const elapsed = Math.round(performance.now() - start);
      const whisperNote = res?.voice?.whisperAvailable
        ? 'Whisper STT ready.'
        : 'Whisper STT unavailable (no GROQ_API_KEY).';
      setTestResult({
        ok: true,
        message: `Connected to ${res?.service || 'Nove'} in ${elapsed} ms. ${whisperNote}`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err?.message || 'Could not reach backend.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleToggleRole = async (member) => {
    const nextRole = member.role === 'admin' ? 'member' : 'admin';
    setUpdatingId(member.id);
    setTeamError('');
    try {
      const res = await updateUserRole({
        baseUrl: draft.apiBaseUrl,
        token,
        userId: member.id,
        role: nextRole,
      });
      setTeam((prev) =>
        prev.map((u) => (u.id === member.id ? res.user : u))
      );
    } catch (err) {
      setTeamError(err?.message || 'Could not update role.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleTestVoice = () => {
    stopSpeaking();
    speakText({
      text: `Hi ${user?.name?.split(' ')[0] || 'there'}, I'm Nove, your voice AI assistant.`,
      voiceURI: draft.voice.voiceURI,
      lang: draft.voice.lang,
      rate: draft.voice.speechRate,
      pitch: draft.voice.speechPitch,
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSave({
      ...draft,
      apiBaseUrl: normalizeApiBaseUrl(draft.apiBaseUrl),
    });
    onClose();
  };

  const tabs = [
    { id: 'voice', label: 'Voice', icon: Mic },
    { id: 'backend', label: 'Backend', icon: Plug },
    ...(isAdmin ? [{ id: 'team', label: 'Team', icon: Users }] : []),
  ];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h3
                  id="settings-title"
                  className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Nove Settings
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Voice preferences, backend connection{isAdmin ? ', and team roles' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 border-b border-zinc-200 bg-stone-50/70 px-5 py-2 dark:border-zinc-800 dark:bg-zinc-950/50">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-amber-300'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSave}
              className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm"
            >
              {tab === 'voice' && (
                <>
                  {/* Auto-speak toggle */}
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-stone-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
                    <div>
                      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        Auto-speak replies
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Automatically read Nove’s responses aloud
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.voice.autoSpeak}
                      onChange={(e) => updateVoice({ autoSpeak: e.target.checked })}
                      className="h-4 w-4 accent-amber-500"
                    />
                  </label>

                  {/* Auto-listen toggle */}
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-stone-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
                    <div>
                      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        Hands-free Voice Mode loop
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Resume listening automatically after Nove finishes speaking
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.voice.autoListenInVoiceMode}
                      onChange={(e) =>
                        updateVoice({ autoListenInVoiceMode: e.target.checked })
                      }
                      className="h-4 w-4 accent-amber-500"
                    />
                  </label>

                  {/* STT Engine */}
                  <div>
                    <label
                      htmlFor="stt-engine"
                      className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Speech-to-Text Engine
                    </label>
                    <select
                      id="stt-engine"
                      value={draft.voice.sttEngine}
                      onChange={(e) => updateVoice({ sttEngine: e.target.value })}
                      className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-amber-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    >
                      <option value="browser">
                        Browser Web Speech (Instant, live transcript)
                        {!speechRecAvailable ? ' — Unavailable here' : ''}
                      </option>
                      <option value="whisper">
                        Groq Whisper via Backend (High accuracy, any browser)
                      </option>
                    </select>
                  </div>

                  {/* Language */}
                  <div>
                    <label
                      htmlFor="voice-lang"
                      className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Recognition Language
                    </label>
                    <select
                      id="voice-lang"
                      value={draft.voice.lang}
                      onChange={(e) => updateVoice({ lang: e.target.value })}
                      className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-amber-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    >
                      {VOICE_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* TTS Voice */}
                  <div>
                    <label
                      htmlFor="tts-voice"
                      className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Speaker Voice
                    </label>
                    <select
                      id="tts-voice"
                      value={draft.voice.voiceURI}
                      onChange={(e) => updateVoice({ voiceURI: e.target.value })}
                      disabled={!speechSynAvailable}
                      className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-amber-500 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    >
                      <option value="">Auto (best match for language)</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Speed slider */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        Speech Speed
                      </span>
                      <span className="font-mono text-amber-600 dark:text-amber-400">
                        {Number(draft.voice.speechRate).toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.7"
                      max="1.5"
                      step="0.05"
                      value={draft.voice.speechRate}
                      onChange={(e) =>
                        updateVoice({ speechRate: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleTestVoice}
                    disabled={!speechSynAvailable}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-amber-500/50 hover:text-zinc-900 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Preview Voice</span>
                  </button>
                </>
              )}

              {tab === 'backend' && (
                <>
                  <div>
                    <label
                      htmlFor="api-base-url"
                      className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Backend API Base URL
                    </label>
                    <input
                      id="api-base-url"
                      type="text"
                      placeholder="/api"
                      value={draft.apiBaseUrl}
                      onChange={(e) =>
                        setDraft({ ...draft, apiBaseUrl: e.target.value })
                      }
                      className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3 py-2 font-mono text-xs text-zinc-900 outline-none focus:border-amber-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Defaults to <code className="font-mono">/api</code> locally (Vite proxy to{' '}
                      <code className="font-mono">http://localhost:8000</code>). In production, set{' '}
                      <code className="font-mono">VITE_API_BASE_URL</code> to your backend URL ending in{' '}
                      <code className="font-mono">/api</code>.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleTestBackend}
                      disabled={testing}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-amber-500/50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      {testing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plug className="h-3.5 w-3.5" />
                      )}
                      <span>Check Backend Health</span>
                    </button>

                    {testResult && (
                      <div
                        className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                          testResult.ok
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'bg-red-500/10 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {testResult.ok ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{testResult.message}</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-dashed border-zinc-300 bg-stone-50/70 p-3 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-400">
                    Endpoints wired: <code className="font-mono">/api/auth/*</code>,{' '}
                    <code className="font-mono">/api/chat</code>,{' '}
                    <code className="font-mono">/api/voice/transcribe</code>, and{' '}
                    <code className="font-mono">/api/admin/users</code>.
                  </div>
                </>
              )}

              {tab === 'team' && isAdmin && (
                <div className="space-y-3">
                  {teamError && (
                    <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
                      {teamError}
                    </div>
                  )}

                  {teamLoading ? (
                    <div className="flex items-center justify-center py-6 text-xs text-zinc-500">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading studio users…
                    </div>
                  ) : team.length === 0 ? (
                    <p className="py-4 text-center text-xs text-zinc-500">
                      No users found.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {team.map((member) => (
                        <li
                          key={member.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-stone-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                                {member.name}
                              </p>
                              {member.role === 'admin' && (
                                <Shield className="h-3 w-3 text-amber-500" />
                              )}
                            </div>
                            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                              {member.email}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={updatingId === member.id}
                            onClick={() => handleToggleRole(member)}
                            className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                              member.role === 'admin'
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
                                : 'border-zinc-300 bg-white text-zinc-600 hover:border-amber-500/40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {updatingId === member.id
                              ? 'Updating…'
                              : member.role === 'admin'
                                ? 'Admin'
                                : 'Make Admin'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Footer buttons */}
              <div className="flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    onClearChats();
                    onClose();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Chats</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-400"
                  >
                    Save Settings
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
