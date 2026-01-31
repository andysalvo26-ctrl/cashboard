'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { MarkdownRenderer } from '@/app/components/markdown-renderer';
import { BlocksRenderer } from '@/app/components/blocks-renderer';
import { PageDraftRenderer } from '@/app/components/page-draft-renderer';
import { SourcesPanel } from '@/app/components/sources-panel';
import { Block, BlockCitation } from '@/lib/artifacts';
import { PageDraft } from '@/lib/ai/openai';

interface Artifact {
  id: string;
  title: string;
  markdown?: string;
  citations?: Citation[];
  createdAt: number;
  updatedAt: number;
}

interface Citation {
  id: string;
  threadId: string;
  threadTitle?: string;
  messageId?: string;
}

// Legacy interfaces for backward compatibility
interface ExcerptItem {
  id: string;
  artifactId: string;
  type: 'excerpt';
  content: string;
  sourceThreadId: string;
  sourceMessageId: string;
  excerptStart: number;
  excerptEnd: number;
  createdAt: number;
}

interface NoteItem {
  id: string;
  artifactId: string;
  type: 'note';
  content: string;
  sourceThreadId: null;
  sourceMessageId: null;
  createdAt: number;
}

type ArtifactItem = ExcerptItem | NoteItem;

export default function ArtifactPage() {
  const params = useParams();
  const router = useRouter();
  const artifactId = params.artifactId as string;
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [pageDraft, setPageDraft] = useState<PageDraft | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [markdown, setMarkdown] = useState<string>('');
  const [citations, setCitations] = useState<Citation[]>([]);
  const [threads, setThreads] = useState<Map<string, { id: string; title: string }>>(new Map());
  const [sources, setSources] = useState<Array<{
    threadId: string;
    threadTitle: string;
    messages: Array<{
      messageId: string;
      message: { id: string; content: string; role: 'user' | 'assistant'; createdAt: number };
      excerpt?: string;
    }>;
  }>>([]);
  const [sourcesCollapsed, setSourcesCollapsed] = useState(true); // Collapsed by default - sources are secondary
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load artifact with markdown
    fetch(`/api/artifacts/${artifactId}`)
      .then(res => res.json())
      .then(data => {
        if (data.ok) {
          setArtifact(data.artifact);
          
          // Newest format: page draft (doc-like structure)
          if (data.pageDraft || data.artifact.pageDraft) {
            const draft = data.pageDraft || data.artifact.pageDraft;
            setPageDraft(draft);
            // Build sources panel from page draft sources
            if (draft.sources && draft.sources.length > 0) {
              buildSourcesFromPageDraft(draft);
            }
          }
          // Legacy format: blocks
          else if (data.blocks && Array.isArray(data.blocks)) {
            setBlocks(data.blocks);
            
            // Load thread titles for citations
            const threadIds = new Set<string>();
            data.blocks.forEach((block: Block) => {
              if (block.citations) {
                block.citations.forEach(cit => threadIds.add(cit.threadId));
              }
            });
            
            Promise.all(
              Array.from(threadIds).map(threadId =>
                fetch(`/api/threads/${threadId}`)
                  .then(res => res.json())
                  .then(data => data.ok ? { id: threadId, title: data.thread.title } : null)
              )
            ).then(threads => {
              const threadMap = new Map<string, { id: string; title: string }>();
              threads.forEach((thread: { id: string; title: string } | null) => {
                if (thread) {
                  threadMap.set(thread.id, thread);
                }
              });
              setThreads(threadMap);
              
              // Build sources panel data
              buildSourcesPanel(data.blocks, threadMap);
            }).catch(error => {
              console.error('[PAGE] Error loading threads:', error);
            });
          }
          // Legacy format: markdown + citations
          else if (data.markdown && data.citations) {
            setMarkdown(data.markdown);
            setCitations(data.citations || []);
          }
          // Legacy format: items (for backward compatibility)
          else if (data.items) {
            // Convert legacy items to markdown (simple conversion)
            const items: ArtifactItem[] = data.items || [];
            let legacyMarkdown = '';
            const legacyCitations: Citation[] = [];
            const threadIdToCitationId = new Map<string, string>();
            let citationCounter = 1;
            
            // Group by type
            const excerptItems = items.filter(item => item.type === 'excerpt') as ExcerptItem[];
            const noteItems = items.filter(item => item.type === 'note') as NoteItem[];
            
            if (noteItems.length > 0) {
              legacyMarkdown += '## Summary\n\n';
              noteItems.forEach(item => {
                legacyMarkdown += `- ${item.content}\n`;
              });
              legacyMarkdown += '\n';
            }
            
            if (excerptItems.length > 0) {
              legacyMarkdown += '## Key points\n\n';
              excerptItems.forEach(item => {
                if (item.sourceThreadId) {
                  let citationId = threadIdToCitationId.get(item.sourceThreadId);
                  if (!citationId) {
                    citationId = citationCounter.toString();
                    threadIdToCitationId.set(item.sourceThreadId, citationId);
                    legacyCitations.push({
                      id: citationId,
                      threadId: item.sourceThreadId,
                    });
                    citationCounter++;
                  }
                  legacyMarkdown += `- ${item.content} [${citationId}]\n`;
                } else {
                  legacyMarkdown += `- ${item.content}\n`;
                }
              });
              legacyMarkdown += '\n';
            }
            
            setMarkdown(legacyMarkdown.trim());
            setCitations(legacyCitations);
          }
        } else {
          console.error('[ARTIFACT] Error loading artifact:', data.error);
        }
        setLoading(false);
      })
      .catch(error => {
        console.error('[ARTIFACT] Error loading artifact:', error);
        setLoading(false);
      });
  }, [artifactId]);

  const buildSourcesFromPageDraft = async (draft: PageDraft) => {
    if (!draft.sources || draft.sources.length === 0) {
      setSources([]);
      return;
    }

    // Fetch thread titles
    const threadIds = draft.sources.map(s => s.threadId);
    const threadPromises = threadIds.map(threadId =>
      fetch(`/api/threads/${threadId}`)
        .then(res => res.json())
        .then(data => data.ok ? { id: threadId, title: data.thread.title } : null)
    );

    const threads = await Promise.all(threadPromises);
    const threadMap = new Map<string, { id: string; title: string }>();
    threads.forEach((thread: { id: string; title: string } | null) => {
      if (thread) {
        threadMap.set(thread.id, thread);
      }
    });

    // Fetch messages for each source
    const allMessageIds = draft.sources.flatMap(s => s.messageIds || []);
    if (allMessageIds.length === 0) {
      setSources([]);
      return;
    }

    try {
      const messagesResponse = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageIds: allMessageIds }),
      });
      const messagesData = await messagesResponse.json();
      
      if (!messagesData.ok) {
        console.error('[PAGE] Error fetching messages:', messagesData.error);
        setSources([]);
        return;
      }

      const messagesMap = new Map(
        messagesData.messages.map((msg: any) => [msg.id, msg])
      );

      // Build sources array
      const sourcesArray = draft.sources.map(source => {
        const threadTitle = threadMap.get(source.threadId)?.title || `Thread ${source.threadId.substring(0, 8)}`;
        const messages = (source.messageIds || [])
          .map(messageId => {
            const message = messagesMap.get(messageId);
            if (!message) return null;
            return {
              messageId,
              message: {
                id: message.id,
                content: message.content,
                role: message.role,
                createdAt: message.createdAt,
              },
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .sort((a, b) => a.message.createdAt - b.message.createdAt);

        return {
          threadId: source.threadId,
          threadTitle,
          messages,
        };
      }).filter(source => source.messages.length > 0)
        .sort((a, b) => {
          const aLatest = Math.max(...a.messages.map(m => m.message.createdAt));
          const bLatest = Math.max(...b.messages.map(m => m.message.createdAt));
          return bLatest - aLatest;
        });

      setSources(sourcesArray);
    } catch (error) {
      console.error('[PAGE] Error building sources from page draft:', error);
      setSources([]);
    }
  };

  const buildSourcesPanel = async (blocks: Block[], threadMap: Map<string, { id: string; title: string }>) => {
    // Collect all citations grouped by thread
    const citationsByThread = new Map<string, Map<string, BlockCitation>>();
    
    blocks.forEach(block => {
      if (block.citations) {
        block.citations.forEach(citation => {
          if (!citationsByThread.has(citation.threadId)) {
            citationsByThread.set(citation.threadId, new Map());
          }
          const threadCitations = citationsByThread.get(citation.threadId)!;
          // Use messageId as key to deduplicate
          if (!threadCitations.has(citation.messageId)) {
            threadCitations.set(citation.messageId, citation);
          }
        });
      }
    });

    // Fetch all unique message IDs
    const allMessageIds = Array.from(citationsByThread.values())
      .flatMap(threadCitations => Array.from(threadCitations.keys()));
    
    if (allMessageIds.length === 0) {
      setSources([]);
      return;
    }

    // Fetch messages
    try {
      const messagesResponse = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageIds: allMessageIds }),
      });
      const messagesData = await messagesResponse.json();
      
      if (!messagesData.ok) {
        console.error('[PAGE] Error fetching messages:', messagesData.error);
        setSources([]);
        return;
      }

      const messagesMap = new Map(
        messagesData.messages.map((msg: any) => [msg.id, msg])
      );

      // Build sources array
      const sourcesArray = Array.from(citationsByThread.entries()).map(([threadId, threadCitations]) => {
        const threadTitle = threadMap.get(threadId)?.title || `Thread ${threadId.substring(0, 8)}`;
        const messages = Array.from(threadCitations.values())
          .map(citation => {
            const message = messagesMap.get(citation.messageId);
            if (!message) return null;
            return {
              messageId: citation.messageId,
              message: {
                id: message.id,
                content: message.content,
                role: message.role,
                createdAt: message.createdAt,
              },
              excerpt: citation.excerpt,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .sort((a, b) => a.message.createdAt - b.message.createdAt);

        return {
          threadId,
          threadTitle,
          messages,
        };
      }).filter(source => source.messages.length > 0)
        .sort((a, b) => {
          // Sort by most recent message
          const aLatest = Math.max(...a.messages.map(m => m.message.createdAt));
          const bLatest = Math.max(...b.messages.map(m => m.message.createdAt));
          return bLatest - aLatest;
        });

      setSources(sourcesArray);
    } catch (error) {
      console.error('[PAGE] Error building sources panel:', error);
      setSources([]);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="text-black dark:text-zinc-50">Loading...</div>
      </div>
    );
  }

  if (!artifact) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="max-w-md px-6 py-12 text-center">
          <h1 className="text-2xl font-semibold mb-4 text-black dark:text-zinc-50">
            Page not found
          </h1>
          <Link
            href="/"
            className="inline-block px-4 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const handleStartChat = async () => {
    // Create a new thread with this page attached (Flow B)
    try {
      const { createThreadWithPage } = await import('@/lib/thread-actions');
      const result = await createThreadWithPage(artifactId);
      if (result.ok && result.thread) {
        router.push(`/threads/${result.thread.id}`);
      } else {
        alert(`Error: ${result.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      console.error('[PAGE] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/artifacts/${artifactId}`;
    navigator.clipboard.writeText(url).then(() => {
      alert('Link copied to clipboard');
    }).catch(() => {
      alert('Failed to copy link');
    });
  };

  const handleExportMarkdown = async () => {
    try {
      const response = await fetch(`/api/artifacts/${artifactId}/export?format=md`);
      if (!response.ok) {
        throw new Error('Export failed');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${artifact.title.replace(/[^a-z0-9]/gi, '_')}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('[PAGE] Error exporting:', error);
      alert('Failed to export markdown');
    }
  };

  const sourceThreadCount = pageDraft
    ? (pageDraft.sources?.length || 0)
    : blocks.length > 0 
    ? new Set(blocks.flatMap(b => b.citations?.map(c => c.threadId) || [])).size
    : citations.length;

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-zinc-950 overflow-hidden">
      {/* Document Header - Stable Reference */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-6">
        <div className="max-w-[820px] mx-auto">
          <div className="flex items-start justify-between gap-6 mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
            <h1 className="text-4xl font-semibold text-black dark:text-zinc-50 leading-tight">
              {artifact.title}
            </h1>
            <span className="px-2.5 py-1 text-xs font-semibold bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 rounded border border-green-200 dark:border-green-800">
              ✓ Saved
            </span>
              </div>
              {/* Removed: Explanatory text - button teaches the reuse pattern */}
              {/* Removed: Date and source count (secondary info, doesn't teach reuse) */}
            </div>
            {/* Primary Action: Reuse - Prominent, teaches the loop */}
            <button
              onClick={handleStartChat}
              className="px-8 py-4 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-all font-semibold text-base shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-100"
            >
              Start Chat with This Page
            </button>
            {/* Removed: Secondary actions (Link, Export) - compete with primary reuse action */}
          </div>
        </div>
      </div>

      {/* Main Content Area - Document Focus */}
      <div className="flex-1 flex overflow-hidden">
        {/* Document Content - Primary focus */}
        <div className={`flex-1 overflow-y-auto bg-white dark:bg-zinc-950 transition-all ${sourcesCollapsed ? '' : 'mr-0'}`}>
        <div className="max-w-[820px] mx-auto px-8 py-16">
          {pageDraft ? (
            <PageDraftRenderer draft={pageDraft} />
          ) : blocks.length > 0 ? (
            <BlocksRenderer
              blocks={blocks}
              threadTitles={new Map(Array.from(threads.entries()).map(([id, t]) => [id, t.title]))}
            />
          ) : markdown && markdown.trim().length > 0 ? (
            <article>
              <MarkdownRenderer markdown={markdown} citations={citations} />
            </article>
          ) : (
            <div className="py-16 text-center">
              <p className="text-zinc-500 dark:text-zinc-500">This Page has no content.</p>
            </div>
          )}
        </div>
        </div>

        {/* Sources Panel */}
        {((pageDraft && sources.length > 0) || (blocks.length > 0 && sources.length > 0)) && (
          <SourcesPanel
            sources={sources}
            collapsed={sourcesCollapsed}
            onToggleCollapse={() => setSourcesCollapsed(!sourcesCollapsed)}
          />
        )}
      </div>
    </div>
  );
}
