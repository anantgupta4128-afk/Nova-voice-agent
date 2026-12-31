import { useState } from 'react';
import { motion } from 'framer-motion';
import { AudioLines, Loader2, Moon, Sun, AlertCircle } from 'lucide-react';
import { loginAccount, registerAccount } from '../services/api.js';

export default function AuthScreen({
  baseUrl,
  theme,
  onToggleTheme,
  backendStatus,
  onAuthenticated,
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const result =
        mode === 'register'
          ? await registerAccount({ baseUrl, name, email, password })
          : await loginAccount({ baseUrl, email, password });

      onAuthenticated({ token: result.token, user: result.user });
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="chai-glow flex min-h-dvh w-full flex-col items-center justify-center bg-stone-50 px-4 py-10 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle theme"
        className="fixed top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white/80 text-zinc-600 shadow-sm transition hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-3xl border border-zinc-200/90 bg-white/90 p-7 shadow-xl backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/85"
      >
        {/* Brand */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-lg shadow-amber-500/25">
            <AudioLines className="h-6.5 w-6.5" />
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Nove
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Sign in to talk with your voice AI assistant
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            <span
              className={`h-2 w-2 rounded-full ${
                backendStatus === 'online'
                  ? 'bg-emerald-500'
                  : backendStatus === 'offline'
                    ? 'bg-red-500'
                    : 'animate-pulse bg-amber-500'
              }`}
            />
            <span>
              {backendStatus === 'online'
                ? 'Backend connected'
                : backendStatus === 'offline'
                  ? 'Backend offline (start port 8000)'
                  : 'Checking backend…'}
            </span>
          </div>
        </div>

        {/* Mode toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-stone-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
          {[
            { id: 'login', label: 'Sign In' },
            { id: 'register', label: 'Create Account' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setMode(option.id);
                setError('');
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition ${
                mode === option.id
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-amber-300'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Your Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                maxLength={40}
                autoComplete="name"
                placeholder="Alex"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder={mode === 'register' ? 'At least 8 characters' : '••••••••'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-stone-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300/70 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'register' ? 'Create Account' : 'Sign In'}</span>
          </button>
        </form>

        {mode === 'register' && (
          <p className="mt-4 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            The first account created becomes the studio <strong className="font-semibold text-amber-600 dark:text-amber-400">admin</strong>.
          </p>
        )}
      </motion.div>
    </div>
  );
}
