import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, AudioLines, Loader2, Mic, MicOff, Square } from 'lucide-react';
import {
  blobToBase64,
  formatRecognitionError,
  getSpeechRecognitionCtor,
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  pickSupportedAudioMime,
} from '../services/voice.js';

export default function Composer({
  value,
  onChange,
  onSend,
  onStop,
  onOpenVoiceMode,
  onTranscribe,
  voiceSettings,
  isGenerating,
  backendStatus,
}) {
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const baseValueRef = useRef('');

  const [isDictating, setIsDictating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const stopDictation = () => {
    if (recognitionRef.current) {
      try {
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
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsDictating(false);
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleToggleDictation = async () => {
    setVoiceError('');

    if (isDictating) {
      stopDictation();
      return;
    }

    const useWhisper =
      voiceSettings.sttEngine === 'whisper' || !isSpeechRecognitionSupported();

    if (useWhisper) {
      if (!isMediaRecorderSupported()) {
        setVoiceError('Voice input is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const mimeType = pickSupportedAudioMime();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data?.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || mimeType || 'audio/webm',
          });
          chunksRef.current = [];
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
          }
          setIsDictating(false);
          if (blob.size < 400) return;

          setIsTranscribing(true);
          try {
            const audioBase64 = await blobToBase64(blob);
            const text = await onTranscribe({
              audioBase64,
              mimeType: blob.type || 'audio/webm',
              language: voiceSettings.lang,
            });
            if (text) {
              const prefix = value.trim();
              onChange(prefix ? `${prefix} ${text}` : text);
            }
          } catch (err) {
            setVoiceError(err?.message || 'Could not transcribe recording.');
          } finally {
            setIsTranscribing(false);
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setIsDictating(true);
      } catch {
        setVoiceError('Microphone access was denied.');
      }
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    const recognition = new Ctor();
    recognition.lang = voiceSettings.lang || 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;

    baseValueRef.current = value.trim();
    let finalText = '';

    recognition.onstart = () => setIsDictating(true);
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalText += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      const spoken = (finalText + interim).trim();
      const base = baseValueRef.current;
      onChange(base ? `${base} ${spoken}`.trim() : spoken);
    };
    recognition.onerror = (event) => {
      const msg = formatRecognitionError(event?.error);
      if (msg) setVoiceError(msg);
      setIsDictating(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsDictating(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsDictating(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && value.trim()) {
        if (isDictating) stopDictation();
        onSend();
      }
    }
  };

  const canSend = value.trim().length > 0 && !isGenerating && !isTranscribing;

  return (
    <div className="shrink-0 bg-gradient-to-t from-stone-50 via-stone-50/95 to-transparent px-3 pt-2 pb-4 sm:px-6 dark:from-zinc-950 dark:via-zinc-950/95">
      <div className="mx-auto max-w-3xl">
        {voiceError && (
          <p className="mb-2 px-1 text-xs text-red-600 dark:text-red-400">
            {voiceError}
          </p>
        )}

        <div
          className={`relative flex items-end gap-2 rounded-2xl border bg-white p-2 shadow-sm transition dark:bg-zinc-900 ${
            isDictating
              ? 'border-amber-500 ring-2 ring-amber-500/25'
              : 'border-zinc-300/80 focus-within:border-amber-500/70 focus-within:ring-2 focus-within:ring-amber-500/15 dark:border-zinc-800 dark:focus-within:border-amber-500/60'
          }`}
        >
          {/* Dictate button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleToggleDictation}
            disabled={isGenerating || isTranscribing}
            title={
              isDictating
                ? 'Stop listening'
                : 'Dictate message with microphone'
            }
            aria-label={isDictating ? 'Stop listening' : 'Dictate message'}
            className={`relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-50 ${
              isDictating
                ? 'bg-red-500 text-white shadow-sm shadow-red-500/30 hover:bg-red-400'
                : 'bg-zinc-100 text-zinc-600 hover:bg-amber-500/15 hover:text-amber-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-amber-500/15 dark:hover:text-amber-400'
            }`}
          >
            {isDictating && (
              <span className="absolute inset-0 animate-ping rounded-xl bg-red-400/40" />
            )}
            {isTranscribing ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : isDictating ? (
              <MicOff className="relative h-4.5 w-4.5" />
            ) : (
              <Mic className="h-4.5 w-4.5" />
            )}
          </motion.button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isDictating
                ? 'Listening… speak now'
                : isTranscribing
                  ? 'Transcribing audio…'
                  : 'Ask Nove or tap the mic to speak…'
            }
            className="custom-scrollbar max-h-[180px] min-h-[40px] flex-1 resize-none bg-transparent px-1.5 py-2 text-[14.5px] leading-relaxed text-zinc-900 placeholder-zinc-400 outline-none dark:text-zinc-100 dark:placeholder-zinc-500"
          />

          {/* Live Voice Mode button */}
          {!isGenerating && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                if (isDictating) stopDictation();
                onOpenVoiceMode();
              }}
              title="Start hands-free Voice Mode"
              aria-label="Start live voice mode"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-600 transition hover:bg-amber-500/20 dark:text-amber-400"
            >
              <AudioLines className="h-4.5 w-4.5" />
            </motion.button>
          )}

          {isGenerating ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onStop}
              title="Stop generating"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-zinc-900 text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: canSend ? 0.92 : 1 }}
              onClick={() => {
                if (isDictating) stopDictation();
                onSend();
              }}
              disabled={!canSend}
              title="Send message"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                canSend
                  ? 'cursor-pointer bg-amber-500 text-zinc-950 shadow-sm hover:bg-amber-400'
                  : 'cursor-not-allowed bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-600'
              }`}
            >
              <ArrowUp className="h-4.5 w-4.5 stroke-[2.25]" />
            </motion.button>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-zinc-400 dark:text-zinc-500">
          <span>
            <kbd className="rounded border border-zinc-300 px-1 font-mono text-[10px] dark:border-zinc-700">Enter</kbd> send ·{' '}
            <kbd className="rounded border border-zinc-300 px-1 font-mono text-[10px] dark:border-zinc-700">Shift+Enter</kbd> newline
          </span>
          <span className="hidden sm:inline">
            {backendStatus === 'online'
              ? 'Connected to Nove API'
              : backendStatus === 'offline'
                ? 'Backend offline'
                : 'Connecting…'}
          </span>
        </div>
      </div>
    </div>
  );
}
