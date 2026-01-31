'use client';

import { ReactNode } from 'react';
import V4Layout from '@/components/v4/layout/V4Layout';

export default function Layout({ children }: { children: ReactNode }) {
  return <V4Layout>{children}</V4Layout>;
}
