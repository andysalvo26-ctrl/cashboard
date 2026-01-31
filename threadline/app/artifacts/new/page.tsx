'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Block } from '@/lib/artifacts';
import { BlocksRenderer } from '@/app/components/blocks-renderer';
import { PageDraftRenderer } from '@/app/components/page-draft-renderer';
import { PageDraft } from '@/lib/ai/openai';
import { ThreadSelectorModal } from '@/app/components/thread-selector-modal';
import { CommitDrawer } from '@/app/components/commit-drawer';
import { SourcesDrawer } from '@/app/components/sources-drawer';
import { PreviewAccordion } from '@/app/components/preview-accordion';
import { PitchPreview } from '@/app/components/pitch-preview';
import { Toast } from '@/app/components/toast';
import { PostCreateModal } from '@/app/components/post-create-modal';
import { formatDate } from '@/lib/date';

interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

interface ThreadPreview {
  threadId: string;
  title: string;
  createdAt: number;
  keyIdeas: string[];
  tensions: string[];
  notableQuotes?: string[];
}

interface CrossThreadSection {
  overlaps: string[];
  conflicts: string[];
  openQuestions: string[];
}

interface Proposal {
  id: string;
  group: 'key_ideas' | 'tensions' | 'definitions' | 'decisions';
  content: string;
  sourceThreadId: string;
  sourceMessageId: string; // Required (empty string for synthesized)
  excerptStart: number;
  excerptEnd: number;
}

interface UserNote {
  id: string;
  content: string;
  attributedThreadId?: string | null;
}

type Step = 'select' | 'preview' | 'commit';

const GROUP_LABELS: Record<string, string> = {
  key_ideas: 'Key points',
  tensions: 'Open questions',
  definitions: 'Key points',
  decisions: 'Next steps',
};

// Map proposal groups to display sections
const GROUP_TO_SECTION: Record<string, string> = {
  key_ideas: 'Key points',
  tensions: 'Open questions',
  definitions: 'Key points',
  decisions: 'Next steps',
};

export default function NewArtifactPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>('select');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThreadIds, setSelectedThreadIds] = useState<Set<string>>(new Set());
  const [threadPreviews, setThreadPreviews] = useState<ThreadPreview[]>([]);
  const [crossThread, setCrossThread] = useState<CrossThreadSection>({ overlaps: [], conflicts: [], openQuestions: [] });
  const [proposals, setProposals] = useState<Proposal[]>([]); // Legacy
  const [blocks, setBlocks] = useState<Block[]>([]); // Legacy blocks format
  const [pageDraft, setPageDraft] = useState<PageDraft | null>(null); // New doc format
  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(new Set());
  const [selectedProposalIds, setSelectedProposalIds] = useState<Set<string>>(new Set()); // Legacy
  const [selectedSections, setSelectedSections] = useState<Set<number>>(new Set()); // For doc format
  const [userNotes, setUserNotes] = useState<UserNote[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [intent, setIntent] = useState('');
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [titleSuggesting, setTitleSuggesting] = useState(false);
  const [titleCacheKey, setTitleCacheKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showSteps, setShowSteps] = useState(false); // Hide steps by default for one-shot mode
  const [showThreadModal, setShowThreadModal] = useState(false);
  const [showCommitDrawer, setShowCommitDrawer] = useState(false);
  const [showSourcesDrawer, setShowSourcesDrawer] = useState(false);
  const [showPostCreateModal, setShowPostCreateModal] = useState(false);
  const [createdArtifactId, setCreatedArtifactId] = useState<string | null>(null);
  // Removed: previewMode state (only Pitch mode now, Draft removed for simplification)
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [previousPageDraft, setPreviousPageDraft] = useState<any>(null); // For revert functionality
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const promptInputRef = useRef<HTMLTextAreaElement>(null);
  const [toast, setToast] = useState<{ message: string; type?: 'error' | 'success' | 'info'; visible: boolean }>({
    message: '',
    type: 'error',
    visible: false,
  });
  // Thread metadata for picker UI (message count, snippet)
  const [threadMetadata, setThreadMetadata] = useState<Map<string, { messageCount: number; lastMessageSnippet: string }>>(new Map());

  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMetadata, setLoadingMetadata] = useState(false);

  // Derived: determine if preview has been generated
  const hasPreview = pageDraft || blocks.length > 0 || proposals.length > 0;

  // Helper: fetch LLM-generated title suggestion
  const fetchTitleSuggestion = useCallback(async (force = false): Promise<void> => {
    // Only fetch if preview exists and title not touched (or force reset)
    if (!hasPreview || (!force && titleTouched)) return;
    
    // Build cache key from preview content
    const previewTitle = pageDraft?.title;
    const sectionTitles = pageDraft?.sections?.slice(0, 5).map(s => s.heading) || [];
    const threadTitles = threads.filter(t => selectedThreadIds.has(t.id)).map(t => t.title);
    const cacheKey = `${previewTitle || ''}::${sectionTitles.join('|')}::${threadTitles.sort().join('|')}`;
    
    // Skip if same preview already fetched (unless forced)
    if (!force && titleCacheKey === cacheKey) return;
    
    setTitleSuggesting(true);
    
    try {
      // Fetch thread snippets (first user message per thread)
      const threadSnippets: string[] = [];
      for (const threadId of Array.from(selectedThreadIds)) {
        try {
          const messagesRes = await fetch(`/api/threads/${threadId}/messages`);
          const messagesData = await messagesRes.json();
          if (messagesData.ok && messagesData.messages) {
            const userMessages = messagesData.messages.filter((m: any) => m.role === 'user');
            if (userMessages.length > 0) {
              const snippet = userMessages[0].content.substring(0, 120).trim();
              if (snippet) threadSnippets.push(snippet);
            }
          }
        } catch (error) {
          // Skip if thread fetch fails
        }
      }
      
      const response = await fetch('/api/title-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previewTitle,
          sectionTitles,
          threadTitles,
          threadSnippets,
        }),
      });
      
      const data = await response.json();
      if (data.ok && data.title) {
        setTitle(data.title);
        setTitleCacheKey(cacheKey);
        if (force) {
          setTitleTouched(false); // Reset touched state when regenerating
        }
      }
    } catch (error) {
      console.error('[TITLE-SUGGESTION] Error fetching title:', error);
      // Fallback to preview title or generic
      if (!title || title === 'New Page') {
        setTitle(pageDraft?.title || 'New Page');
      }
    } finally {
      setTitleSuggesting(false);
    }
  }, [hasPreview, pageDraft, threads, selectedThreadIds, titleTouched, titleCacheKey, title]);

  // Load threads and metadata (message counts, snippets)
  useEffect(() => {
    setLoadingThreads(true);
    fetch('/api/threads')
      .then(res => res.json())
      .then(data => {
        if (data.ok) {
          const loadedThreads = data.threads || [];
          setThreads(loadedThreads);

          // Handle querystring parameters - preselect threads but stay on step 1
          const threadsParam = searchParams.get('threads');
          if (threadsParam) {
            const threadIds = threadsParam.split(',').filter(id => id.trim());
            const preselectedIds = new Set<string>();
            threadIds.forEach(id => {
              if (loadedThreads.some(t => t.id === id.trim())) {
                preselectedIds.add(id.trim());
              }
            });
            if (preselectedIds.size > 0) {
              setSelectedThreadIds(preselectedIds);
            }
          }

          setLoadingThreads(false);

          // Load thread metadata (message counts and snippets) - cheap client-side fetch
          setLoadingMetadata(true);
          const metadataPromises = loadedThreads.map(async (thread: Thread) => {
            try {
              const messagesRes = await fetch(`/api/threads/${thread.id}/messages`);
              const messagesData = await messagesRes.json();
              const messages = messagesData.ok ? (messagesData.messages || []) : [];
              const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
              const snippet = lastMessage ? lastMessage.content.substring(0, 120).trim() + (lastMessage.content.length > 120 ? '...' : '') : 'No messages yet';
              return {
                threadId: thread.id,
                messageCount: messages.length,
                lastMessageSnippet: snippet,
              };
            } catch (error) {
              return {
                threadId: thread.id,
                messageCount: 0,
                lastMessageSnippet: 'Unable to load',
              };
            }
          });

          Promise.all(metadataPromises).then(results => {
            const metadataMap = new Map<string, { messageCount: number; lastMessageSnippet: string }>();
            results.forEach(result => {
              metadataMap.set(result.threadId, {
                messageCount: result.messageCount,
                lastMessageSnippet: result.lastMessageSnippet,
              });
            });
            setThreadMetadata(metadataMap);
            setLoadingMetadata(false);
          });
        } else {
          setLoadingThreads(false);
        }
      })
      .catch(error => {
        console.error('[NEW-ARTIFACT] Error loading threads:', error);
        setLoadingThreads(false);
        setLoadingMetadata(false);
      });
  }, [searchParams]);

  // Removed: Auto-generation behavior - user must explicitly click "Generate Preview"

  const handleContinueFromSelect = () => {
    if (selectedThreadIds.size === 0) return;
    // Just move to preview step - don't generate yet
    setStep('preview');
  };

  const handleGeneratePreview = async (hiddenPrompt?: string) => {
    if (selectedThreadIds.size === 0) return;
    
    // Use hiddenPrompt if provided, otherwise use intent input (or empty string if no intent)
    const promptToUse = hiddenPrompt || intent.trim() || '';

    setLoading(true);
    
    try {
      const response = await fetch('/api/artifacts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          threadIds: Array.from(selectedThreadIds),
          intent: promptToUse,
          format: 'doc', // Use new doc format
        }),
      });

      const data = await response.json();
      if (data.ok) {
        if (data.draft) {
          // New doc format
          // Store previous draft for revert
          if (pageDraft) {
            setPreviousPageDraft(pageDraft);
          }
          setPageDraft(data.draft);
          // Auto-select ALL sections - preview is authoritative, not editorial
          setSelectedSections(new Set(data.draft.sections.map((_, idx) => idx)));
          setBlocks([]);
          setProposals([]);
          // Auto-generate title via LLM if not touched
          if (!titleTouched) {
            fetchTitleSuggestion();
          }
          // Stay on preview step - preview is now generated
        } else {
          // Legacy format fallback
          setThreadPreviews(data.threadPreviews || []);
          setCrossThread(data.crossThread || { overlaps: [], conflicts: [], openQuestions: [] });
          setProposals(data.proposals || []);
          setBlocks(data.blocks || []);
          if (data.blocks && data.blocks.length > 0) {
            setSelectedBlockIds(new Set(data.blocks.map((b: Block) => b.id)));
          }
          // Auto-generate title via LLM if not touched
          if (!titleTouched) {
            fetchTitleSuggestion();
          }
          // Stay on preview step - preview is now generated
        }
      } else {
        setToast({
          message: `Error: ${data.error || 'Failed to generate preview'}`,
          type: 'error',
          visible: true,
        });
      }
    } catch (error) {
      console.error('[NEW-ARTIFACT] Error generating preview:', error);
      setToast({
        message: 'Failed to generate preview',
        type: 'error',
        visible: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = () => {
    if (!noteInput.trim()) return;
    const noteId = `note_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setUserNotes([...userNotes, { id: noteId, content: noteInput.trim() }]);
    setNoteInput('');
  };

  const handleRemoveNote = (noteId: string) => {
    setUserNotes(userNotes.filter(n => n.id !== noteId));
  };

  const handleRevisePreview = async () => {
    if (!pageDraft || !revisionPrompt.trim()) return;
    
    setLoading(true);
    try {
      // Use temp artifactId and pass draft in body
      const reviseResponse = await fetch('/api/artifacts/temp/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          revisionPrompt: revisionPrompt.trim(),
          draft: pageDraft, // Pass draft directly
        }),
      });
      
      const reviseData = await reviseResponse.json();
      if (reviseData.ok && reviseData.draft) {
        // Store previous draft for revert
        setPreviousPageDraft(pageDraft);
        setPageDraft(reviseData.draft);
        // Reset selected sections to all (revised draft is authoritative)
        setSelectedSections(new Set(reviseData.draft.sections.map((_, idx) => idx)));
        setRevisionPrompt('');
        setToast({
          message: 'Preview revised successfully',
          type: 'success',
          visible: true,
        });
      } else {
        throw new Error(reviseData.error || 'Failed to revise preview');
      }
    } catch (error: any) {
      console.error('[NEW-ARTIFACT] Error revising preview:', error);
      setToast({
        message: `Error: ${error.message || 'Failed to revise preview'}`,
        type: 'error',
        visible: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRevertPreview = () => {
    if (previousPageDraft) {
      setPageDraft(previousPageDraft);
      setPreviousPageDraft(null);
      setSelectedSections(new Set(previousPageDraft.sections.map((_, idx) => idx)));
      setRevisionPrompt('');
      setToast({
        message: 'Preview reverted',
        type: 'success',
        visible: true,
      });
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setIntent(suggestion);
    // Focus and auto-expand textarea
    if (promptInputRef.current) {
      promptInputRef.current.focus();
      promptInputRef.current.style.height = 'auto';
      const newHeight = Math.min(promptInputRef.current.scrollHeight, 320);
      promptInputRef.current.style.height = `${newHeight}px`;
    }
  };

  // Removed: handleSmartChipClick - no longer needed with new flow

  const toggleBlock = (blockId: string) => {
    const newSet = new Set(selectedBlockIds);
    if (newSet.has(blockId)) {
      newSet.delete(blockId);
    } else {
      newSet.add(blockId);
    }
    setSelectedBlockIds(newSet);
  };

  const handleContinueToCommit = () => {
    console.log('[CREATE_PAGE_CLICKED]');
    
    // Validate there is a generated draft
    if (!pageDraft && blocks.length === 0 && proposals.length === 0) {
      console.log('[CREATE_PAGE_ERROR] No preview yet');
      setToast({
        message: 'No preview yet. Please generate a preview first.',
        type: 'error',
        visible: true,
      });
      return;
    }

    // Validate selection
    if (pageDraft && selectedSections.size === 0) {
      console.log('[CREATE_PAGE_ERROR] No sections selected');
      setToast({
        message: 'Please select at least one section to include in your page.',
        type: 'error',
        visible: true,
      });
      return;
    }
    if (blocks.length > 0 && selectedBlockIds.size === 0) {
      console.log('[CREATE_PAGE_ERROR] No blocks selected');
      setToast({
        message: 'Please select at least one block to include in your page.',
        type: 'error',
        visible: true,
      });
      return;
    }
    if (blocks.length === 0 && proposals.length > 0 && selectedProposalIds.size === 0) {
      console.log('[CREATE_PAGE_ERROR] No proposals selected');
      setToast({
        message: 'Please select at least one proposal to include in your page.',
        type: 'error',
        visible: true,
      });
      return;
    }

    // All validation passed, open drawer
    setShowCommitDrawer(true);
  };

  const handleCommit = async () => {
    console.log('[CREATE_PAGE_CLICKED] (from drawer)');
    
    // Validate title
    if (!title.trim()) {
      console.log('[CREATE_PAGE_ERROR] No title');
      setToast({
        message: 'Please enter a title for your page.',
        type: 'error',
        visible: true,
      });
      return;
    }

    // Validate selection
    if (pageDraft && selectedSections.size === 0) {
      console.log('[CREATE_PAGE_ERROR] No sections selected');
      setToast({
        message: 'Please select at least one section to include in your page.',
        type: 'error',
        visible: true,
      });
      return;
    }
    if (blocks.length > 0 && selectedBlockIds.size === 0) {
      console.log('[CREATE_PAGE_ERROR] No blocks selected');
      setToast({
        message: 'Please select at least one block to include in your page.',
        type: 'error',
        visible: true,
      });
      return;
    }
    if (blocks.length === 0 && proposals.length > 0 && selectedProposalIds.size === 0) {
      console.log('[CREATE_PAGE_ERROR] No proposals selected');
      setToast({
        message: 'Please select at least one proposal to include in your page.',
        type: 'error',
        visible: true,
      });
      return;
    }

    setLoading(true);
    console.log('[CREATE_PAGE_REQUEST_SENT]', {
      hasPageDraft: !!pageDraft,
      hasBlocks: blocks.length > 0,
      hasProposals: proposals.length > 0,
      selectedSections: pageDraft ? selectedSections.size : 0,
      selectedBlocks: blocks.length > 0 ? selectedBlockIds.size : 0,
      selectedProposals: proposals.length > 0 ? selectedProposalIds.size : 0,
    });

    try {
      // Newest format: send page draft
      if (pageDraft) {
        // Filter sections based on selection
        const selectedSectionsData = pageDraft.sections.filter((_, idx) => selectedSections.has(idx));
        const payload = {
          title: title.trim() || pageDraft.title,
          pageDraft: {
            ...pageDraft,
            sections: selectedSectionsData,
          },
          sourceThreadIds: Array.from(selectedThreadIds), // Include provenance
        };
        
        const response = await fetch('/api/artifacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (data.ok && data.artifact) {
          console.log('[CREATE_PAGE_SUCCESS]', data.artifact.id);
          setShowCommitDrawer(false);
          setCreatedArtifactId(data.artifact.id);
          setShowPostCreateModal(true);
        } else {
          const errorMsg = data.error || 'Failed to create page';
          console.log('[CREATE_PAGE_ERROR]', errorMsg);
          setToast({
            message: `Error: ${errorMsg}`,
            type: 'error',
            visible: true,
          });
        }
        setLoading(false);
        return;
      }

      // Legacy blocks format: send blocks
      if (blocks.length > 0) {
        const selectedBlocks = blocks.filter(b => selectedBlockIds.has(b.id));
        const payload = {
          title: title.trim(),
          blocks: selectedBlocks,
        };
        
        const response = await fetch('/api/artifacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (data.ok && data.artifact) {
          console.log('[CREATE_PAGE_SUCCESS]', data.artifact.id);
          setShowCommitDrawer(false);
          setCreatedArtifactId(data.artifact.id);
          setShowPostCreateModal(true);
        } else {
          const errorMsg = data.error || 'Failed to create page';
          console.log('[CREATE_PAGE_ERROR]', errorMsg);
          setToast({
            message: `Error: ${errorMsg}`,
            type: 'error',
            visible: true,
          });
        }
        setLoading(false);
        return;
      }

      // Legacy format: send proposals
      const selectedProposals = proposals.filter(p => selectedProposalIds.has(p.id));
      const payload = {
        title: title.trim(),
        selectedProposalIds: Array.from(selectedProposalIds),
        proposals: selectedProposals,
        userNotes: [], // No uncited content allowed
      };
      
      const response = await fetch('/api/artifacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (data.ok && data.artifact) {
        console.log('[CREATE_PAGE_SUCCESS]', data.artifact.id);
        setShowCommitDrawer(false);
        setCreatedArtifactId(data.artifact.id);
        setShowPostCreateModal(true);
      } else {
        const errorMsg = data.error || 'Failed to create page';
        console.log('[CREATE_PAGE_ERROR]', errorMsg);
        setToast({
          message: `Error: ${errorMsg}`,
          type: 'error',
          visible: true,
        });
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Failed to create page';
      console.log('[CREATE_PAGE_ERROR]', errorMsg, error);
      setToast({
        message: `Error: ${errorMsg}`,
        type: 'error',
        visible: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Removed: generatingChipLabel state - no longer needed

  // Fetch suggestions when threads are selected (on both select and preview steps)
  useEffect(() => {
    if (selectedThreadIds.size > 0 && !pageDraft) {
      setLoadingSuggestions(true);
      fetch('/api/page-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threadIds: Array.from(selectedThreadIds) }),
      })
        .then(res => res.json())
        .then(data => {
          if (data.ok && data.suggestions) {
            setSuggestions(data.suggestions);
            // Runtime guard: ensure suggestions are fetched
            if (process.env.NODE_ENV === 'development' && data.suggestions.length === 0) {
              console.warn('[SUGGESTIONS] No suggestions returned for selected threads');
            }
          } else {
            setSuggestions([]);
          }
        })
        .catch(error => {
          console.error('[SUGGESTIONS] Error fetching suggestions:', error);
          setSuggestions([]);
        })
        .finally(() => {
          setLoadingSuggestions(false);
        });
    } else {
      setSuggestions([]);
      setLoadingSuggestions(false);
    }
  }, [selectedThreadIds, pageDraft]);

  // Fetch title suggestion when preview is generated or modal opens
  useEffect(() => {
    if (hasPreview && !titleTouched) {
      fetchTitleSuggestion();
    }
  }, [hasPreview, titleTouched, fetchTitleSuggestion]);

  // Runtime guard: ensure suggestions UI is visible on preview step
  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && step === 'preview' && !hasPreview && selectedThreadIds.size > 0) {
      // Check after a short delay to allow suggestions to load
      const timer = setTimeout(() => {
        const suggestionsContainer = document.querySelector('[data-testid="suggestions-container"]');
        const suggestionsLoading = document.querySelector('[data-testid="suggestions-loading"]');
        if (!suggestionsContainer && !suggestionsLoading && !loadingSuggestions && suggestions.length === 0) {
          console.warn('[SUGGESTIONS] Suggestions UI not visible on preview step - this may indicate a bug');
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [step, hasPreview, selectedThreadIds.size, loadingSuggestions, suggestions.length]);

  const toggleThread = (threadId: string) => {
    const newSet = new Set(selectedThreadIds);
    if (newSet.has(threadId)) {
      newSet.delete(threadId);
    } else {
      newSet.add(threadId);
    }
    setSelectedThreadIds(newSet);
  };

  const toggleProposal = (proposalId: string) => {
    const newSet = new Set(selectedProposalIds);
    if (newSet.has(proposalId)) {
      newSet.delete(proposalId);
    } else {
      newSet.add(proposalId);
    }
    setSelectedProposalIds(newSet);
  };

  // Group proposals by group type
  const groupedProposals = proposals.reduce((acc, proposal) => {
    if (!acc[proposal.group]) {
      acc[proposal.group] = [];
    }
    acc[proposal.group].push(proposal);
    return acc;
  }, {} as Record<string, Proposal[]>);

  // Get thread title by ID
  const getThreadTitle = (threadId: string) => {
    const preview = threadPreviews.find(p => p.threadId === threadId);
    return preview?.title || threadId;
  };

  // formatDate imported from @/lib/date

  // STEP 1: Thread Selection UI
  if (step === 'select') {
    return (
      <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
        {/* Header */}
        <div className="sticky top-0 z-40 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0 py-4">
          <div className="max-w-4xl mx-auto px-6">
            <Link
              href="/"
              className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 transition-colors text-sm mb-4 inline-block"
            >
              ← Back
            </Link>
            <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">Choose threads</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">Select threads to include in your Page</p>
          </div>
        </div>

        {/* Thread Picker - Cards */}
        <div className="flex-1 overflow-y-auto" data-testid="thread-selection-step">
          <div className="max-w-4xl mx-auto px-6 py-8">
            {loadingThreads ? (
              // Loading skeletons - keep page interactive
              <div className="space-y-3 mb-8">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="w-full p-4 rounded-lg border-2 border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 animate-pulse"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-5 h-5 rounded border-2 border-zinc-300 dark:border-zinc-600 bg-zinc-100 dark:bg-zinc-800"></div>
                      <div className="flex-1">
                        <div className="h-5 bg-zinc-200 dark:bg-zinc-700 rounded w-3/4 mb-2"></div>
                        <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-1/2"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : threads.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-zinc-600 dark:text-zinc-400">No threads yet. Start a chat to create threads.</p>
              </div>
            ) : (
              <div className="space-y-3 mb-8" data-testid="thread-list">
                {threads.map((thread) => {
                  const isSelected = selectedThreadIds.has(thread.id);
                  const metadata = threadMetadata.get(thread.id);
                  const messageCount = metadata?.messageCount ?? (loadingMetadata ? undefined : 0);
                  const snippet = metadata?.lastMessageSnippet || (loadingMetadata ? 'Loading...' : 'No messages yet');
                  
                  return (
                    <button
                      key={thread.id}
                      data-testid={`thread-card-${thread.id}`}
                      onClick={() => toggleThread(thread.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleThread(thread.id);
                        }
                      }}
                      className={`w-full text-left p-4 rounded-lg border-2 transition-all focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white ${
                        isSelected
                          ? 'border-black dark:border-white bg-zinc-100 dark:bg-zinc-800'
                          : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600'
                      }`}
                      aria-pressed={isSelected}
                      aria-label={`Select thread: ${thread.title}`}
                    >
                      <div className="flex items-start gap-4">
                        {/* Checkbox */}
                        <div className="flex-shrink-0 mt-1">
                          <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                            isSelected
                              ? 'bg-black dark:bg-white border-black dark:border-white'
                              : 'border-zinc-300 dark:border-zinc-600'
                          }`}>
                            {isSelected && (
                              <svg className="w-3 h-3 text-white dark:text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                        </div>
                        
                        {/* Thread Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-1">
                            <h3 className="text-base font-semibold text-black dark:text-zinc-50 truncate">
                              {thread.title}
                            </h3>
                            <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 flex-shrink-0">
                              {loadingMetadata ? (
                                <span className="animate-pulse">Loading...</span>
                              ) : (
                                <>
                                  <span>{messageCount} message{messageCount !== 1 ? 's' : ''}</span>
                                  <span>•</span>
                                  <span>{formatDate(thread.lastActivityAt || thread.updatedAt || thread.createdAt)}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                            {snippet}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Generate Preview Button - Only shown when threads selected */}
            {selectedThreadIds.size > 0 && (
              <div className="sticky bottom-0 pt-6 pb-4 bg-zinc-50 dark:bg-black border-t border-zinc-200 dark:border-zinc-800 -mx-6 px-6">
                <button
                  onClick={() => {
                    if (selectedThreadIds.size > 0) {
                      setStep('preview');
                      // Title will be generated when preview is created
                    }
                  }}
                  disabled={selectedThreadIds.size === 0}
                  className="w-full px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-opacity font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Generate Preview ({selectedThreadIds.size} thread{selectedThreadIds.size !== 1 ? 's' : ''})
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Determine current phase for sequential UI
  const isGenerating = loading;
  
  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden h-screen">
      {/* Minimal Header - Logo clickable, no redundant labels */}
      <div className={`sticky top-0 z-40 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0 transition-all duration-300 ${
        hasPreview ? 'py-2' : 'py-4'
      }`}>
        <div className="max-w-6xl mx-auto px-6">
          <Link
            href="/"
            className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 transition-colors text-sm"
          >
            ← Back
          </Link>
          {/* Removed: "Create a Page" heading (redundant - action is obvious from context) */}
        </div>
      </div>

      {/* STEP 2: Preview Step - Prompt input and preview generation */}
      {step === 'preview' && !hasPreview && (
        <div className="flex-1 overflow-y-auto" data-testid="preview-step">
          <div className="max-w-3xl mx-auto px-6 py-8">
            {/* Header */}
            <div className="mb-6">
              <button
                onClick={() => {
                  setStep('select');
                  // Clear preview when going back
                  setPageDraft(null);
                  setBlocks([]);
                  setProposals([]);
                }}
                className="text-sm text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 mb-4 inline-block"
              >
                ← Back to thread selection
              </button>
              <h2 className="text-xl font-semibold text-black dark:text-zinc-50 mb-2">Generate Preview</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {selectedThreadIds.size} thread{selectedThreadIds.size !== 1 ? 's' : ''} selected
              </p>
            </div>

            {/* Suggestions - Always show if loading or if suggestions exist */}
            {loadingSuggestions ? (
              <div className="mb-6 space-y-2" data-testid="suggestions-loading">
                <div className="px-4 py-3 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse h-12"></div>
                <div className="px-4 py-3 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse h-12"></div>
                <div className="px-4 py-3 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse h-12"></div>
              </div>
            ) : suggestions.length > 0 ? (
              <div className="mb-6 space-y-2" data-testid="suggestions-container">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">Suggested prompts:</p>
                {suggestions.slice(0, 5).map((suggestion, idx) => (
                  <button
                    key={idx}
                    data-testid={`suggestion-chip-${idx}`}
                    onClick={() => {
                      setIntent(suggestion);
                      // Auto-focus textarea after selection
                      if (promptInputRef.current) {
                        promptInputRef.current.focus();
                      }
                    }}
                    className={`w-full text-left px-4 py-3 text-sm border rounded-lg transition-all hover:shadow-sm ${
                      intent === suggestion
                        ? 'border-black dark:border-white bg-zinc-100 dark:bg-zinc-800 font-medium'
                        : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : selectedThreadIds.size > 0 ? (
              // Show placeholder if threads selected but no suggestions yet (shouldn't happen, but guard against blank state)
              <div className="mb-6 text-xs text-zinc-400 dark:text-zinc-500" data-testid="suggestions-empty">
                Generating suggestions...
              </div>
            ) : null}

            {/* Prompt Input */}
            <div className="mb-6">
              <textarea
                ref={promptInputRef}
                data-testid="page-prompt-input"
                value={intent}
                onChange={(e) => {
                  setIntent(e.target.value);
                  const textarea = e.target;
                  textarea.style.height = 'auto';
                  const newHeight = Math.min(textarea.scrollHeight, 200);
                  textarea.style.height = `${newHeight}px`;
                }}
                placeholder="Describe the page you want to create..."
                className="w-full px-4 py-3 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
                style={{ minHeight: '80px', maxHeight: '200px' }}
                rows={3}
              />
            </div>

            {/* Generate Preview Button */}
            <div className="sticky bottom-0 pt-6 pb-4 bg-zinc-50 dark:bg-black border-t border-zinc-200 dark:border-zinc-800 -mx-6 px-6">
              <button
                data-testid="generate-button"
                onClick={() => handleGeneratePreview()}
                disabled={loading || selectedThreadIds.size === 0}
                className="w-full px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-opacity font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Generating...
                  </span>
                ) : (
                  'Generate Preview'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Preview Display - Shows generated preview */}
      {step === 'preview' && hasPreview && (
        <div className="flex-1 overflow-hidden flex flex-col min-h-0 bg-white dark:bg-zinc-950 relative">
          {/* Loading Overlay - Spinner only, no text (spinner is self-explanatory) */}
          {isGenerating && (
            <div className="absolute inset-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-sm z-50 flex items-center justify-center">
              <svg className="animate-spin h-8 w-8 text-black dark:text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
          )}
          
          {/* Removed: Preview controls bar entirely (preview speaks for itself, no need for "Preview • Nothing saved yet" text) */}

          {/* Preview Badge - Clear indication this is not saved */}
          <div className="sticky top-0 z-20 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-6 py-2">
            <div className="max-w-3xl mx-auto flex items-center justify-between">
              <span className="px-2.5 py-1 text-xs font-semibold bg-yellow-50 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-300 rounded border border-yellow-200 dark:border-yellow-800">
                ⚠ Preview • Not saved
              </span>
            </div>
          </div>

          {/* Preview Content - Full focus, document-like */}
          <div className="flex-1 overflow-y-auto min-h-0 relative">
            <div 
              data-testid="page-preview" 
              className="max-w-3xl mx-auto px-8 py-12 transition-all duration-500 ease-out"
              style={{ 
                opacity: loading ? 0.3 : 1,
                transform: loading ? 'translateY(10px)' : 'translateY(0)'
              }}
            >
                {pageDraft ? (
                  /* Pitch Mode only - removed Draft mode toggle (simplification) */
                  <PitchPreview
                    pageDraft={pageDraft}
                    selectedSections={selectedSections}
                    // No toggles - preview is authoritative
                  />
                ) : blocks.length > 0 ? (
                  <BlocksRenderer
                    blocks={blocks}
                    selectedBlockIds={selectedBlockIds}
                    onToggleBlock={toggleBlock}
                    showToggles={true}
                    threadTitles={new Map(threads.map(t => [t.id, t.title]))}
                  />
                ) : (
                  // Legacy: render proposals
                  <article className="prose prose-lg dark:prose-invert max-w-none">
                    {(() => {
                      const grouped = proposals.reduce((acc, proposal) => {
                        const section = GROUP_TO_SECTION[proposal.group] || 'Key points';
                        if (!acc[section]) {
                          acc[section] = [];
                        }
                        acc[section].push(proposal);
                        return acc;
                      }, {} as Record<string, typeof proposals>);

                      const sections = ['Key points', 'Open questions', 'Next steps'];
                      
                      return (
                        <>
                          {sections.map((sectionName) => {
                            const sectionProposals = grouped[sectionName] || [];
                            if (sectionProposals.length === 0) return null;
                            
                            return (
                              <section key={sectionName} className="mb-10 last:mb-0">
                                <h2 className="text-2xl font-semibold mb-6 text-black dark:text-zinc-50 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                                  {sectionName}
                                </h2>
                                <ul className="space-y-5 list-disc pl-6 my-0">
                                  {sectionProposals.map((proposal) => {
                                    const isSelected = selectedProposalIds.has(proposal.id);
                                    return (
                                      <li key={proposal.id} className="mb-0 relative group">
                                        <div className="flex items-start gap-3">
                                          <button
                                            onClick={() => toggleProposal(proposal.id)}
                                            className={`mt-1.5 flex-shrink-0 w-5 h-5 rounded border-2 transition-all ${
                                              isSelected
                                                ? 'bg-black dark:bg-white border-black dark:border-white'
                                                : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500'
                                            }`}
                                            aria-label={isSelected ? 'Exclude' : 'Include'}
                                          >
                                            {isSelected && (
                                              <svg className="w-full h-full text-white dark:text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                              </svg>
                                            )}
                                          </button>
                                          <div className="flex-1 min-w-0">
                                            <div className={`text-base leading-7 text-black dark:text-zinc-50 mb-2 whitespace-pre-wrap transition-opacity ${
                                              isSelected ? 'opacity-100' : 'opacity-50'
                                            }`}>
                                              {proposal.content}
                                            </div>
                                            <div className={`text-xs text-zinc-500 dark:text-zinc-500 mt-2 flex items-center gap-1.5 transition-opacity ${
                                              isSelected ? 'opacity-100' : 'opacity-40'
                                            }`}>
                                              <span className="text-zinc-400 dark:text-zinc-600">—</span>
                                              <span>From</span>
                                              <span className="text-zinc-600 dark:text-zinc-400">
                                                {getThreadTitle(proposal.sourceThreadId)}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </section>
                            );
                          })}
                        </>
                      );
                    })()}
                  </article>
                )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Revision Input (when preview exists) */}
      {step === 'preview' && hasPreview && pageDraft && (
        <div className="sticky bottom-0 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 flex-shrink-0 z-30 shadow-lg">
          <div className="max-w-3xl mx-auto space-y-3">
            {/* Revision Input */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-black dark:text-zinc-50">
                Revise Preview
              </label>
              <textarea
                value={revisionPrompt}
                onChange={(e) => setRevisionPrompt(e.target.value)}
                placeholder="Enter revision instruction (e.g., 'Focus more on timeline', 'Add details about X', 'Remove background section')"
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 placeholder-zinc-400 dark:placeholder-zinc-500 resize-none"
                rows={2}
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRevisePreview}
                  disabled={loading || !revisionPrompt.trim()}
                  className={`
                    px-4 py-2 rounded-lg font-medium transition-all text-sm
                    ${loading || !revisionPrompt.trim()
                      ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                      : 'bg-black dark:bg-white text-white dark:text-black hover:opacity-80'
                    }
                  `}
                >
                  {loading ? 'Revising...' : 'Revise Preview'}
                </button>
                {previousPageDraft && (
                  <button
                    onClick={handleRevertPreview}
                    className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Revert
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Preview Footer - Save Page button + Back (only when preview exists) */}
      {step === 'preview' && hasPreview && (
        <div className="sticky bottom-0 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 flex-shrink-0 z-30 shadow-lg">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
            <button
              onClick={() => {
                // Go back to thread selection, clear preview
                setStep('select');
                setPageDraft(null);
                setBlocks([]);
                setProposals([]);
                setPreviousPageDraft(null);
                setRevisionPrompt('');
              }}
              className="px-4 py-2 text-sm text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Back
            </button>
            <button
              data-testid="create-page-button"
              onClick={handleContinueToCommit}
              disabled={!pageDraft || loading}
              className="px-8 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-base shadow-lg hover:shadow-xl"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Creating...
                </span>
              ) : (
                'Save Page'
              )}
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.visible}
        onClose={() => setToast({ ...toast, visible: false })}
      />

      {/* Modals and Drawers */}
      <ThreadSelectorModal
        isOpen={showThreadModal}
        onClose={() => setShowThreadModal(false)}
        threads={threads}
        selectedThreadIds={selectedThreadIds}
        onToggleThread={toggleThread}
        onConfirm={() => {}}
      />
      <CommitDrawer
        isOpen={showCommitDrawer}
        onClose={() => setShowCommitDrawer(false)}
        title={title}
        onTitleChange={(newTitle) => {
          setTitle(newTitle);
          if (newTitle.trim().length > 0) {
            setTitleTouched(true);
          } else {
            // Reset button clicked - regenerate title via LLM
            fetchTitleSuggestion(true);
          }
        }}
        pageDraft={pageDraft}
        titleSuggesting={titleSuggesting}
        blocks={blocks}
        proposals={proposals}
        selectedSections={selectedSections}
        selectedBlockIds={selectedBlockIds}
        selectedProposalIds={selectedProposalIds}
        onCreate={handleCommit}
        loading={loading}
      />
      <SourcesDrawer
        isOpen={showSourcesDrawer}
        onClose={() => setShowSourcesDrawer(false)}
        pageDraft={pageDraft}
      />
      <PostCreateModal
        open={showPostCreateModal}
        onClose={() => {
          setShowPostCreateModal(false);
          // Navigate to page view if user closes modal without selecting an action
          if (createdArtifactId) {
            router.push(`/artifacts/${createdArtifactId}`);
          }
        }}
        artifactId={createdArtifactId || ''}
      />
    </div>
  );
}
