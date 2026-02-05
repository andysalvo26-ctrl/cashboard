'use client';

import { ReactNode } from 'react';
import DashboardLeftRail from './DashboardLeftRail';

interface DashboardLayoutProps {
  children: ReactNode;
}

/**
 * Dashboard Layout - Matches the chat layout but optimized for dashboard/pages views
 */
export default function DashboardLayout({ children }: DashboardLayoutProps) {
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
