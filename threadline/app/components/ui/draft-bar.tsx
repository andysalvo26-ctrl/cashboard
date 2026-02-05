'use client';

import { MOTION } from '@/lib/motion';

interface DraftBarProps {
  isVisible: boolean;
  onSave?: () => void;
  saving?: boolean;
  saved?: boolean;
}

/**
 * Draft status bar at top of canvas
 * Shows "Draft • Not saved" or "Saved" state
 */
export function DraftBar({ isVisible, onSave, saving = false, saved = false }: DraftBarProps) {
  if (!isVisible) return null;

  if (!isVisible) return null;

  return (
    <div
      className="sticky top-0 z-40 bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800 px-6 py-2 flex items-center justify-between"
      style={{
        transition: `opacity ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}, transform ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}`,
      }}
    >
      <div className="flex items-center gap-2 text-sm">
        {saved ? (
          <>
            <svg className="w-4 h-4 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-green-700 dark:text-green-300 font-medium">Saved</span>
          </>
        ) : (
          <>
            <span className="text-amber-700 dark:text-amber-300 font-medium">Draft</span>
            <span className="text-amber-600 dark:text-amber-400">•</span>
            <span className="text-amber-600 dark:text-amber-400">Not saved</span>
          </>
        )}
      </div>
      {onSave && !saved && (
        <button
          onClick={onSave}
          disabled={saving}
          className="px-3 py-1 text-xs font-medium bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded transition-colors"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      )}
    </div>
  );
}
