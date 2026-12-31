/**
 * Nove Voice Engine
 * Provides Speech-to-Text (Web Speech API + MediaRecorder/Whisper helper),
 * Text-to-Speech (SpeechSynthesis with natural voice picking & markdown cleanup),
 * and microphone audio level analysis for the reactive Voice Mode orb.
 */

export const VOICE_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'hi-IN', label: 'Hindi (India)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'ja-JP', label: 'Japanese' },
];

export function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isMediaRecorderSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function stripMarkdownForSpeech(raw) {
  if (!raw) return '';
  return String(raw)
    // Replace fenced code blocks with a brief spoken hint
    .replace(/```[\s\S]*?```/g, ' (code snippet shown on screen) ')
    // Inline code
    .replace(/`([^`]+)`/g, '$1')
    // Markdown links -> label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Bold/italic/strikethrough
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_\n]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    // Headings & blockquotes & list bullets
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    // Collapse excess whitespace
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function getAvailableVoices() {
  if (!isSpeechSynthesisSupported()) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return [...voices].sort((a, b) => {
    const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
    const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    return a.name.localeCompare(b.name);
  });
}

export function pickPreferredVoice(voices, voiceURI, lang = 'en-IN') {
  if (!voices?.length) return null;
  if (voiceURI) {
    const exact = voices.find((v) => v.voiceURI === voiceURI);
    if (exact) return exact;
  }

  const target = lang.toLowerCase();
  const base = target.split('-')[0];

  const scoreVoice = (v) => {
    let score = 0;
    const vl = (v.lang || '').toLowerCase();
    const vn = (v.name || '').toLowerCase();
    if (vl === target) score += 50;
    else if (vl.startsWith(`${base}-`) || vl === base) score += 30;
    if (/natural|neural|online|google|samantha|aria|jenny|neerja|prabhat/.test(vn)) {
      score += 20;
    }
    if (v.localService) score += 5;
    return score;
  };

  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
}

// Keep a module-level reference to avoid Chromium GC terminating utterances early
let activeSpeechSession = 0;
let activeUtterance = null;

export function stopSpeaking() {
  activeSpeechSession += 1;
  activeUtterance = null;
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function splitIntoChunks(text, maxLen = 220) {
  if (text.length <= maxLen) return [text];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const chunks = [];
  let current = '';

  for (const s of sentences) {
    if ((current + s).length <= maxLen) {
      current += s;
    } else {
      if (current.trim()) chunks.push(current.trim());
      if (s.length <= maxLen) {
        current = s;
      } else {
        // Hard split very long sentences by space
        const words = s.split(/\s+/);
        current = '';
        for (const w of words) {
          if ((current + ' ' + w).trim().length <= maxLen) {
            current = (current + ' ' + w).trim();
          } else {
            if (current) chunks.push(current);
            current = w;
          }
        }
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export function speakText({
  text,
  voiceURI = '',
  lang = 'en-IN',
  rate = 1.0,
  pitch = 1.0,
  onStart,
  onEnd,
  onError,
}) {
  if (!isSpeechSynthesisSupported()) {
    onError?.(new Error('Text-to-speech is not supported in this browser.'));
    onEnd?.();
    return () => {};
  }

  const spoken = stripMarkdownForSpeech(text);
  if (!spoken) {
    onEnd?.();
    return () => {};
  }

  stopSpeaking();
  const sessionId = activeSpeechSession;
  const chunks = splitIntoChunks(spoken);
  const voices = getAvailableVoices();
  const chosenVoice = pickPreferredVoice(voices, voiceURI, lang);

  let idx = 0;
  let started = false;

  const speakNext = () => {
    if (sessionId !== activeSpeechSession) return;
    if (idx >= chunks.length) {
      activeUtterance = null;
      onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[idx]);
    utterance.lang = chosenVoice?.lang || lang;
    if (chosenVoice) utterance.voice = chosenVoice;
    utterance.rate = Math.min(2, Math.max(0.5, Number(rate) || 1.0));
    utterance.pitch = Math.min(2, Math.max(0.5, Number(pitch) || 1.0));

    utterance.onstart = () => {
      if (sessionId !== activeSpeechSession) return;
      if (!started) {
        started = true;
        onStart?.();
      }
    };

    utterance.onend = () => {
      if (sessionId !== activeSpeechSession) return;
      idx += 1;
      speakNext();
    };

    utterance.onerror = (event) => {
      if (sessionId !== activeSpeechSession) return;
      if (event?.error === 'canceled' || event?.error === 'interrupted') {
        activeUtterance = null;
        return;
      }
      activeUtterance = null;
      onError?.(new Error(event?.error || 'Speech playback failed.'));
      onEnd?.();
    };

    activeUtterance = utterance;
    try {
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      activeUtterance = null;
      onError?.(err);
      onEnd?.();
    }
  };

  speakNext();

  return () => {
    if (sessionId === activeSpeechSession) {
      stopSpeaking();
    }
  };
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function formatRecognitionError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow mic access in your browser.';
    case 'audio-capture':
      return 'No microphone was found. Check your audio input device.';
    case 'no-speech':
      return 'I did not hear anything. Tap the orb to speak again.';
    case 'network':
      return 'Browser speech service hit a network error. Try Whisper mode in Settings.';
    case 'aborted':
      return '';
    default:
      return 'Could not recognize speech. Please try again.';
  }
}

export function pickSupportedAudioMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) return mime;
  }
  return '';
}
