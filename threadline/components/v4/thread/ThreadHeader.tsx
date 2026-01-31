'use client';

import Link from 'next/link';

interface Page {
  id: string;
  title: string;
}

interface ThreadHeaderProps {
  title: string;
  attachedPages?: Page[];
}

export default function ThreadHeader({ title, attachedPages = [] }: ThreadHeaderProps) {
  return (
    <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-4">
      <h1 className="text-lg font-semibold text-black dark:text-zinc-50 mb-2">
        {title}
      </h1>
      {attachedPages.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachedPages.map((page) => (
            <Link
              key={page.id}
              href={`/v4/p/${page.id}`}
              className="px-2 py-1 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
            >
              {page.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
