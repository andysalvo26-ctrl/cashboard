'use client';

import { useEffect } from 'react';
import { PageDraft } from '@/lib/ai/openai';

interface SectionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  pageDraft: PageDraft;
  selectedSections: Set<number>;
  onToggleSection: (index: number) => void;
}

export function SectionsModal({
  isOpen,
  onClose,
  pageDraft,
  selectedSections,
  onToggleSection,
}: SectionsModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div
        className="bg-white dark:bg-zinc-900 rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50">
              All Sections ({pageDraft.sections.length})
            </h2>
            <button
              onClick={onClose}
              className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Select sections to include in your page. {selectedSections.size} selected.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-2">
            {pageDraft.sections.map((section, sectionIdx) => {
              const isSelected = selectedSections.has(sectionIdx);

              return (
                <label
                  key={sectionIdx}
                  className={`flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-white dark:bg-zinc-900 border-black dark:border-white'
                      : 'bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-750'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSection(sectionIdx)}
                    className="mr-3 w-5 h-5 rounded border-2 border-zinc-300 dark:border-zinc-700 text-black dark:text-white focus:ring-2 focus:ring-black dark:focus:ring-white"
                  />
                  <div className="flex-1">
                    <div className="font-semibold text-black dark:text-zinc-50">
                      {section.heading}
                    </div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                      {section.paragraphs.length} paragraph{section.paragraphs.length !== 1 ? 's' : ''}
                      {section.bullets && section.bullets.length > 0 && `, ${section.bullets.length} bullet${section.bullets.length !== 1 ? 's' : ''}`}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="p-6 border-t border-zinc-200 dark:border-zinc-800 flex-shrink-0 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
