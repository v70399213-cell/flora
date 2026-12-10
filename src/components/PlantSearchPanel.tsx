import { FormEvent, Fragment, ReactNode, useState } from 'react';
import { ArrowUpRight, Loader2, Search, X } from 'lucide-react';
import type { PlantSearchResult } from '../types';

const SUGGESTED_QUERIES = [
  'Why are my Monstera leaves turning yellow?',
  'How to treat powdery mildew on garden roses?',
  'Best soil and watering schedule for snake plant',
];

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#132A1E]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#1F3A2B]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedAnswer({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      blocks.push(
        <ol key={`${keyPrefix}-ol`} className="space-y-2 pl-5 list-decimal text-[#1F3A2B]">
          {listItems.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`${keyPrefix}-ul`} className="space-y-2 text-[#1F3A2B]">
          {listItems.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5 leading-relaxed">
              <span
                aria-hidden="true"
                className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#15803D]"
              />
              <span>{renderInlineFormatting(item)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${index}`);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listOrdered) {
        flushList(`switch-${index}`);
      }
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) {
        flushList(`switch-${index}`);
      }
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(`pre-${index}`);

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${index}`}
          className="font-display text-lg font-semibold text-[#132A1E] pt-2"
        >
          {renderInlineFormatting(headingMatch[1])}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="text-[#1F3A2B] leading-relaxed">
        {renderInlineFormatting(line)}
      </p>
    );
  });

  flushList('end');

  return <div className="space-y-3 text-base sm:text-[17px]">{blocks}</div>;
}

interface PlantSearchPanelProps {
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function PlantSearchPanel({ inputRef }: PlantSearchPanelProps) {
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<PlantSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runSearch(searchText: string) {
    const trimmed = searchText.trim();
    if (!trimmed) {
      setError('Please type a plant question or topic to search.');
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const response = await fetch('/api/search-plant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not complete search.');
      }

      setResult({
        answer: data.answer,
        sources: Array.isArray(data.sources) ? data.sources : [],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to search right now. Please try again.'
      );
    } finally {
      setIsSearching(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(query);
  }

  function handleSuggestionClick(suggestion: string) {
    setQuery(suggestion);
    runSearch(suggestion);
  }

  function handleClear() {
    setQuery('');
    setResult(null);
    setError(null);
  }

  return (
    <section
      id="plant-search"
      aria-label="Plant search"
      className="rounded-3xl border border-[#DCE8DF] bg-white shadow-sm overflow-hidden"
    >
      <div className="p-6 sm:p-7 border-b border-[#E4EFE6] bg-[#FAFDF9]">
        <h2 className="font-display text-2xl font-semibold text-[#132A1E]">
          Ask About Any Plant
        </h2>
        <p className="mt-1.5 text-base text-[#476252]">
          Search species care, pests, watering, or symptoms with Gemini Search.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 h-5 w-5 text-[#476252]"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. How to cure brown spots on tomato leaves?"
              aria-label="Search plant question"
              className="w-full min-h-[50px] rounded-2xl border border-[#CFE0D4] bg-white pl-12 pr-11 py-3 text-base text-[#132A1E] placeholder:text-[#6E8677] focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20"
            />
            {query && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="absolute right-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[#476252] hover:bg-[#F1F7F2] hover:text-[#132A1E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3 text-base font-semibold text-white hover:bg-[#166534] disabled:bg-[#94B5A0] disabled:cursor-not-allowed active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
          >
            {isSearching ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="h-5 w-5" />
                Search Plant Guide
              </>
            )}
          </button>
        </form>
      </div>

      <div className="p-6 sm:p-7">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm sm:text-base text-[#991B1B]"
          >
            {error}
          </div>
        )}

        {isSearching && (
          <div className="py-8 text-center space-y-3">
            <Loader2 className="h-7 w-7 animate-spin text-[#15803D] mx-auto" />
            <p className="text-base text-[#476252]">
              Looking up verified botanical guidance...
            </p>
          </div>
        )}

        {!isSearching && result && (
          <div className="space-y-5">
            <FormattedAnswer text={result.answer} />

            {result.sources.length > 0 && (
              <div className="pt-4 border-t border-[#E4EFE6]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#476252] mb-2.5">
                  Sources
                </p>
                <ul className="space-y-2">
                  {result.sources.map((src, idx) => (
                    <li key={idx}>
                      <a
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] hover:text-[#166534] hover:underline break-words"
                      >
                        <span>{src.title}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {!isSearching && !result && !error && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#476252]">
              Popular Questions
            </p>
            <div className="space-y-2">
              {SUGGESTED_QUERIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSuggestionClick(q)}
                  className="w-full min-h-[44px] text-left rounded-2xl border border-[#E4EFE6] bg-[#FAFDF9] px-4 py-3 text-sm sm:text-base text-[#1F3A2B] hover:bg-[#EEF6F0] hover:border-[#CFE0D4] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
