'use client';

import { useState } from 'react';
import { PageDraft } from '@/lib/ai/openai';
import { SectionsModal } from './sections-modal';

interface PitchPreviewProps {
  pageDraft: PageDraft;
  selectedSections: Set<number>;
  onToggleSection?: (index: number) => void; // Optional - make it read-only by default
}

export function PitchPreview({
  pageDraft,
  selectedSections,
  onToggleSection,
}: PitchPreviewProps) {
  const [showSectionsModal, setShowSectionsModal] = useState(false);

  // Hard cap highlights to 5
  const displayHighlights = pageDraft.highlights.slice(0, 5);
  
  // Hard cap visible sections to 4
  const MAX_VISIBLE_SECTIONS = 4;
  const visibleSections = pageDraft.sections.slice(0, MAX_VISIBLE_SECTIONS);
  const hasMoreSections = pageDraft.sections.length > MAX_VISIBLE_SECTIONS;

  return (
    <div className="space-y-6">
      {/* Title - Larger, more prominent */}
      <h2 className="text-4xl font-semibold text-black dark:text-zinc-50 leading-tight">
        {pageDraft.title}
      </h2>

      {/* One-liner - More prominent */}
      <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
        {pageDraft.one_liner}
      </p>

      {/* Highlights (max 5) */}
      {displayHighlights.length > 0 && (
        <div className="bg-zinc-50 dark:bg-zinc-900 border-l-4 border-black dark:border-white pl-4 py-3">
          <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Highlights</div>
          <ul className="list-none space-y-1">
            {displayHighlights.map((highlight, idx) => (
              <li key={idx} className="text-sm text-black dark:text-zinc-50">
                <strong>{highlight}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sections List (max 4 visible) - Read-only, authoritative preview */}
      <div className="space-y-3">
        {visibleSections.map((section, idx) => {
          const sectionIdx = idx;
          const isSelected = selectedSections.has(sectionIdx);

          // Only show selected sections in authoritative preview
          if (!isSelected) return null;

          return (
            <div
              key={sectionIdx}
              className="border-l-2 border-black dark:border-white pl-4 py-2"
            >
              <h3 className="font-semibold text-black dark:text-zinc-50 mb-1">
                {section.heading}
              </h3>
              {section.paragraphs && section.paragraphs.length > 0 && (
                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                  {section.paragraphs[0]}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* View All Sections Button */}
      {hasMoreSections && (
        <button
          onClick={() => setShowSectionsModal(true)}
          className="w-full mt-3 px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-sm font-medium"
        >
          View all sections ({pageDraft.sections.length})
        </button>
      )}

      {/* Sections Modal */}
      <SectionsModal
        isOpen={showSectionsModal}
        onClose={() => setShowSectionsModal(false)}
        pageDraft={pageDraft}
        selectedSections={selectedSections}
        onToggleSection={onToggleSection}
      />
    </div>
  );
}
