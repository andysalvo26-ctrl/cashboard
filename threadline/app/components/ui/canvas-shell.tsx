'use client';

import { ReactNode } from 'react';

interface CanvasShellProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared canvas container for consistent layout
 * Provides max-width, padding, and background
 */
export function CanvasShell({ children, className = '' }: CanvasShellProps) {
  return (
    <div className={`flex-1 overflow-y-auto bg-zinc-50 dark:bg-black ${className}`}>
      <div className="max-w-4xl mx-auto px-6 py-8">
        {children}
      </div>
    </div>
  );
}
