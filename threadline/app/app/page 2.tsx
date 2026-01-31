'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AppRedirect() {
  const router = useRouter();
  
  useEffect(() => {
    router.replace('/');
  }, [router]);

  return (
    <div className="flex-1 flex items-center justify-center bg-zinc-50 dark:bg-black">
      <div className="text-black dark:text-zinc-50">Redirecting...</div>
    </div>
  );
}
