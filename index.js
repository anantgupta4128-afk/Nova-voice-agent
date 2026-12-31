import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { agent } from "./Graph/agent.js";
import {
    authenticateUser,
    listPublicUsers,
    registerUser,
    setUserRole
} from "./auth/users.js";
import { requireAuth, requireRole, signToken } from "./middleware/auth.js";

dotenv.config();

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing. Add it to .env before starting the server.");
    process.exit(1);
}

const app = express();

function normalizeOrigin(origin) {
    return String(origin || "").trim().replace(/\/+$/, "");
}

const defaultOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://nova-voice-agent-1.onrender.com"
];

const clientOrigin = process.env.CLIENT_ORIGIN
    ? process.env.CLIENT_ORIGIN.split(",").map(normalizeOrigin).filter(Boolean)
    : defaultOrigins;

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) {
                return callback(null, true);
            }

            const normalized = normalizeOrigin(origin);
            if (clientOrigin.includes(normalized)) {
                return callback(null, true);
            }

            const err = new Error(`CORS blocked for origin: ${normalized}`);
            err.status = 403;
            return callback(err);
        },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "Accept"],
        optionsSuccessStatus: 204
    })
);
app.use("/api/voice/transcribe", express.json({ limit: "10mb" }));
app.use(express.json({ limit: "1mb" }));

function sendAuth(res, user, status = 200) {
    res.status(status).json({
        success: true,
        token: signToken(user),
        user
    });
}

function asText(content) {
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content
            .map((part) => {
                if (typeof part === "string") return part;
                if (part && typeof part.text === "string") return part.text;
                return "";
            })
            .join("");
    }
    return "";
}

function extractSteps(messages = []) {
    const steps = [];
    const toolResults = new Map();

    for (const msg of messages) {
        const msgType = typeof msg?._getType === "function" ? msg._getType() : msg?.role;
        if (msgType === "tool" && msg?.tool_call_id) {
            toolResults.set(msg.tool_call_id, asText(msg.content).trim());
        }
    }

    for (const msg of messages) {
        if (Array.isArray(msg?.tool_calls) && msg.tool_calls.length > 0) {
            for (const call of msg.tool_calls) {
                const output = call.id ? toolResults.get(call.id) : "";
                steps.push({
                    title: `Used tool: ${call.name || "tool"}`,
                    detail: output
                        ? String(output).slice(0, 200)
                        : call.args && Object.keys(call.args).length > 0
                            ? JSON.stringify(call.args).slice(0, 200)
                            : "Completed",
                    status: "done"
                });
            }
        }
    }

    return steps;
}

const MIME_TO_EXT = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "mp4",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/flac": "flac"
};

app.get("/", (_req, res) => {
    res.json({
        success: true,
        service: "nove",
        status: "running",
        health: "/api/health"
    });
});

app.get("/api/health", (_req, res) => {
    res.json({
        success: true,
        service: "nove",
        llmConfigured: Boolean(process.env.GROQ_API_KEY),
        voice: {
            whisperAvailable: Boolean(process.env.GROQ_API_KEY)
        }
    });
});

app.post("/api/auth/register", async (req, res) => {
    try {
        const user = await registerUser(req.body || {});
        sendAuth(res, user, 201);
    } catch (error) {
        res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Could not create the account."
        });
    }
});

app.post("/api/auth/login", async (req, res) => {
    try {
        const user = await authenticateUser(req.body || {});
        sendAuth(res, user);
    } catch (error) {
        res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Could not sign in."
        });
    }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ success: true, user: req.user });
});

app.get("/api/admin/users", requireAuth, requireRole("admin"), (_req, res) => {
    res.json({ success: true, users: listPublicUsers() });
});

app.patch("/api/admin/users/:id/role", requireAuth, requireRole("admin"), (req, res) => {
    try {
        const user = setUserRole(req.params.id, req.body?.role);
        res.json({ success: true, user });
    } catch (error) {
        res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Could not update that role."
        });
    }
});

app.post("/api/chat", requireAuth, async (req, res) => {
    try {
        const message = String(req.body?.message || "").trim();

        if (!message) {
            return res.status(400).json({
                success: false,
                message: "Message is required"
            });
        }

        if (message.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Keep each turn under 2000 characters so Nove can speak it."
            });
        }

        const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
        const prior = history
            .filter(
                (turn) =>
                    turn &&
                    (turn.role === "user" || turn.role === "assistant") &&
                    typeof turn.content === "string" &&
                    turn.content.trim()
            )
            .map((turn) => ({
                role: turn.role,
                content: turn.content.slice(0, 2000)
            }));

        const result = await agent.invoke({
            messages: [
                {
                    role: "system",
                    content: `The person speaking with you is ${req.user.name}. Their studio role is ${req.user.role}. Keep replies short, spoken, and warm.`
                },
                ...prior,
                {
                    role: "user",
                    content: message
                }
            ]
        });

        const response = asText(result.messages.at(-1)?.content).trim();
        const steps = extractSteps(result.messages);

        res.json({
            success: true,
            response: response || "I heard you, but I do not have a reply yet.",
            steps
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Nove could not answer just now."
        });
    }
});

app.post("/api/voice/transcribe", requireAuth, async (req, res) => {
    try {
        if (!process.env.GROQ_API_KEY) {
            return res.status(503).json({
                success: false,
                message: "Server speech transcription is not configured. Missing GROQ_API_KEY."
            });
        }

        const audioBase64 = String(req.body?.audioBase64 || "").trim();
        const rawMime = String(req.body?.mimeType || "audio/webm").split(";")[0].trim().toLowerCase();
        const language = String(req.body?.language || "").trim();

        if (!audioBase64) {
            return res.status(400).json({
                success: false,
                message: "Audio data is required."
            });
        }

        const cleanedBase64 = audioBase64.includes(",")
            ? audioBase64.split(",").pop()
            : audioBase64;
        const audioBuffer = Buffer.from(cleanedBase64, "base64");

        if (!audioBuffer.length) {
            return res.status(400).json({
                success: false,
                message: "Recorded audio was empty."
            });
        }

        if (audioBuffer.length > 7 * 1024 * 1024) {
            return res.status(413).json({
                success: false,
                message: "Recording is too large. Keep clips under 7 MB."
            });
        }

        const ext = MIME_TO_EXT[rawMime] || "webm";
        const safeMime = MIME_TO_EXT[rawMime] ? rawMime : "audio/webm";
        const form = new FormData();
        form.append("file", new Blob([audioBuffer], { type: safeMime }), `speech.${ext}`);
        form.append("model", "whisper-large-v3-turbo");
        form.append("response_format", "json");

        if (language) {
            const isoCode = language.split("-")[0].toLowerCase();
            if (/^[a-z]{2}$/.test(isoCode)) {
                form.append("language", isoCode);
            }
        }

        const groqRes = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${process.env.GROQ_API_KEY}`
            },
            body: form
        });

        const payload = await groqRes.json().catch(() => null);

        if (!groqRes.ok) {
            console.error("Groq Whisper error:", groqRes.status, payload);
            return res.status(502).json({
                success: false,
                message: payload?.error?.message || "Could not transcribe audio right now."
            });
        }

        res.json({
            success: true,
            text: String(payload?.text || "").trim()
        });
    } catch (error) {
        console.error("Transcribe error:", error);
        res.status(500).json({
            success: false,
            message: "Nove could not transcribe that recording."
        });
    }
});

app.use((err, _req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    const status = err?.status || 500;
    return res.status(status).json({
        success: false,
        message: status === 403 ? err.message : "Internal server error."
    });
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
    console.log(`Nove API running on port ${PORT}`);
});
