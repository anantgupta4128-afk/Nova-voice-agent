const DEFAULT_API_URL =
    import.meta.env.VITE_API_URL || "/api";

function normalizeBase(baseUrl) {
    return (baseUrl || DEFAULT_API_URL)
        .trim()
        .replace(/\/+$/, "");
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
                "Request timed out. Please try again."
            );
        }

        if (error?.status) {
            throw error;
        }

        throw new Error(
            error?.message === "Failed to fetch"
                ? "Cannot reach the Nove backend. Check your API URL and backend status."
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

// Health check
export function checkHealth(baseUrl) {
    return request("/health", {
        baseUrl,
        timeoutMs: 6000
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
        timeoutMs: 8000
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

// Send chat message
export async function sendChatMessage({
    baseUrl,
    token,
    message,
    signal
}) {
    const data = await request("/chat", {
        baseUrl,
        token,
        method: "POST",
        body: {
            message
        },
        signal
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
    audio,
    signal
}) {
    const data = await request("/voice/transcribe", {
        baseUrl,
        token,
        method: "POST",
        body: audio,
        signal,
        timeoutMs: 60000
    });

    return String(data?.text || "").trim();
}