const ENV_API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    ""
).trim();

export const DEFAULT_API_URL = ENV_API_BASE_URL
    ? normalizeApiBaseUrl(ENV_API_BASE_URL)
    : "/api";

export function normalizeApiBaseUrl(baseUrl) {
    const raw = String(baseUrl ?? "").trim().replace(/\/+$/, "");

    if (!raw) {
        return "/api";
    }

    if (/^https?:\/\//i.test(raw)) {
        try {
            const url = new URL(raw);
            const pathname = url.pathname.replace(/\/+$/, "");

            if (!pathname) {
                url.pathname = "/api";
                return url.toString().replace(/\/+$/, "");
            }

            if (!pathname.endsWith("/api")) {
                url.pathname = `${pathname}/api`;
                return url.toString().replace(/\/+$/, "");
            }

            return `${url.origin}${pathname}`;
        } catch {
            return raw;
        }
    }

    return raw;
}

function normalizeBase(baseUrl) {
    return normalizeApiBaseUrl(baseUrl || DEFAULT_API_URL);
}

async function request(
    path,
    {
        baseUrl,
        token,
        method = "GET",
        body,
        signal,
        timeoutMs = 30000
    } = {}
) {
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
        controller.abort();
    }, timeoutMs);

    const onExternalAbort = () => {
        controller.abort(signal?.reason);
    };

    signal?.addEventListener("abort", onExternalAbort, {
        once: true
    });

    const headers = {
        Accept: "application/json"
    };

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    try {
        const response = await fetch(
            `${normalizeBase(baseUrl)}${path}`,
            {
                method,
                headers,
                body:
                    body !== undefined
                        ? JSON.stringify(body)
                        : undefined,
                signal: controller.signal
            }
        );

        const responseText = await response.text();

        let data = null;

        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch {
                if (response.ok) {
                    throw new Error(
                        `Backend returned an invalid JSON response (HTTP ${response.status}).`
                    );
                }
            }
        }

        if (!response.ok) {
            const error = new Error(
                data?.message ||
                `Request failed with HTTP ${response.status}.`
            );

            error.status = response.status;

            throw error;
        }

        if (!data || typeof data !== "object") {
            throw new Error(
                "Backend returned an empty or invalid response."
            );
        }

        return data;

    } catch (error) {
        if (signal?.aborted) {
            throw new DOMException(
                "Request aborted",
                "AbortError"
            );
        }

        if (error?.name === "AbortError") {
            throw new Error(
                "Request timed out. If the server was sleeping, please try again."
            );
        }

        if (error?.status) {
            throw error;
        }

        throw new Error(
            error?.message === "Failed to fetch"
                ? "Cannot reach the Nove backend. Check your API URL, CORS settings, and backend status."
                : error?.message || "Network error while contacting Nove."
        );

    } finally {
        clearTimeout(timeoutId);

        signal?.removeEventListener(
            "abort",
            onExternalAbort
        );
    }
}

// Health check (generous timeout for Render free-tier cold starts)
export function checkHealth(baseUrl) {
    return request("/health", {
        baseUrl,
        timeoutMs: 30000
    });
}

// Register
export function registerAccount({
    baseUrl,
    name,
    email,
    password
}) {
    return request("/auth/register", {
        baseUrl,
        method: "POST",
        body: {
            name,
            email,
            password
        }
    });
}

// Login
export function loginAccount({
    baseUrl,
    email,
    password
}) {
    return request("/auth/login", {
        baseUrl,
        method: "POST",
        body: {
            email,
            password
        }
    });
}

// Get authenticated user
export function fetchMe({
    baseUrl,
    token
}) {
    return request("/auth/me", {
        baseUrl,
        token,
        timeoutMs: 30000
    });
}

// Admin: Get users
export function fetchUsers({
    baseUrl,
    token
}) {
    return request("/admin/users", {
        baseUrl,
        token
    });
}

// Admin: Update user role
export function updateUserRole({
    baseUrl,
    token,
    userId,
    role
}) {
    return request(
        `/admin/users/${encodeURIComponent(userId)}/role`,
        {
            baseUrl,
            token,
            method: "PATCH",
            body: {
                role
            }
        }
    );
}

// Send chat message (with conversation history)
export async function sendChatMessage({
    baseUrl,
    token,
    message,
    history = [],
    signal
}) {
    const cleanHistory = Array.isArray(history)
        ? history
            .filter(
                (msg) =>
                    msg &&
                    (msg.role === "user" || msg.role === "assistant") &&
                    typeof msg.content === "string" &&
                    msg.content.trim() &&
                    !msg.isError
            )
            .slice(-8)
            .map((msg) => ({
                role: msg.role,
                content: msg.content.slice(0, 2000)
            }))
        : [];

    const data = await request("/chat", {
        baseUrl,
        token,
        method: "POST",
        body: {
            message,
            history: cleanHistory
        },
        signal,
        timeoutMs: 45000
    });

    return {
        content:
            data?.response ||
            "I heard you, but I do not have a reply yet.",

        steps: Array.isArray(data?.steps)
            ? data.steps
            : [],

        sources: Array.isArray(data?.sources)
            ? data.sources
            : []
    };
}

// Voice transcription
export async function transcribeAudio({
    baseUrl,
    token,
    audioBase64,
    mimeType,
    language,
    audio,
    signal
}) {
    const payload = audio ?? {
        audioBase64,
        mimeType,
        language
    };

    const data = await request("/voice/transcribe", {
        baseUrl,
        token,
        method: "POST",
        body: payload,
        signal,
        timeoutMs: 60000
    });

    return String(data?.text || "").trim();
}
