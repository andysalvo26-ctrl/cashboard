'use client';

import Link from 'next/link';

interface Citation {
  id: string;
  threadId: string;
  threadTitle?: string;
  messageId?: string;
}

interface MarkdownRendererProps {
  markdown: string;
  citations: Citation[];
}

export function MarkdownRenderer({ markdown, citations }: MarkdownRendererProps) {
  // Parse markdown and render with citations
  // Simple parser for: headings (##), lists (-), citations ([1])
  
  const citationMap = new Map<string, Citation>();
  citations.forEach(cit => {
    citationMap.set(cit.id, cit);
  });

  const lines = markdown.split('\n');
  const elements: JSX.Element[] = [];
  let currentList: string[] = [];
  let listKey = 0;

  const flushList = () => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`list-${listKey++}`} className="space-y-3 list-disc pl-6 my-4">
          {currentList.map((item, idx) => {
            // Parse citation references like [1] or [1][2]
            const citationMatches = item.match(/\[(\d+)\]/g);
            const citationIds: string[] = [];
            let content = item;
            
            if (citationMatches) {
              citationMatches.forEach(match => {
                const id = match.replace(/[\[\]]/g, '');
                citationIds.push(id);
                // Replace [1] with clickable citation link
                content = content.replace(match, '');
              });
            }
            
            content = content.trim();
            
            return (
              <li key={idx} className="mb-2">
                <span className="text-base leading-7 text-black dark:text-zinc-50">
                  {content}
                </span>
                {citationIds.length > 0 && (
                  <span className="ml-2">
                    {citationIds.map((id, i) => {
                      const citation = citationMap.get(id);
                      if (!citation) return null;
                      return (
                        <Link
                          key={i}
                          href={`/threads/${citation.threadId}`}
                          className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 underline decoration-zinc-300 dark:decoration-zinc-700 hover:decoration-zinc-500 dark:hover:decoration-zinc-500 transition-colors ml-1"
                          title={citation.threadTitle || `Thread ${citation.threadId.substring(0, 8)}`}
                        >
                          [{id}]
                        </Link>
                      );
                    })}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      );
      currentList = [];
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    
    // Heading (##)
    if (trimmed.startsWith('## ')) {
      flushList();
      const headingText = trimmed.substring(3).trim();
      elements.push(
        <h2 
          key={`heading-${idx}`} 
          className="text-2xl font-semibold mb-6 mt-8 first:mt-0 text-black dark:text-zinc-50 pb-2 border-b border-zinc-200 dark:border-zinc-800"
        >
          {headingText}
        </h2>
      );
    }
    // List item (-)
    else if (trimmed.startsWith('- ')) {
      const itemText = trimmed.substring(2).trim();
      currentList.push(itemText);
    }
    // Empty line
    else if (trimmed === '') {
      flushList();
    }
    // Regular paragraph
    else if (trimmed.length > 0) {
      flushList();
      elements.push(
        <p key={`para-${idx}`} className="text-base leading-7 text-black dark:text-zinc-50 mb-4">
          {trimmed}
        </p>
      );
    }
  });

  flushList();

  // Add citations footer
  if (citations.length > 0) {
    elements.push(
      <div key="citations-footer" className="mt-12 pt-8 border-t border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold mb-4 text-black dark:text-zinc-50">Sources</h3>
        <div className="space-y-2">
          {citations.map(citation => (
            <div key={citation.id} className="text-sm text-zinc-600 dark:text-zinc-400">
              <span className="font-medium">[{citation.id}]</span>{' '}
              <Link
                href={`/threads/${citation.threadId}`}
                className="underline decoration-zinc-300 dark:decoration-zinc-700 hover:decoration-zinc-500 dark:hover:decoration-zinc-500 transition-colors"
              >
                {citation.threadTitle || `Thread ${citation.threadId.substring(0, 8)}`}
              </Link>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return <div className="prose prose-lg dark:prose-invert max-w-none">{elements}</div>;
}
