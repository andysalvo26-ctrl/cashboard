'use client';

import { useState, useRef, useEffect } from 'react';
import Button from '@/components/v4/shared/Button';

interface ComposerProps {
  onSend: (content: string) => Promise<void>;
  disabled?: boolean;
  sending?: boolean;
}

export default function Composer({ onSend, disabled = false, sending = false }: ComposerProps) {
  const [input, setInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      // Auto-resize textarea
      textareaRef.current.style.height = 'auto';
      const newHeight = isFocused ? Math.min(textareaRef.current.scrollHeight, 120) : 40;
      textareaRef.current.style.height = `${newHeight}px`;
    }
  }, [input, isFocused]);

  const handleSend = async () => {
    if (!input.trim() || sending || disabled) return;
    
    const content = input.trim();
    setInput('');
    setIsFocused(false);
    
    await onSend(content);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-4">
      <div className="max-w-3xl mx-auto flex gap-3 items-end">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder="Type your message..."
          disabled={disabled || sending}
          className="flex-1 px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none overflow-hidden transition-all"
          style={{ minHeight: '40px', maxHeight: '120px' }}
        />
        <Button
          onClick={handleSend}
          disabled={!input.trim() || sending || disabled}
          variant="primary"
        >
          {sending ? 'Sending...' : 'Send'}
        </Button>
      </div>
    </div>
  );
}
