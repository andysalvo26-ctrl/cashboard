import path from 'path';
import { z } from 'zod';
import { safeRead, safeWrite } from './safe-fs';

const ARTIFACTS_FILE = path.join(process.cwd(), 'artifacts.json');
const ARTIFACT_ITEMS_FILE = path.join(process.cwd(), 'artifact_items.json');

export interface Artifact {
  id: string;
  title: string;
  pageDraft?: any; // Newest format: doc-like page draft (PageDraft from lib/ai/openai.ts)
  blocks?: Block[]; // Legacy: structured blocks with citations
  markdown?: string; // Legacy: markdown content with citation references
  citations?: Citation[]; // Legacy: citation metadata for rendering
  sourceThreadIds?: string[]; // Array of thread IDs (provenance tracking)
  embedding?: number[]; // Vector embedding (nullable, optional)
  createdAt: number;
  updatedAt: number;
}

export interface Citation {
  id: string; // Citation reference ID (e.g., "1", "2")
  threadId: string;
  threadTitle?: string; // Cached for display
  messageId?: string; // Optional, for message-level citations
}

export interface BlockCitation {
  threadId: string;
  messageId: string; // Required - every citation must link to a specific message
  excerpt?: string; // Optional excerpt from the message
}

export interface Block {
  id: string;
  type: 'heading' | 'paragraph' | 'bullets' | 'quote';
  content: string | string[]; // string for paragraph/heading/quote, string[] for bullets
  citations: BlockCitation[]; // Every block must have at least one citation
}

export interface ExcerptItem {
  id: string;
  artifactId: string;
  type: 'excerpt';
  content: string;
  sourceThreadId: string;
  sourceMessageId: string; // Can be empty string for thread-level excerpts
  excerptStart: number;
  excerptEnd: number;
  createdAt: number;
}

export interface NoteItem {
  id: string;
  artifactId: string;
  type: 'note';
  content: string;
  sourceThreadId: null;
  sourceMessageId: null;
  createdAt: number;
}

export type ArtifactItem = ExcerptItem | NoteItem;

interface ArtifactsData {
  [artifactId: string]: Artifact;
}

interface ArtifactItemsData {
  [itemId: string]: ArtifactItem;
}

// Zod schemas for validation (lenient to support multiple formats)
const ArtifactSchema = z.object({
  id: z.string(),
  title: z.string(),
  pageDraft: z.any().optional(),
  blocks: z.array(z.any()).optional(),
  markdown: z.string().optional(),
  citations: z.array(z.any()).optional(),
  sourceThreadIds: z.array(z.string()).optional(),
  embedding: z.array(z.number()).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const ArtifactItemSchema = z.union([
  z.object({
    id: z.string(),
    artifactId: z.string(),
    type: z.literal('excerpt'),
    content: z.string(),
    sourceThreadId: z.string(),
    sourceMessageId: z.string(),
    excerptStart: z.number(),
    excerptEnd: z.number(),
    createdAt: z.number(),
  }),
  z.object({
    id: z.string(),
    artifactId: z.string(),
    type: z.literal('note'),
    content: z.string(),
    sourceThreadId: z.null(),
    sourceMessageId: z.null(),
    createdAt: z.number(),
  }),
]);

const ArtifactsDataSchema = z.record(z.string(), ArtifactSchema);
const ArtifactItemsDataSchema = z.record(z.string(), ArtifactItemSchema);

async function readArtifacts(): Promise<ArtifactsData> {
  return safeRead(ARTIFACTS_FILE, ArtifactsDataSchema, {});
}

async function writeArtifacts(artifacts: ArtifactsData): Promise<void> {
  await safeWrite(ARTIFACTS_FILE, JSON.stringify(artifacts, null, 2));
}

async function readArtifactItems(): Promise<ArtifactItemsData> {
  return safeRead(ARTIFACT_ITEMS_FILE, ArtifactItemsDataSchema, {});
}

async function writeArtifactItems(items: ArtifactItemsData): Promise<void> {
  await safeWrite(ARTIFACT_ITEMS_FILE, JSON.stringify(items, null, 2));
}

export async function listArtifacts(): Promise<Artifact[]> {
  const artifacts = await readArtifacts();
  // Ensure each artifact has id matching its key (defensive)
  return Object.entries(artifacts)
    .map(([key, artifact]) => ({
      ...artifact,
      id: artifact.id || key, // Fallback to key if id missing
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getArtifact(artifactId: string): Promise<Artifact | null> {
  const artifacts = await readArtifacts();
  
  if (process.env.NODE_ENV === 'development') {
    const keys = Object.keys(artifacts);
    console.log(`[ARTIFACTS] getArtifact("${artifactId}") - Looking in ${keys.length} artifacts`);
    if (keys.length > 0 && keys.length <= 5) {
      console.log(`[ARTIFACTS] Available keys:`, keys);
    } else if (keys.length > 5) {
      console.log(`[ARTIFACTS] Available keys (first 5):`, keys.slice(0, 5));
    }
  }
  
  const artifact = artifacts[artifactId] || null;
  
  if (!artifact && process.env.NODE_ENV === 'development') {
    console.log(`[ARTIFACTS] Artifact "${artifactId}" not found. Available keys:`, Object.keys(artifacts));
  }
  
  return artifact;
}

export async function listArtifactItems(artifactId: string): Promise<ArtifactItem[]> {
  const items = await readArtifactItems();
  return Object.values(items)
    .filter(item => item.artifactId === artifactId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export interface CreateArtifactInput {
  title: string;
  pageDraft?: any; // Newest format: doc-like page draft (PageDraft from lib/ai/openai.ts)
  blocks?: Block[]; // Legacy: structured blocks
  markdown?: string; // Legacy: markdown content with citation references like [1], [2]
  citations?: Citation[]; // Legacy: citation metadata
  sourceThreadIds?: string[]; // Array of thread IDs (provenance tracking)
  // Legacy support: if blocks/markdown empty, fall back to items
  items?: Array<{
    type: 'excerpt' | 'note';
    content: string;
    sourceThreadId: string | null;
    sourceMessageId: string | null;
    excerptStart?: number;
    excerptEnd?: number;
  }>;
}

export async function createArtifact(input: CreateArtifactInput): Promise<Artifact> {
  const artifactId = `artifact_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = Date.now();

  // Newest format: page draft (doc-like structure)
  if (input.pageDraft) {
    const artifact: Artifact = {
      id: artifactId,
      title: input.title || input.pageDraft.title,
      pageDraft: input.pageDraft,
      sourceThreadIds: input.sourceThreadIds,
      createdAt: now,
      updatedAt: now,
    };

    console.log(`[ARTIFACTS] Creating artifact with page draft:`, { id: artifactId, title: artifact.title, sourceThreadIds: artifact.sourceThreadIds });

    const artifacts = await readArtifacts();
    artifacts[artifactId] = artifact;
    await writeArtifacts(artifacts);

    console.log(`[ARTIFACTS] Artifact created successfully:`, artifactId);
    return artifact;
  }

  // Legacy format: blocks
  if (input.blocks && input.blocks.length > 0) {
    // Validate all blocks have citations
    for (const block of input.blocks) {
      if (!block.citations || block.citations.length === 0) {
        throw new Error(`Block ${block.id} must have at least one citation`);
      }
      for (const citation of block.citations) {
        if (!citation.threadId || !citation.messageId) {
          throw new Error(`Block ${block.id} citation missing threadId or messageId`);
        }
      }
    }

    const artifact: Artifact = {
      id: artifactId,
      title: input.title,
      blocks: input.blocks,
      sourceThreadIds: input.sourceThreadIds,
      createdAt: now,
      updatedAt: now,
    };

    console.log(`[ARTIFACTS] Creating artifact:`, { id: artifactId, title: input.title, blockCount: input.blocks.length });

    const artifacts = await readArtifacts();
    artifacts[artifactId] = artifact;
    await writeArtifacts(artifacts);

    console.log(`[ARTIFACTS] Artifact created successfully:`, artifactId);
    return artifact;
  }

  // Legacy fallback: markdown format
  if (input.markdown && input.citations && input.citations.length > 0) {
    const artifact: Artifact = {
      id: artifactId,
      title: input.title,
      markdown: input.markdown,
      citations: input.citations,
      sourceThreadIds: input.sourceThreadIds,
      createdAt: now,
      updatedAt: now,
    };
    const artifacts = await readArtifacts();
    artifacts[artifactId] = artifact;
    await writeArtifacts(artifacts);
    return artifact;
  }

  throw new Error('Artifact must have pageDraft, blocks, or markdown with citations');
}
