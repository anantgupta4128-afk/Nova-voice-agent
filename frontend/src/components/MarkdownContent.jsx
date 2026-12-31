import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-900 text-zinc-100 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/90 px-3.5 py-2 text-xs text-zinc-400">
        <span className="font-mono uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="custom-scrollbar overflow-x-auto p-3.5 text-[13px] leading-relaxed">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text, keyPrefix) {
  // Tokenize inline code, bold, italic, and markdown links safely
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={key}
          className="rounded-md bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[0.86em] text-amber-800 dark:bg-zinc-800 dark:text-amber-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={key} className="font-semibold text-zinc-900 dark:text-zinc-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-amber-600 underline decoration-amber-500/40 underline-offset-2 transition hover:text-amber-500 dark:text-amber-400 dark:hover:text-amber-300"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

function renderTextBlock(block, blockKey) {
  const lines = block.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `${blockKey}-h-${i}`);
      const cls =
        level === 1
          ? 'mt-4 mb-1.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50'
          : level === 2
            ? 'mt-3.5 mb-1 text-base font-semibold text-zinc-900 dark:text-zinc-50'
            : 'mt-3 mb-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100';
      elements.push(
        <div key={`${blockKey}-h-${i}`} className={cls}>
          {content}
        </div>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trimStart().startsWith('> ')) {
        quoteLines.push(lines[i].trimStart().slice(2));
        i += 1;
      }
      elements.push(
        <blockquote
          key={`${blockKey}-q-${i}`}
          className="my-2 border-l-2 border-amber-500/60 bg-amber-500/5 py-1.5 pl-3 pr-2 text-zinc-700 italic dark:text-zinc-300"
        >
          {quoteLines.map((q, qi) => (
            <p key={qi} className={qi > 0 ? 'mt-1' : ''}>
              {renderInline(q, `${blockKey}-q-${i}-${qi}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul key={`${blockKey}-ul-${i}`} className="my-2 ml-4 list-disc space-y-1 marker:text-amber-500">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `${blockKey}-ul-${i}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol key={`${blockKey}-ol-${i}`} className="my-2 ml-5 list-decimal space-y-1 marker:font-medium marker:text-amber-600 dark:marker:text-amber-400">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `${blockKey}-ol-${i}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith('> ') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    elements.push(
      <p key={`${blockKey}-p-${i}`} className="my-1.5 leading-relaxed">
        {paraLines.map((pl, pi) => (
          <span key={pi}>
            {pi > 0 && <br />}
            {renderInline(pl, `${blockKey}-p-${i}-${pi}`)}
          </span>
        ))}
      </p>
    );
  }

  return elements;
}

export default function MarkdownContent({ content }) {
  if (!content) return null;

  // Split by fenced code blocks
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-1 text-[14.5px] text-zinc-800 dark:text-zinc-200">
      {segments.map((segment, index) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language =
            firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline >= 0 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner.trim();
          return <CodeBlock key={`code-${index}`} language={language} code={code} />;
        }
        return <div key={`txt-${index}`}>{renderTextBlock(segment, `blk-${index}`)}</div>;
      })}
    </div>
  );
}
