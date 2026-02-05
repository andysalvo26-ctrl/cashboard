'use client';

interface ThreadBundle {
  id: string;
  label: string;
  description: string;
  defaultPrompt: string;
  preselectedThreadIds: string[];
  topicChip?: string;
  // New LLM-driven fields
  kind?: 'create_page' | 'ask_followup' | 'extract_decisions' | 'make_checklist' | 'name_thesis';
  why?: string;
  actionLabel?: string;
  draftPrompt?: string;
  confidence?: number;
}

interface SuggestionCardProps {
  bundle: ThreadBundle;
  onClick: () => void;
}

export default function SuggestionCard({ bundle, onClick }: SuggestionCardProps) {
  // Use new fields if available, fallback to old fields
  const title = bundle.label;
  const why = bundle.why || bundle.description;
  const actionLabel = bundle.actionLabel || 'Create Page';
  const prompt = bundle.draftPrompt || bundle.defaultPrompt;

  return (
    <button
      onClick={onClick}
      className="w-full text-left p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white hover:shadow-sm transition-all"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-black dark:text-zinc-50 truncate mb-1">
            {title}
          </div>
          {bundle.kind && (
            <span className="inline-block px-2 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded mr-2">
              {bundle.kind.replace('_', ' ')}
            </span>
          )}
          {bundle.topicChip && bundle.topicChip !== 'Fallback' && (
            <span className="inline-block px-2 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded">
              {bundle.topicChip}
            </span>
          )}
        </div>
      </div>
      <div className="text-xs text-zinc-600 dark:text-zinc-400 mb-2 line-clamp-2">
        {why}
      </div>
      {prompt && (
        <div className="text-xs text-zinc-500 dark:text-zinc-500 italic mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 truncate">
          {prompt}
        </div>
      )}
      {bundle.actionLabel && (
        <div className="mt-2 text-xs font-medium text-black dark:text-zinc-50">
          {actionLabel} →
        </div>
      )}
    </button>
  );
}
