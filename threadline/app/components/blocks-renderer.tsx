'use client';

import Link from 'next/link';
import { Block } from '@/lib/artifacts';

interface BlocksRendererProps {
  blocks: Block[];
  selectedBlockIds?: Set<string>;
  onToggleBlock?: (blockId: string) => void;
  showToggles?: boolean;
  threadTitles?: Map<string, string>;
}

export function BlocksRenderer({ 
  blocks, 
  selectedBlockIds, 
  onToggleBlock,
  showToggles = false,
  threadTitles = new Map()
}: BlocksRendererProps) {
  const isSelected = (blockId: string) => !selectedBlockIds || selectedBlockIds.has(blockId);

  const renderBlock = (block: Block) => {
    const selected = isSelected(block.id);
    
    return (
      <div key={block.id} className={`mb-6 ${!selected && showToggles ? 'opacity-50' : ''}`}>
        <div className="flex items-start gap-3">
          {showToggles && onToggleBlock && (
            <button
              onClick={() => onToggleBlock(block.id)}
              className={`mt-1.5 flex-shrink-0 w-5 h-5 rounded border-2 transition-all ${
                selected
                  ? 'bg-black dark:bg-white border-black dark:border-white'
                  : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500'
              }`}
              aria-label={selected ? 'Exclude' : 'Include'}
            >
              {selected && (
                <svg className="w-full h-full text-white dark:text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          )}
          
          <div className="flex-1 min-w-0">
            {block.type === 'heading' && (
              <h2 className="text-2xl font-semibold mb-6 text-black dark:text-zinc-50 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                {typeof block.content === 'string' ? block.content : block.content[0]}
              </h2>
            )}
            
            {block.type === 'paragraph' && (
              <p className="text-base leading-7 text-black dark:text-zinc-50 mb-2 whitespace-pre-wrap">
                {typeof block.content === 'string' ? block.content : block.content.join(' ')}
              </p>
            )}
            
            {block.type === 'bullets' && (
              <ul className="space-y-3 list-disc pl-6 my-0">
                {(Array.isArray(block.content) ? block.content : [block.content]).map((item, idx) => (
                  <li key={idx} className="mb-2">
                    <span className="text-base leading-7 text-black dark:text-zinc-50">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            
            {block.type === 'quote' && (
              <blockquote className="border-l-4 border-zinc-300 dark:border-zinc-700 pl-4 italic text-base leading-7 text-black dark:text-zinc-50">
                {typeof block.content === 'string' ? block.content : block.content[0]}
              </blockquote>
            )}
            
            {/* Citations */}
            {block.citations && block.citations.length > 0 && (
              <div className={`text-xs text-zinc-500 dark:text-zinc-500 mt-2 flex items-center gap-1.5 flex-wrap ${!selected && showToggles ? 'opacity-40' : ''}`}>
                <span className="text-zinc-400 dark:text-zinc-600">—</span>
                <span>From</span>
                {block.citations.map((citation, idx) => (
                  <span key={idx} className="flex items-center gap-1">
                    <Link
                      href={`/threads/${citation.threadId}?message=${citation.messageId}`}
                      className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 underline decoration-zinc-300 dark:decoration-zinc-700 hover:decoration-zinc-500 dark:hover:decoration-zinc-500 transition-colors"
                    >
                      {threadTitles.get(citation.threadId) || `Thread ${citation.threadId.substring(0, 8)}`}
                    </Link>
                    {idx < block.citations.length - 1 && <span className="text-zinc-400 dark:text-zinc-600">,</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <article className="prose prose-lg dark:prose-invert max-w-none">
      {blocks.map(block => renderBlock(block))}
    </article>
  );
}
