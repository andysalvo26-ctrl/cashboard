'use client';

import { useState, useRef, DragEvent } from 'react';

interface Page {
  id: string;
  title: string;
}

interface PromptInputProps {
  onSend: (prompt: string, attachedPageIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  pages?: Page[]; // Available pages for drag-and-drop
}

export default function PromptInput({ 
  onSend, 
  placeholder = 'Type your message...',
  disabled = false,
  pages = []
}: PromptInputProps) {
  const [prompt, setPrompt] = useState('');
  const [attachedPages, setAttachedPages] = useState<Page[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const pageId = e.dataTransfer.getData('text/plain');
    if (pageId && pageId.startsWith('page:')) {
      const id = pageId.replace('page:', '');
      const page = pages.find(p => p.id === id);
      if (page && !attachedPages.find(p => p.id === id)) {
        setAttachedPages([...attachedPages, page]);
      }
    }
  };

  const handleRemovePage = (pageId: string) => {
    setAttachedPages(attachedPages.filter(p => p.id !== pageId));
  };

  const handleAttachPage = (page: Page) => {
    if (!attachedPages.find(p => p.id === page.id)) {
      setAttachedPages([...attachedPages, page]);
    }
    setShowAttachMenu(false);
  };

  const handleSend = () => {
    if (!prompt.trim() && attachedPages.length === 0) return;
    
    const promptText = prompt.trim();
    const pageIds = attachedPages.map(p => p.id);
    
    // Clear before sending
    setPrompt('');
    setAttachedPages([]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    
    onSend(promptText, pageIds);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="w-full">
      {/* Attached Pages Chips */}
      {attachedPages.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {attachedPages.map((page) => (
            <div
              key={page.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700"
            >
              <span>{page.title}</span>
              <button
                onClick={() => handleRemovePage(page.id)}
                className="text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-100"
                aria-label="Remove"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input Area with Drop Zone */}
      <div
        ref={dropZoneRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex gap-2 ${
          isDragging ? 'ring-2 ring-black dark:ring-white ring-offset-2' : ''
        }`}
      >
        <div className="flex-1 relative">
          <textarea
            data-testid="message-input"
            ref={inputRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isDragging ? 'Drop Page here...' : placeholder}
            disabled={disabled}
            className="w-full px-4 py-3 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
            rows={1}
          />
          {isDragging && (
            <div className="absolute inset-0 bg-black/5 dark:bg-white/5 rounded-lg border-2 border-dashed border-black dark:border-white flex items-center justify-center pointer-events-none">
              <span className="text-sm font-medium text-black dark:text-zinc-50">Drop Page here</span>
            </div>
          )}
        </div>

        {/* Attach Button (fallback for mobile) */}
        {pages.length > 0 && (
          <div className="relative">
            <button
              data-testid="attach-page-button"
              onClick={() => setShowAttachMenu(!showAttachMenu)}
              className="px-3 py-3 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-zinc-600 dark:text-zinc-400"
              aria-label="Attach Page"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
            </button>

            {/* Attach Menu */}
            {showAttachMenu && (
              <div className="absolute bottom-full right-0 mb-2 w-64 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-lg max-h-64 overflow-y-auto z-10">
                <div className="p-2">
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-500 uppercase mb-2 px-2">
                    Attach Page
                  </div>
                  {pages.length === 0 ? (
                    <div className="px-2 py-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                      No pages available
                    </div>
                  ) : (
                    pages
                      .filter(page => !attachedPages.find(p => p.id === page.id))
                      .map((page) => (
                        <button
                          key={page.id}
                          onClick={() => handleAttachPage(page)}
                          className="w-full text-left px-3 py-2 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm text-black dark:text-zinc-50"
                        >
                          {page.title}
                        </button>
                      ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          data-testid="send-button"
          onClick={handleSend}
          disabled={disabled || (!prompt.trim() && attachedPages.length === 0)}
          className="px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed font-medium"
        >
          Send
        </button>
      </div>
    </div>
  );
}
