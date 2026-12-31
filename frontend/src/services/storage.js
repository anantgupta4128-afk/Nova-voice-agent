import { DEFAULT_API_URL, normalizeApiBaseUrl } from './api.js';

const CONVERSATIONS_KEY = 'nove_conversations_v1';
const LEGACY_CONVERSATIONS_KEY = 'chai_agent_conversations_v1';
const SETTINGS_KEY = 'nove_settings_v1';
const THEME_KEY = 'nove_theme_v1';
const AUTH_TOKEN_KEY = 'nove_auth_token_v1';

export const DEFAULT_VOICE_SETTINGS = {
  autoSpeak: true,
  speechRate: 1.0,
  speechPitch: 1.0,
  voiceURI: '',
  lang: 'en-IN',
  sttEngine: 'browser', // 'browser' | 'whisper'
  autoListenInVoiceMode: true,
};

export const DEFAULT_SETTINGS = {
  apiBaseUrl: DEFAULT_API_URL,
  voice: { ...DEFAULT_VOICE_SETTINGS },
};

export function loadToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadConversations() {
  try {
    const raw =
      localStorage.getItem(CONVERSATIONS_KEY) ||
      localStorage.getItem(LEGACY_CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations) {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        voice: { ...DEFAULT_VOICE_SETTINGS },
      };
    }
    const parsed = JSON.parse(raw);
    const savedUrl = String(parsed.apiBaseUrl || '').trim();
    const shouldUseEnvDefault =
      (!savedUrl || savedUrl.replace(/\/+$/, '') === '/api') &&
      DEFAULT_API_URL !== '/api';

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      apiBaseUrl: shouldUseEnvDefault
        ? DEFAULT_API_URL
        : normalizeApiBaseUrl(savedUrl || DEFAULT_SETTINGS.apiBaseUrl),
      voice: {
        ...DEFAULT_VOICE_SETTINGS,
        ...(parsed.voice || {}),
      },
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      voice: { ...DEFAULT_VOICE_SETTINGS },
    };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
