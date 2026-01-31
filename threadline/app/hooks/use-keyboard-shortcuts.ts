'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface KeyboardShortcutsOptions {
  onNewChat?: () => void;
  onCreatePage?: () => void;
  onFocusSearch?: () => void;
  onClose?: () => void;
}

export function useKeyboardShortcuts(options: KeyboardShortcutsOptions) {
  const router = useRouter();
  const { onNewChat, onCreatePage, onFocusSearch, onClose } = options;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl+K: focus search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (onFocusSearch) {
          onFocusSearch();
        } else {
          // Default: focus first search input
          const searchInput = document.querySelector('input[type="text"][placeholder*="Search"]') as HTMLInputElement;
          if (searchInput) {
            searchInput.focus();
            searchInput.select();
          }
        }
        return;
      }

      // Cmd/Ctrl+N: new chat
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault();
        if (onNewChat) {
          onNewChat();
        } else {
          router.push('/threads/new');
        }
        return;
      }

      // Cmd/Ctrl+P: create page
      if ((e.metaKey || e.ctrlKey) && e.key === 'p') {
        e.preventDefault();
        if (onCreatePage) {
          onCreatePage();
        } else {
          router.push('/artifacts/new');
        }
        return;
      }

      // Esc: close drawers/modals
      if (e.key === 'Escape') {
        if (onClose) {
          onClose();
        } else {
          // Default: close any open modals/drawers
          const modals = document.querySelectorAll('[role="dialog"], .fixed.inset-0');
          modals.forEach(modal => {
            const closeButton = modal.querySelector('button[aria-label*="close" i], button[aria-label*="Close" i]');
            if (closeButton) {
              (closeButton as HTMLButtonElement).click();
            }
          });
        }
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router, onNewChat, onCreatePage, onFocusSearch, onClose]);
}
