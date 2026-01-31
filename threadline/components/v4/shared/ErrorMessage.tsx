'use client';

import { ReactNode } from 'react';

interface ErrorMessageProps {
  children: ReactNode;
  onRetry?: () => void;
  className?: string;
}

export default function ErrorMessage({ children, onRetry, className = '' }: ErrorMessageProps) {
  return (
    <div className={`p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg ${className}`}>
      <div className="text-sm text-red-600 dark:text-red-400 mb-2">{children}</div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-xs text-red-600 dark:text-red-400 hover:underline"
        >
          Retry
        </button>
      )}
    </div>
  );
}
