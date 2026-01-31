'use client';

import { useEffect } from 'react';
import { PageDraft } from '@/lib/ai/openai';
import { Block } from '@/lib/artifacts';

interface Proposal {
  id: string;
  group: string;
  content: string;
  sourceThreadId: string;
}

interface CommitDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  onTitleChange: (title: string) => void;
  pageDraft: PageDraft | null;
  blocks: Block[];
  proposals?: Proposal[];
  selectedSections: Set<number>;
  selectedBlockIds: Set<string>;
  selectedProposalIds?: Set<string>;
  onCreate: () => void;
  loading: boolean;
  titleSuggesting?: boolean;
}

export function CommitDrawer({
  isOpen,
  onClose,
  title,
  onTitleChange,
  pageDraft,
  blocks,
  proposals = [],
  selectedSections,
  selectedBlockIds,
  selectedProposalIds = new Set(),
  onCreate,
  loading,
  titleSuggesting = false,
}: CommitDrawerProps) {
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

  const selectedSectionsCount = pageDraft ? selectedSections.size : 0;
  const selectedBlocksCount = blocks.length > 0 ? selectedBlockIds.size : 0;
  const selectedProposalsCount = proposals.length > 0 ? selectedProposalIds.size : 0;
  const hasSelection = selectedSectionsCount > 0 || selectedBlocksCount > 0 || selectedProposalsCount > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div
        className="bg-white dark:bg-zinc-900 w-full max-w-md h-full shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50">
              Create Page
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
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block font-semibold text-black dark:text-zinc-50">
                Title *
              </label>
              {title && !titleSuggesting && (
                <button
                  onClick={() => {
                    // Reset title - parent will regenerate via LLM
                    onTitleChange('');
                  }}
                  className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 transition-colors"
                  type="button"
                  title="Reset to auto-generated title"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder={titleSuggesting ? "Generating title..." : "Page title"}
                maxLength={42}
                disabled={titleSuggesting}
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white disabled:opacity-50 disabled:cursor-wait"
                autoFocus
              />
              {titleSuggesting && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <svg className="animate-spin h-4 w-4 text-zinc-400" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                </div>
              )}
            </div>
            {title.length > 0 && !titleSuggesting && (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {title.length}/42 characters
              </p>
            )}
          </div>

          <div>
            <h3 className="font-semibold mb-3 text-black dark:text-zinc-50">
              Included ({pageDraft ? selectedSectionsCount : blocks.length > 0 ? selectedBlocksCount : selectedProposalsCount})
            </h3>
            <div className="space-y-3">
              {pageDraft ? (
                pageDraft.sections
                  .map((section, idx) => ({ section, idx }))
                  .filter(({ idx }) => selectedSections.has(idx))
                  .map(({ section, idx }) => (
                    <div key={idx} className="p-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg">
                      <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        {section.heading}
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400">
                        {section.paragraphs.length} paragraph{section.paragraphs.length !== 1 ? 's' : ''}
                        {section.bullets && section.bullets.length > 0 && `, ${section.bullets.length} bullet${section.bullets.length !== 1 ? 's' : ''}`}
                      </div>
                    </div>
                  ))
              ) : blocks.length > 0 ? (
                blocks
                  .filter(b => selectedBlockIds.has(b.id))
                  .map((block) => (
                    <div key={block.id} className="p-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg">
                      <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        {block.type === 'heading' ? 'Heading' : block.type === 'bullets' ? 'Bullets' : 'Paragraph'}
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {typeof block.content === 'string' ? block.content : block.content.join(', ')}
                      </div>
                    </div>
                  ))
              ) : proposals.length > 0 ? (
                proposals
                  .filter(p => selectedProposalIds.has(p.id))
                  .map((proposal) => (
                    <div key={proposal.id} className="p-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg">
                      <div className="text-xs text-zinc-500 dark:text-zinc-500 mb-1">
                        {proposal.group}
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {proposal.content}
                      </div>
                    </div>
                  ))
              ) : null}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-zinc-200 dark:border-zinc-800 flex-shrink-0">
          <button
            data-testid="commit-page-button"
            onClick={onCreate}
            disabled={!title.trim() || !hasSelection || loading}
            className="w-full px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center gap-2"
          >
            {loading && (
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            )}
            {loading ? 'Creating...' : 'Create Page'}
          </button>
        </div>
      </div>
    </div>
  );
}
