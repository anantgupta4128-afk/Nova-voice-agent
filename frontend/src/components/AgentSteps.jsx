import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Sparkles,
} from 'lucide-react';

export default function AgentSteps({ steps = [], sources = [] }) {
  const [open, setOpen] = useState(false);

  if ((!steps || steps.length === 0) && (!sources || sources.length === 0)) {
    return null;
  }

  return (
    <div className="mb-2.5">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-stone-100/80 px-2.5 py-1 text-xs font-medium text-zinc-600 transition hover:border-amber-500/40 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400 dark:hover:border-amber-500/40 dark:hover:text-zinc-200"
      >
        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
        <span>
          {steps.length > 0
            ? `${steps.length} agent ${steps.length === 1 ? 'step' : 'steps'}`
            : 'Sources'}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-2 rounded-xl border border-zinc-200 bg-stone-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              {steps.map((step, idx) => {
                const isError = step.status === 'error';
                const title =
                  typeof step === 'string'
                    ? step
                    : step.title || step.name || `Step ${idx + 1}`;
                const detail = typeof step === 'object' ? step.detail || step.output : '';

                return (
                  <div key={idx} className="flex items-start gap-2.5 text-xs">
                    {isError ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-800 dark:text-zinc-200">{title}</p>
                      {detail && (
                        <p className="mt-0.5 break-words text-zinc-500 dark:text-zinc-400">
                          {detail}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {sources.length > 0 && (
                <div className="border-t border-zinc-200 pt-2 dark:border-zinc-800">
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    Sources
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {sources.map((src, idx) => {
                      const label = src.title || src.url || `Source ${idx + 1}`;
                      const isExternal = src.url && /^https?:\/\//.test(src.url);
                      return isExternal ? (
                        <a
                          key={idx}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-700 transition hover:border-amber-500/40 hover:text-amber-600 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:text-amber-400"
                        >
                          <span className="max-w-[200px] truncate">{label}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-600 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-400"
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
