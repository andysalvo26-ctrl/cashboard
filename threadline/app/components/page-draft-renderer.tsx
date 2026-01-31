'use client';

import Link from 'next/link';
import { PageDraft } from '@/lib/ai/openai';

interface PageDraftRendererProps {
  draft: PageDraft;
  selectedSections?: Set<number>;
  onToggleSection?: (index: number) => void;
  showToggles?: boolean;
}

export function PageDraftRenderer({
  draft,
  selectedSections,
  onToggleSection,
  showToggles = false,
}: PageDraftRendererProps) {
  const isSectionSelected = (index: number) => !selectedSections || selectedSections.has(index);

  return (
    <article className="prose prose-lg dark:prose-invert max-w-none">
      {/* Title - Don't duplicate, already in header */}
      
      {/* One-liner - More authoritative, less italic */}
      <p className="text-xl text-zinc-700 dark:text-zinc-300 mb-10 leading-relaxed">
        {draft.one_liner}
      </p>

      {/* Highlights */}
      {draft.highlights && draft.highlights.length > 0 && (
        <div className="bg-zinc-50 dark:bg-zinc-900 border-l-4 border-black dark:border-white pl-4 py-3 mb-8">
          <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Highlights</div>
          <ul className="list-none space-y-1">
            {draft.highlights.map((highlight, idx) => (
              <li key={idx} className="text-sm text-black dark:text-zinc-50">
                <strong>{highlight}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sections */}
      {draft.sections.map((section, sectionIdx) => {
        const selected = isSectionSelected(sectionIdx);
        
        return (
          <div
            key={sectionIdx}
            className={`mb-8 ${!selected && showToggles ? 'opacity-50' : ''}`}
          >
            <div className="flex items-start gap-3">
              {showToggles && onToggleSection && (
                <button
                  onClick={() => onToggleSection(sectionIdx)}
                  className={`mt-1.5 flex-shrink-0 w-5 h-5 rounded border-2 transition-all ${
                    selected
                      ? 'bg-black dark:bg-white border-black dark:border-white'
                      : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500'
                  }`}
                  aria-label={selected ? 'Exclude section' : 'Include section'}
                >
                  {selected && (
                    <svg className="w-full h-full text-white dark:text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              )}
              
              <div className="flex-1 min-w-0">
                {/* Section Heading */}
                <h2 className="text-2xl font-semibold mb-4 text-black dark:text-zinc-50 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                  {section.heading}
                </h2>

                {/* Paragraphs */}
                {section.paragraphs && section.paragraphs.length > 0 && (
                  <div className="space-y-3 mb-4">
                    {section.paragraphs.map((para, paraIdx) => (
                      <p key={paraIdx} className="text-base leading-7 text-black dark:text-zinc-50">
                        {para}
                      </p>
                    ))}
                  </div>
                )}

                {/* Bullets */}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2 list-disc pl-6 mb-4">
                    {section.bullets.map((bullet, bulletIdx) => (
                      <li key={bulletIdx} className="text-base leading-7 text-black dark:text-zinc-50">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Citations - Subtle, secondary */}
                {draft.sources && draft.sources.length > 0 && (
                  <div className="text-xs text-zinc-400 dark:text-zinc-600 mt-3 flex items-center gap-1.5 flex-wrap">
                    <span>Referenced from</span>
                    {draft.sources
                      .filter(s => s.messageIds && s.messageIds.length > 0)
                      .slice(0, 2)
                      .map((source, sourceIdx) => (
                        <span key={sourceIdx} className="flex items-center gap-1">
                          <Link
                            href={`/threads/${source.threadId}${source.messageIds.length === 1 ? `?message=${source.messageIds[0]}` : ''}`}
                            className="text-zinc-500 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 underline decoration-zinc-300 dark:decoration-zinc-700 transition-colors"
                          >
                            source {sourceIdx + 1}
                          </Link>
                          {sourceIdx < Math.min(draft.sources.length, 2) - 1 && <span>,</span>}
                        </span>
                      ))}
                    {draft.sources.length > 2 && (
                      <span className="text-zinc-400 dark:text-zinc-600">+{draft.sources.length - 2} more</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* No suggested followups - Page is stable, not a draft */}
    </article>
  );
}
