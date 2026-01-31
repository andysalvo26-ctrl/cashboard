'use client';

import { ReactNode } from 'react';
import LeftRail from './LeftRail';

interface V4LayoutProps {
  children: ReactNode;
}

export default function V4Layout({ children }: V4LayoutProps) {
  return (
    <div className="flex h-screen bg-zinc-50 dark:bg-black">
      {/* Left Rail */}
      <LeftRail />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}
