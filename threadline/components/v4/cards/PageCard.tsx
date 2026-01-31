'use client';

import Link from 'next/link';

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

interface PageCardProps {
  page: Page;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function PageCard({ page }: PageCardProps) {
  return (
    <Link
      href={`/v4/p/${page.id}`}
      className="block p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white hover:shadow-sm transition-all"
    >
      <div className="text-sm font-semibold text-black dark:text-zinc-50 truncate mb-1">
        {page.title}
      </div>
      <div className="text-xs text-zinc-500 dark:text-zinc-500">
        {formatDate(page.updatedAt)}
      </div>
    </Link>
  );
}
