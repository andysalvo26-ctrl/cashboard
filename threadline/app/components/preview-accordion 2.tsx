'use client';

import { useState } from 'react';
import { PageDraft } from '@/lib/ai/openai';

interface PreviewAccordionProps {
  pageDraft: PageDraft;
  selectedSections: Set<number>;
  onToggleSection: (index: number) => void;
}

export function PreviewAccordion({
  pageDraft,
  selectedSections,
  onToggleSection,
}: PreviewAccordionProps) {
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set()); // Collapsed by default
  const [expandedParagraphs, setExpandedParagraphs] = useState<Map<number, boolean>>(new Map()); // Track which sections show all paragraphs

  const toggleExpand = (idx: number) => {
    const newSet = new Set(expandedSections);
    if (newSet.has(idx)) {
      newSet.delete(idx);
    } else {
      newSet.add(idx);
    }
    setExpandedSections(newSet);
  };

  const getExcerpt = (section: { paragraphs?: string[]; bullets?: string[] }) => {
    if (section.paragraphs && section.paragraphs.length > 0) {
      return section.paragraphs[0].substring(0, 120) + (section.paragraphs[0].length > 120 ? '...' : '');
    }
    if (section.bullets && section.bullets.length > 0) {
      return section.bullets[0].substring(0, 120) + (section.bullets[0].length > 120 ? '...' : '');
    }
    return '';
  };

  const toggleShowMore = (sectionIdx: number) => {
    const newMap = new Map(expandedParagraphs);
    newMap.set(sectionIdx, !newMap.get(sectionIdx));
    setExpandedParagraphs(newMap);
  };

  const expandAll = () => {
    setExpandedSections(new Set(pageDraft.sections.map((_, idx) => idx)));
  };

  const collapseAll = () => {
    setExpandedSections(new Set());
  };

  return (
    <div className="space-y-2">
      {pageDraft.sections.map((section, sectionIdx) => {
        const isSelected = selectedSections.has(sectionIdx);
        const isExpanded = expandedSections.has(sectionIdx);
        const excerpt = getExcerpt(section);

        return (
          <div
            key={sectionIdx}
            className={`border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden transition-all ${
              isSelected ? 'bg-white dark:bg-zinc-900' : 'bg-zinc-50 dark:bg-zinc-950 opacity-60'
            }`}
          >
            {/* Accordion Header */}
            <div className="p-4 flex items-start gap-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors" onClick={() => toggleExpand(sectionIdx)}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSection(sectionIdx);
                }}
                className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded border-2 transition-all ${
                  isSelected
                    ? 'bg-black dark:bg-white border-black dark:border-white'
                    : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500'
                }`}
                aria-label={isSelected ? 'Exclude section' : 'Include section'}
              >
                {isSelected && (
                  <svg className="w-full h-full text-white dark:text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-black dark:text-zinc-50">
                    {section.heading}
                  </h3>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpand(sectionIdx);
                    }}
                    className="text-zinc-500 dark:text-zinc-500 hover:text-black dark:hover:text-zinc-50 flex-shrink-0"
                  >
                    <svg
                      className={`w-5 h-5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
                {excerpt && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-1">
                    {excerpt}
                  </p>
                )}
              </div>
            </div>

            {/* Accordion Content */}
            {isExpanded && (() => {
              const showAllParagraphs = expandedParagraphs.get(sectionIdx) || false;
              return (
                <div className="px-4 pb-4 pt-0 border-t border-zinc-200 dark:border-zinc-800 mt-2 pt-4">
                  {/* Paragraphs (max 2 visible, then "Show more") */}
                  {section.paragraphs && section.paragraphs.length > 0 && (
                    <div className="space-y-3 mb-4">
                      {(showAllParagraphs ? section.paragraphs : section.paragraphs.slice(0, 2)).map((para, paraIdx) => (
                        <p key={paraIdx} className="text-sm leading-6 text-black dark:text-zinc-50">
                          {para}
                        </p>
                      ))}
                      {section.paragraphs.length > 2 && (
                        <button
                          onClick={() => toggleShowMore(sectionIdx)}
                          className="text-sm text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 underline"
                        >
                          {showAllParagraphs ? 'Show less' : `Show ${section.paragraphs.length - 2} more paragraph${section.paragraphs.length - 2 !== 1 ? 's' : ''}`}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Bullets */}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2 list-disc pl-6 mb-4">
                      {section.bullets.map((bullet, bulletIdx) => (
                        <li key={bulletIdx} className="text-sm leading-6 text-black dark:text-zinc-50">
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })}

      {/* Expand All / Collapse All */}
      {pageDraft.sections.length > 0 && (
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 mt-4">
          <button
            onClick={expandAll}
            className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50"
          >
            Expand all
          </button>
          <span className="text-zinc-400 dark:text-zinc-600">•</span>
          <button
            onClick={collapseAll}
            className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50"
          >
            Collapse all
          </button>
        </div>
      )}
    </div>
  );
}
