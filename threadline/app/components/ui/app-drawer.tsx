'use client';

import { ReactNode, useEffect } from 'react';
import { useEscapeKey } from '@/app/hooks/use-escape-key';
import { useFocusTrap } from '@/app/hooks/use-focus-trap';
import { MOTION } from '@/lib/motion';

interface AppDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  width?: 'sm' | 'md' | 'lg';
}

/**
 * Unified drawer component (right-side slide-in)
 * Consistent animations, backdrop, ESC close, focus trap
 */
export function AppDrawer({
  isOpen,
  onClose,
  children,
  title,
  width = 'md',
}: AppDrawerProps) {
  const focusTrapRef = useFocusTrap(isOpen);
  useEscapeKey(onClose, isOpen);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 dark:bg-black/70"
        style={{
          opacity: isOpen ? 1 : 0,
          transition: `opacity ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}`,
        }}
      />

      {/* Drawer */}
      <div
        ref={focusTrapRef}
        className={`relative bg-white dark:bg-zinc-900 w-full ${widthClasses[width]} h-full shadow-xl flex flex-col`}
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: isOpen ? 'translateX(0)' : MOTION.translate.drawer,
          transition: `transform ${MOTION.duration.normal}ms ${MOTION.easing.easeOut}`,
        }}
      >
        {title && (
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-black dark:text-zinc-50">
                {title}
              </h2>
              <button
                onClick={onClose}
                className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 transition-colors"
                aria-label="Close"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
