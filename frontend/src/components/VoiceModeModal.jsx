import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  VolumeX,
  Loader2,
  AudioLines,
  AlertCircle,
} from 'lucide-react';
import {
  VOICE_LANGUAGES,
  blobToBase64,
  formatRecognitionError,
  getSpeechRecognitionCtor,
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  pickSupportedAudioMime,
} from '../services/voice.js';

/**
 * Full-screen hands-free Voice Mode overlay.
 * Drives the loop: Listen -> Transcribe -> Think (backend /api/chat) -> Speak -> Listen again.
 */
export default function VoiceModeModal({
  open,
  onClose,
  voiceSettings,
  onUpdateVoiceSettings,
  onVoiceTurn,
  onTranscribe,
  isSpeaking,
  isThinking,
  onStopSpeaking,
  lastAssistantReply,
}) {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking' | 'error'
  const [interimText, setInterimText] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);

  const openRef = useRef(open);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);
  const rafRef = useRef(null);
  const audioCtxRef = useRef(null);
  const activeTurnRef = useRef(false);
  const prevSpeakingRef = useRef(false);
  const silenceTimerRef = useRef(null);

  const useWhisper =
    voiceSettings.sttEngine === 'whisper' || !isSpeechRecognitionSupported();

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const stopMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopMediaStream = useCallback(() => {
    stopMeter();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, [stopMeter]);

  const stopListening = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopMediaStream();
  }, [stopMediaStream]);

  const submitTranscript = useCallback(
    async (text) => {
      const clean = text.trim();
      if (!clean || activeTurnRef.current) return;

      activeTurnRef.current = true;
      setFinalTranscript(clean);
      setInterimText('');
      setErrorMsg('');
      setPhase('thinking');

      try {
        await onVoiceTurn(clean);
      } catch (err) {
        if (openRef.current) {
          setErrorMsg(err?.message || 'Nove could not reply right now.');
          setPhase('error');
        }
      } finally {
        activeTurnRef.current = false;
      }
    },
    [onVoiceTurn]
  );

  const startWhisperRecording = useCallback(async () => {
    if (!isMediaRecorderSupported()) {
      setErrorMsg('Audio recording is not supported in this browser.');
      setPhase('error');
      return;
    }

    stopListening();
    onStopSpeaking();
    setErrorMsg('');
    setInterimText('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Setup live audio level meter
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            if (!openRef.current || !mediaStreamRef.current) return;
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) sum += data[i];
            const avg = sum / data.length / 255;
            setAudioLevel(Math.min(1, avg * 2.4));
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // meter optional
      }

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const recordedBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        chunksRef.current = [];
        stopMediaStream();

        if (!openRef.current || recordedBlob.size < 400) {
          if (openRef.current) setPhase('idle');
          return;
        }

        setPhase('transcribing');
        try {
          const base64 = await blobToBase64(recordedBlob);
          const text = await onTranscribe({
            audioBase64: base64,
            mimeType: recordedBlob.type || 'audio/webm',
            language: voiceSettings.lang,
          });
          if (!openRef.current) return;
          if (!text) {
            setErrorMsg('No speech detected. Tap the orb and try again.');
            setPhase('error');
            return;
          }
          await submitTranscript(text);
        } catch (err) {
          if (openRef.current) {
            setErrorMsg(err?.message || 'Could not transcribe audio.');
            setPhase('error');
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setPhase('listening');
    } catch (err) {
      stopMediaStream();
      setErrorMsg(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow mic access in your browser.'
          : 'Could not access your microphone.'
      );
      setPhase('error');
    }
  }, [onStopSpeaking, onTranscribe, stopListening, stopMediaStream, submitTranscript, voiceSettings.lang]);

  const startBrowserListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      startWhisperRecording();
      return;
    }

    stopListening();
    onStopSpeaking();
    setErrorMsg('');
    setInterimText('');

    const recognition = new Ctor();
    recognition.lang = voiceSettings.lang || 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalBuffer = '';

    recognition.onstart = () => {
      if (openRef.current) {
        setPhase('listening');
        setAudioLevel(0.25);
      }
    };

    recognition.onresult = (event) => {
      if (!openRef.current) return;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalBuffer += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      setInterimText((finalBuffer + interim).trim());
      setAudioLevel(interim ? 0.72 : 0.4);
    };

    recognition.onerror = (event) => {
      if (!openRef.current) return;
      const msg = formatRecognitionError(event?.error);
      if (msg) {
        setErrorMsg(msg);
        setPhase('error');
      } else {
        setPhase('idle');
      }
      setAudioLevel(0);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setAudioLevel(0);
      if (!openRef.current) return;

      const spoken = finalBuffer.trim();
      if (spoken) {
        submitTranscript(spoken);
      } else {
        setPhase((prev) => (prev === 'listening' ? 'idle' : prev));
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setPhase('idle');
    }
  }, [onStopSpeaking, startWhisperRecording, stopListening, submitTranscript, voiceSettings.lang]);

  const startListening = useCallback(() => {
    if (useWhisper) {
      startWhisperRecording();
    } else {
      startBrowserListening();
    }
  }, [startBrowserListening, startWhisperRecording, useWhisper]);

  // Sync phase with speaking / thinking state from App
  useEffect(() => {
    if (!open) return;
    if (isThinking) {
      setPhase('thinking');
    } else if (isSpeaking) {
      setPhase('speaking');
    }
  }, [open, isThinking, isSpeaking]);

  // Auto-resume listening once Nove finishes speaking (hands-free loop!)
  useEffect(() => {
    const wasSpeaking = prevSpeakingRef.current;
    prevSpeakingRef.current = isSpeaking;

    if (
      open &&
      wasSpeaking &&
      !isSpeaking &&
      !isThinking &&
      voiceSettings.autoListenInVoiceMode &&
      !useWhisper
    ) {
      const timer = setTimeout(() => {
        if (openRef.current && !activeTurnRef.current) {
          startBrowserListening();
        }
      }, 350);
      return () => clearTimeout(timer);
    }

    if (open && wasSpeaking && !isSpeaking && !isThinking) {
      setPhase((prev) => (prev === 'speaking' ? 'idle' : prev));
    }
    return undefined;
  }, [open, isSpeaking, isThinking, voiceSettings.autoListenInVoiceMode, useWhisper, startBrowserListening]);

  // Auto-start listening when modal opens, clean up on close
  useEffect(() => {
    if (open) {
      setFinalTranscript('');
      setInterimText('');
      setErrorMsg('');
      const timer = setTimeout(() => {
        if (openRef.current) {
          startListening();
        }
      }, 180);
      return () => clearTimeout(timer);
    }

    stopListening();
    onStopSpeaking();
    setPhase('idle');
    setInterimText('');
    setFinalTranscript('');
    setErrorMsg('');
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleOrbClick = () => {
    if (phase === 'speaking') {
      // Barge-in: interrupt Nove and start listening immediately
      onStopSpeaking();
      startListening();
      return;
    }

    if (phase === 'listening') {
      if (useWhisper) {
        // Stop recording so Whisper transcribes & sends
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } else {
        stopListening();
        setPhase('idle');
      }
      return;
    }

    if (phase === 'thinking' || phase === 'transcribing') {
      return;
    }

    startListening();
  };

  const orbScale =
    phase === 'listening'
      ? 1 + audioLevel * 0.24
      : phase === 'speaking'
        ? 1.08
        : 1;

  const statusText = {
    idle: useWhisper ? 'Tap the orb to record your voice' : 'Tap the orb to speak',
    listening: useWhisper ? 'Recording… tap orb when finished' : 'Listening…',
    transcribing: 'Transcribing your voice…',
    thinking: 'Nove is thinking…',
    speaking: 'Speaking… tap orb to interrupt',
    error: errorMsg || 'Something went wrong',
  }[phase];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Live Voice Mode"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-stone-50/95 px-6 py-8 backdrop-blur-xl dark:bg-zinc-950/95"
        >
          {/* Ambient radial glow */}
          <div
            className={`pointer-events-none fixed inset-0 transition-opacity duration-500 ${
              phase === 'listening' || phase === 'speaking' ? 'opacity-100' : 'opacity-50'
            }`}
            style={{
              background:
                phase === 'listening'
                  ? 'radial-gradient(500px circle at 50% 45%, rgba(245, 158, 11, 0.22), transparent 65%)'
                  : phase === 'speaking'
                    ? 'radial-gradient(520px circle at 50% 45%, rgba(16, 185, 129, 0.18), transparent 65%)'
                    : 'radial-gradient(480px circle at 50% 45%, rgba(245, 158, 11, 0.10), transparent 65%)',
            }}
          />

          {/* Top bar */}
          <div className="relative z-10 flex w-full max-w-2xl items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AudioLines className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Nove Voice
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {useWhisper ? 'Groq Whisper STT' : 'Live Web Speech'}
                </p>
              </div>
            </div>

            <select
              aria-label="Voice language"
              value={voiceSettings.lang}
              onChange={(e) =>
                onUpdateVoiceSettings({ ...voiceSettings, lang: e.target.value })
              }
              className="rounded-xl border border-zinc-200 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-zinc-700 outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-200"
            >
              {VOICE_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* Center Orb & Live Transcript */}
          <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
            <div className="relative mb-8 flex h-56 w-56 items-center justify-center">
              {/* Outer pulse rings */}
              {(phase === 'listening' || phase === 'speaking') && (
                <>
                  <motion.span
                    className={`absolute inset-0 rounded-full border ${
                      phase === 'speaking'
                        ? 'border-emerald-500/35'
                        : 'border-amber-500/40'
                    }`}
                    animate={{ scale: [1, 1.35], opacity: [0.65, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                  />
                  <motion.span
                    className={`absolute inset-3 rounded-full border ${
                      phase === 'speaking'
                        ? 'border-emerald-400/35'
                        : 'border-amber-400/40'
                    }`}
                    animate={{ scale: [1, 1.25], opacity: [0.5, 0] }}
                    transition={{
                      duration: 1.8,
                      delay: 0.45,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                  />
                </>
              )}

              {/* Interactive Orb */}
              <motion.button
                type="button"
                onClick={handleOrbClick}
                animate={{
                  scale: orbScale,
                }}
                transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                whileTap={{ scale: 0.94 }}
                aria-label={statusText}
                className={`relative flex h-36 w-36 cursor-pointer items-center justify-center rounded-full shadow-2xl transition-colors ${
                  phase === 'speaking'
                    ? 'bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white shadow-emerald-500/30'
                    : phase === 'error'
                      ? 'bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-red-500/25'
                      : phase === 'thinking' || phase === 'transcribing'
                        ? 'bg-gradient-to-br from-zinc-700 to-zinc-900 text-amber-400 shadow-amber-500/15 dark:from-zinc-800 dark:to-zinc-950'
                        : phase === 'listening'
                          ? 'bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-zinc-950 shadow-amber-500/35'
                          : 'bg-gradient-to-br from-amber-500/90 to-orange-500/90 text-zinc-950 shadow-amber-500/20 hover:from-amber-400 hover:to-orange-400'
                }`}
              >
                {phase === 'thinking' || phase === 'transcribing' ? (
                  <Loader2 className="h-11 w-11 animate-spin" />
                ) : phase === 'speaking' ? (
                  <motion.div
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{ duration: 0.9, repeat: Infinity }}
                  >
                    <Volume2 className="h-11 w-11" />
                  </motion.div>
                ) : phase === 'error' ? (
                  <AlertCircle className="h-11 w-11" />
                ) : (
                  <Mic className="h-11 w-11" />
                )}
              </motion.button>
            </div>

            <p
              className={`text-sm font-medium ${
                phase === 'error'
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {statusText}
            </p>

            {/* Live transcript display */}
            <div className="mt-5 min-h-[88px] w-full space-y-2.5 px-2">
              {(interimText || finalTranscript) && (
                <p className="text-lg leading-relaxed font-medium text-zinc-900 dark:text-zinc-100">
                  “{interimText || finalTranscript}”
                </p>
              )}

              {lastAssistantReply && !interimText && phase !== 'listening' && (
                <p className="line-clamp-3 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {lastAssistantReply}
                </p>
              )}
            </div>
          </div>

          {/* Bottom controls */}
          <div className="relative z-10 flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onUpdateVoiceSettings({
                  ...voiceSettings,
                  autoListenInVoiceMode: !voiceSettings.autoListenInVoiceMode,
                })
              }
              title={
                voiceSettings.autoListenInVoiceMode
                  ? 'Hands-free auto-listen ON'
                  : 'Hands-free auto-listen OFF'
              }
              className={`flex h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium transition ${
                voiceSettings.autoListenInVoiceMode
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              {voiceSettings.autoListenInVoiceMode ? (
                <Mic className="h-4 w-4" />
              ) : (
                <MicOff className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                Auto-listen {voiceSettings.autoListenInVoiceMode ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isSpeaking) {
                  onStopSpeaking();
                } else {
                  onUpdateVoiceSettings({
                    ...voiceSettings,
                    autoSpeak: !voiceSettings.autoSpeak,
                  });
                }
              }}
              title={voiceSettings.autoSpeak ? 'Mute Nove voice' : 'Unmute Nove voice'}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition hover:border-amber-500/40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {voiceSettings.autoSpeak ? (
                <Volume2 className="h-4.5 w-4.5" />
              ) : (
                <VolumeX className="h-4.5 w-4.5 text-zinc-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="End voice mode"
              className="flex h-12 cursor-pointer items-center gap-2 rounded-full bg-red-600 px-5 text-xs font-semibold text-white shadow-lg shadow-red-600/20 transition hover:bg-red-500"
            >
              <PhoneOff className="h-4 w-4" />
              <span>End</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
