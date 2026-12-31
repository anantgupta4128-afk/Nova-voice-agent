/**
 * Nove Backend API Client
 * Connects directly to the Express + LangChain backend (/api/*).
 */

function normalizeBase(baseUrl) {
  return (baseUrl || '/api').trim().replace(/\/+$/, '');
}

async function request(path, { baseUrl, token, method = 'GET', body, signal, timeoutMs = 30000 } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new Error('Request timed out')), timeoutMs);

  const onExternalAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  const headers = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${normalizeBase(baseUrl)}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const err = new Error(
        data?.message || `Request failed with HTTP ${res.status}.`
      );
      err.status = res.status;
      throw err;
    }

    return data;
  } catch (err) {
    if (signal?.aborted) {
      throw new DOMException('Request aborted', 'AbortError');
    }
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Make sure the backend server is running.');
    }
    if (err?.status) {
      throw err;
    }
    throw new Error(
      err?.message === 'Failed to fetch'
        ? 'Cannot reach the Nove backend. Start it with `npm run dev` on port 8000.'
        : err?.message || 'Network error while contacting Nove.'
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export function checkHealth(baseUrl) {
  return request('/health', { baseUrl, timeoutMs: 6000 });
}

export function registerAccount({ baseUrl, name, email, password }) {
  return request('/auth/register', {
    baseUrl,
    method: 'POST',
    body: { name, email, password },
  });
}

export function loginAccount({ baseUrl, email, password }) {
  return request('/auth/login', {
    baseUrl,
    method: 'POST',
    body: { email, password },
  });
}

export function fetchMe({ baseUrl, token }) {
  return request('/auth/me', {
    baseUrl,
    token,
    timeoutMs: 8000,
  });
}

export function fetchUsers({ baseUrl, token }) {
  return request('/admin/users', { baseUrl, token });
}

export function updateUserRole({ baseUrl, token, userId, role }) {
  return request(`/admin/users/${encodeURIComponent(userId)}/role`, {
    baseUrl,
    token,
    method: 'PATCH',
    body: { role },
  });
}

export async function sendChatMessage({
  baseUrl,
  token,
  message,
  history = [],
  signal,
}) {
  const cleanHistory = history
    .filter(
      (msg) =>
        msg &&
        (msg.role === 'user' || msg.role === 'assistant') &&
        typeof msg.content === 'string' &&
        msg.content.trim() &&
        !msg.isError
    )
    .slice(-8)
    .map((msg) => ({
      role: msg.role,
      content: msg.content.slice(0, 2000),
    }));

  const data = await request('/chat', {
    baseUrl,
    token,
    method: 'POST',
    body: {
      message,
      history: cleanHistory,
    },
    signal,
    timeoutMs: 45000,
  });

  return {
    content: data?.response || 'I heard you, but I do not have a reply yet.',
    steps: Array.isArray(data?.steps) ? data.steps : [],
    sources: Array.isArray(data?.sources) ? data.sources : [],
  };
}

export async function transcribeAudio({
  baseUrl,
  token,
  audioBase64,
  mimeType,
  language,
  signal,
}) {
  const data = await request('/voice/transcribe', {
    baseUrl,
    token,
    method: 'POST',
    body: {
      audioBase64,
      mimeType,
      language,
    },
    signal,
    timeoutMs: 30000,
  });

  return String(data?.text || '').trim();
}
