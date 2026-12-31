import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AudioLines,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  X,
} from 'lucide-react';

function SidebarContent({
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onDelete,
  onOpenSettings,
  onSignOut,
  user,
  onCloseMobile,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages?.some((m) => m.content?.toLowerCase().includes(q))
    );
  }, [conversations, query]);

  return (
    <div className="flex h-full w-72 flex-col border-r border-zinc-200/80 bg-stone-100/90 dark:border-zinc-800/80 dark:bg-zinc-950">
      {/* Brand header */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-sm shadow-amber-500/20">
            <AudioLines className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Nove
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Voice AI Assistant
            </p>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* New Chat button */}
      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile?.();
          }}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-900 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Search box */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats…"
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-8 text-xs text-zinc-800 placeholder-zinc-400 outline-none transition focus:border-amber-500/60 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200 dark:placeholder-zinc-500"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="custom-scrollbar flex-1 overflow-y-auto px-2 py-1">
        <p className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
          History
        </p>

        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
            {query ? 'No matching chats' : 'Your conversations will appear here'}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((conv) => {
              const isActive = conv.id === activeId;
              return (
                <li key={conv.id}>
                  <div
                    onClick={() => {
                      onSelect(conv.id);
                      onCloseMobile?.();
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(conv.id);
                        onCloseMobile?.();
                      }
                    }}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm transition ${
                      isActive
                        ? 'bg-zinc-200/80 font-medium text-zinc-900 dark:bg-zinc-800/90 dark:text-zinc-100'
                        : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-amber-500' : 'text-zinc-400'
                        }`}
                      />
                      <span className="truncate text-[13px]">{conv.title}</span>
                    </div>

                    <button
                      type="button"
                      aria-label="Delete conversation"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(conv.id);
                      }}
                      className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-zinc-400 opacity-100 transition hover:bg-red-500/10 hover:text-red-500 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer user & settings */}
      <div className="shrink-0 space-y-2 border-t border-zinc-200/80 p-3 dark:border-zinc-800/80">
        {user && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                  {user.name}
                </p>
                {user.role === 'admin' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-700 dark:text-amber-300">
                    <Shield className="h-2.5 w-2.5" />
                    admin
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-red-500/10 hover:text-red-500"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile?.();
          }}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left transition hover:border-amber-500/40 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-amber-500/40"
        >
          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
            Voice & API Settings
          </span>
          <Settings className="h-4 w-4 shrink-0 text-zinc-400" />
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({
  desktopOpen,
  mobileOpen,
  onCloseMobile,
  ...props
}) {
  return (
    <>
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 288, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="hidden h-full shrink-0 overflow-hidden md:block"
          >
            <SidebarContent {...props} />
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full shadow-2xl"
            >
              <SidebarContent {...props} onCloseMobile={onCloseMobile} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
