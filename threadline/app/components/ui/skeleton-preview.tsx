'use client';

/**
 * Skeleton loading state for preview generation
 */
export function SkeletonPreview() {
  return (
    <div className="max-w-3xl mx-auto px-8 py-12 space-y-8 animate-pulse">
      {/* Title skeleton */}
      <div className="h-8 bg-zinc-200 dark:bg-zinc-700 rounded-lg w-3/4"></div>
      
      {/* One-liner skeleton */}
      <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-full"></div>
      <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-5/6"></div>
      
      {/* Sections skeleton */}
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-4">
          <div className="h-6 bg-zinc-200 dark:bg-zinc-700 rounded w-1/3"></div>
          <div className="space-y-2">
            <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-full"></div>
            <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-full"></div>
            <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-4/5"></div>
          </div>
        </div>
      ))}
      
      {/* Highlights skeleton */}
      <div className="space-y-2">
        <div className="h-5 bg-zinc-200 dark:bg-zinc-700 rounded w-1/4"></div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-full"></div>
        ))}
      </div>
    </div>
  );
}
