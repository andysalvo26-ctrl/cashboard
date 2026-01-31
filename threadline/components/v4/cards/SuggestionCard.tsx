'use client';

interface ThreadBundle {
  id: string;
  label: string;
  description: string;
  defaultPrompt: string;
  preselectedThreadIds: string[];
  topicChip?: string;
}

interface SuggestionCardProps {
  bundle: ThreadBundle;
  onClick: () => void;
}

export default function SuggestionCard({ bundle, onClick }: SuggestionCardProps) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white hover:shadow-sm transition-all"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-black dark:text-zinc-50 truncate mb-1">
            {bundle.label}
          </div>
          {bundle.topicChip && bundle.topicChip !== 'Fallback' && (
            <span className="inline-block px-2 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded">
              {bundle.topicChip}
            </span>
          )}
        </div>
      </div>
      <div className="text-xs text-zinc-600 dark:text-zinc-400 mb-2 line-clamp-2">
        {bundle.description}
      </div>
      {bundle.defaultPrompt && (
        <div className="text-xs text-zinc-500 dark:text-zinc-500 italic mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 truncate">
          {bundle.defaultPrompt}
        </div>
      )}
    </button>
  );
}
