'use client';

import { ReactNode } from 'react';
import DashboardLeftRail from '../dashboard/DashboardLeftRail';

interface ChatLayoutProps {
  children: ReactNode;
}

/**
 * Chat Layout - Uses the unified DashboardLeftRail
 * for consistent navigation across all surfaces
 */
export default function ChatLayout({ children }: ChatLayoutProps) {
  return (
    <div 
      className="flex h-screen overflow-hidden"
      style={{ background: 'var(--bg)' }}
    >
      <DashboardLeftRail />
      <main className="flex-1 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}
