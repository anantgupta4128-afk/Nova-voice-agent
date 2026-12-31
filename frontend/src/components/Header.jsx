import {
  AudioLines,
  Moon,
  PanelLeft,
  Settings,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';

export default function Header({
  title,
  theme,
  onToggleTheme,
  onToggleSidebar,
  onOpenSettings,
  onOpenVoiceMode,
  autoSpeak,
  onToggleAutoSpeak,
  backendStatus,
}) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-zinc-200/80 bg-stone-50/85 px-3 backdrop-blur-md sm:px-4 dark:border-zinc-800/80 dark:bg-zinc-950/80">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-zinc-600 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
        >
          <PanelLeft className="h-4.5 w-4.5" />
        </button>

        <h2 className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-200">
          {title || 'New Conversation'}
        </h2>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenSettings}
          title="Backend connection status"
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
            backendStatus === 'online'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'
              : backendStatus === 'offline'
                ? 'border-red-500/30 bg-red-500/10 text-red-700 hover:bg-red-500/15 dark:text-red-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          <span className="relative flex h-2 w-2">
            {backendStatus === 'online' && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                backendStatus === 'online'
                  ? 'bg-emerald-500'
                  : backendStatus === 'offline'
                    ? 'bg-red-500'
                    : 'bg-amber-500'
              }`}
            />
          </span>
          <span className="hidden sm:inline">
            {backendStatus === 'online'
              ? 'Nove Live'
              : backendStatus === 'offline'
                ? 'Offline'
                : 'Connecting'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenVoiceMode}
          title="Open hands-free Voice Mode"
          aria-label="Open voice mode"
          className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 transition hover:bg-amber-500/20 sm:inline-flex dark:text-amber-300"
        >
          <AudioLines className="h-3.5 w-3.5" />
          <span>Voice Mode</span>
        </button>

        <button
          type="button"
          onClick={onToggleAutoSpeak}
          title={autoSpeak ? 'Auto-speak replies: ON' : 'Auto-speak replies: OFF'}
          aria-label="Toggle auto-speak"
          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${
            autoSpeak
              ? 'text-amber-600 hover:bg-amber-500/10 dark:text-amber-400'
              : 'text-zinc-500 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800/80'
          }`}
        >
          {autoSpeak ? (
            <Volume2 className="h-4.5 w-4.5" />
          ) : (
            <VolumeX className="h-4.5 w-4.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-zinc-600 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
        >
          {theme === 'dark' ? (
            <Sun className="h-4.5 w-4.5" />
          ) : (
            <Moon className="h-4.5 w-4.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-zinc-600 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
        >
          <Settings className="h-4.5 w-4.5" />
        </button>
      </div>
    </header>
  );
}
