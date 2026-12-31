import { motion } from 'framer-motion';
import { AudioLines, Clock, MessageCircle, Mic, Sparkles } from 'lucide-react';

const STARTERS = [
  {
    icon: Clock,
    title: 'What time is it right now?',
    description: 'Uses Nove’s live date & time tool and speaks the answer.',
    prompt: 'What is the current date and time right now?',
  },
  {
    icon: Sparkles,
    title: 'Give me a quick pep talk',
    description: 'Hear a short, warm spoken boost from Nove.',
    prompt: 'Give me a short 2-sentence pep talk to start my work session.',
  },
  {
    icon: MessageCircle,
    title: 'Explain quantum computing',
    description: 'Ask for a concise explanation built for listening.',
    prompt: 'Explain quantum computing simply in two short sentences.',
  },
  {
    icon: Mic,
    title: 'Practice a quick pitch',
    description: 'Use voice mode to rehearse ideas out loud.',
    prompt: 'Help me practice a 20-second intro pitch for my AI voice assistant.',
  },
];

export default function EmptyState({ user, onSelectPrompt, onOpenVoiceMode }) {
  const firstName = user?.name ? user.name.split(' ')[0] : '';

  return (
    <div className="flex h-full flex-col items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent text-amber-500 shadow-lg shadow-amber-500/10"
      >
        <AudioLines className="h-7 w-7" />
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="font-display text-center text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50"
      >
        {firstName ? `Hey ${firstName}, talk to ` : 'Talk naturally with '}
        <span className="bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
          Nove
        </span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="mt-2.5 max-w-md text-center text-sm leading-relaxed text-zinc-500 dark:text-zinc-400"
      >
        Speak hands-free, dictate into the composer, or type below. Nove responds with short, natural speech powered by your live backend.
      </motion.p>

      <motion.button
        type="button"
        onClick={onOpenVoiceMode}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.14 }}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400"
      >
        <Mic className="h-4 w-4" />
        <span>Start Voice Conversation</span>
      </motion.button>

      <div className="mt-8 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
        {STARTERS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.16 + idx * 0.05 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              className="group flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-200/90 bg-white/80 p-4 text-left shadow-sm transition hover:border-amber-500/40 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-amber-500/40 dark:hover:bg-zinc-900"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 transition group-hover:bg-amber-500/20 dark:text-amber-400">
                <Icon className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {item.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
