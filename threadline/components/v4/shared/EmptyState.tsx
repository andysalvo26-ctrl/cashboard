'use client';

import { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export default function EmptyState({ title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`text-center py-12 ${className}`}>
      <h3 className="text-sm font-medium text-black dark:text-zinc-50 mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">{description}</p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
