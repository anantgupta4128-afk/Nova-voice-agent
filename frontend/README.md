# Nove — Voice AI Frontend

React + Vite + Tailwind CSS v4 frontend connected directly to the Express + LangChain backend (`../index.js`).

## Features

- **Backend Auth & Roles**: Sign in / register via `/api/auth/login` and `/api/auth/register` (JWT Bearer token), session restore via `/api/auth/me`, and admin user role management via `/api/admin/users`.
- **Live Chat & Tool Steps**: Connects to `POST /api/chat` and displays LangChain tool calls (such as `get_current_date`) inside expandable **Agent Steps**.
- **Voice Agent Functionality**:
  - **Hands-Free Voice Mode**: Full-screen reactive orb overlay (`Listen -> Transcribe -> Think -> Speak -> Auto-listen`) with barge-in interrupt.
  - **Composer Dictation**: Live microphone input button right inside the chat bar.
  - **Natural TTS Playback**: Auto-speak toggle, per-message play/stop controls, voice picker, and speech rate slider.
  - **Groq Whisper Fallback**: Automatically falls back (or switches via Settings) to `POST /api/voice/transcribe` using `MediaRecorder` and Groq Whisper when Web Speech API is unavailable.

## Running Locally

From the project root:

```bash
# Terminal 1: Start the backend on port 8000
npm run dev

# Terminal 2: Start the Vite frontend on port 5173 (proxies /api -> localhost:8000)
npm run client
```

Optional environment variable (copy `.env.example` to `.env`):
- `VITE_API_BASE_URL` — override `/api` if your backend runs on a different origin.
