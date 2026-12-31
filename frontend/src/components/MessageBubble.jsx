import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  AudioLines,
  Check,
  Copy,
  Mic,
  RotateCcw,
  Square,
  User,
  Volume2,
} from 'lucide-react';
import MarkdownContent from './MarkdownContent.jsx';
import AgentSteps from './AgentSteps.jsx';

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function MessageBubble({
  message,
  isLastAssistant,
  isStreaming,
  isSpeakingThis,
  onSpeak,
  onStopSpeaking,
  onRegenerate,
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`group flex w-full gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      {!isUser && (
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border shadow-sm transition ${
            isSpeakingThis
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
              : 'border-amber-500/25 bg-gradient-to-br from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-400'
          }`}
        >
          <AudioLines className={`h-4 w-4 ${isSpeakingThis ? 'animate-pulse' : ''}`} />
        </div>
      )}

      <div
        className={`flex max-w-[88%] flex-col sm:max-w-[78%] ${
          isUser ? 'items-end' : 'items-start'
        }`}
      >
        {isUser ? (
          <div className="rounded-2xl rounded-tr-sm bg-zinc-900 px-4 py-2.5 text-[14.5px] leading-relaxed text-zinc-50 shadow-sm dark:bg-amber-500 dark:text-zinc-950">
            <p className="whitespace-pre-wrap break-words font-normal">{message.content}</p>
          </div>
        ) : (
          <div
            className={`w-full rounded-2xl rounded-tl-sm border px-4 py-3 shadow-sm ${
              message.isError
                ? 'border-red-300 bg-red-50/80 dark:border-red-500/30 dark:bg-red-950/30'
                : 'border-zinc-200/80 bg-white dark:border-zinc-800/90 dark:bg-zinc-900/75'
            }`}
          >
            {message.isError ? (
              <div className="flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Nove Request Failed</p>
                  <p className="mt-0.5 text-xs opacity-90">{message.content}</p>
                </div>
              </div>
            ) : (
              <>
                <AgentSteps steps={message.steps} sources={message.sources} />
                {message.content ? (
                  <MarkdownContent content={message.content} />
                ) : (
                  <div className="flex items-center gap-2 py-1 text-sm text-zinc-500 dark:text-zinc-400">
                    <span className="flex items-center gap-1">
                      {[0, 1, 2].map((dot) => (
                        <motion.span
                          key={dot}
                          className="h-1.5 w-1.5 rounded-full bg-amber-500"
                          animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                          transition={{
                            duration: 0.9,
                            repeat: Infinity,
                            delay: dot * 0.16,
                          }}
                        />
                      ))}
                    </span>
                    <span className="text-xs font-medium">
                      {message.statusLabel || 'Thinking…'}
                    </span>
                  </div>
                )}

                {isStreaming && message.content && (
                  <motion.span
                    className="ml-0.5 inline-block h-4 w-1.5 rounded-sm bg-amber-500 align-middle"
                    animate={{ opacity: [1, 0.2, 1] }}
                    transition={{ duration: 0.75, repeat: Infinity }}
                  />
                )}
              </>
            )}
          </div>
        )}

        {/* Footer metadata & actions */}
        <div
          className={`mt-1.5 flex items-center gap-2 px-1 text-[11px] text-zinc-400 dark:text-zinc-500 ${
            isUser ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span>{formatTime(message.createdAt)}</span>

          {message.viaVoice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
              <Mic className="h-2.5 w-2.5" />
              Voice
            </span>
          )}

          {!isStreaming && message.content && !message.isError && (
            <div
              className={`flex items-center gap-1 transition-opacity ${
                isSpeakingThis
                  ? 'opacity-100'
                  : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
              }`}
            >
              {!isUser && onSpeak && (
                <button
                  type="button"
                  onClick={() =>
                    isSpeakingThis ? onStopSpeaking?.() : onSpeak(message)
                  }
                  title={isSpeakingThis ? 'Stop speaking' : 'Read aloud'}
                  aria-label={isSpeakingThis ? 'Stop speaking' : 'Read aloud'}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md p-1 transition ${
                    isSpeakingThis
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {isSpeakingThis ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleCopy}
                title="Copy message"
                className="inline-flex cursor-pointer items-center gap-1 rounded-md p-1 text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>

              {!isUser && isLastAssistant && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  title="Regenerate response"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md p-1 text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {isUser && (
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-stone-100 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <User className="h-4 w-4" />
        </div>
      )}
    </motion.div>
  );
}
