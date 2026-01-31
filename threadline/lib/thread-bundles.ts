import { getAllThreads, getThreadMessages, type Thread, type Message } from './threads';
import { listArtifacts } from './artifacts';

export interface ThreadBundle {
  id: string; // Unique ID per bundle
  threads: Thread[];
  score: number; // Internal: similarity score
  label: string; // Short title (e.g., "Work Project Summary")
  description: string; // One sentence suggestion
  defaultPrompt: string; // Pre-filled prompt for Page creation
  preselectedThreadIds: string[]; // Thread IDs (from threads[])
  topicChip?: string; // Optional visual tag (e.g., "Work")
  sharedKeywords: string[]; // Internal: keywords used for matching
}

// Common stopwords to filter out
const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did',
  'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those',
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not',
  'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'now', 'then', 'there', 'here'
]);

/**
 * Extract keywords from text with frequency weighting (no stemming to avoid truncation)
 */
function extractKeywordsWithFrequency(text: string): Map<string, number> {
  if (!text || text.trim().length === 0) return new Map();
  
  const wordCounts = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ') // Remove punctuation
    .split(/\s+/) // Split on whitespace
    .filter(w => w.length > 2) // Filter out short words
    .filter(w => !STOPWORDS.has(w)); // Filter out stopwords
  
  // Count frequency (no stemming to preserve full words)
  words.forEach(word => {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
  });
  
  return wordCounts;
}

/**
 * Build a thread gist from title + recent messages (~6 messages or ~1200 chars)
 */
function buildThreadGist(thread: Thread, messages: Message[]): string {
  const parts: string[] = [thread.title];
  
  // Add summary if available
  if (thread.summary) {
    parts.push(thread.summary);
  }
  
  // Add recent messages (last ~6 messages or ~1200 chars, whichever comes first)
  const recentMessages = messages.slice(-6);
  let charCount = 0;
  const messageTexts: string[] = [];
  
  for (const msg of recentMessages.reverse()) {
    if (charCount >= 1200) break;
    const content = msg.content.substring(0, 1200 - charCount);
    messageTexts.push(content);
    charCount += content.length;
  }
  
  if (messageTexts.length > 0) {
    parts.push(messageTexts.reverse().join(' '));
  }
  
  return parts.join(' ');
}

/**
 * Generate clean suggestion title (3-6 words, title case, no abbreviations, no ampersands)
 */
function generateCleanTitle(
  keywords: string[],
  threadTitles: string[],
  suggestionType: string
): string {
  // Try to form title from top keywords (3-6 words)
  if (keywords.length >= 2) {
    // Filter out short words that might be abbreviations
    const validKeywords = keywords.filter(kw => kw.length >= 3 || ['ai', 'ui', 'ux', 'api', 'id'].includes(kw.toLowerCase()));
    
    if (validKeywords.length >= 2) {
      const titleWords = validKeywords.slice(0, Math.min(6, validKeywords.length));
      const title = titleWords
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' '); // Use space, never ampersand
      
      // Validate: title must be reasonable length and contain real words
      if (title.length >= 10 && title.length <= 60) {
        return title;
      }
    }
  }
  
  // Fallback: use thread title(s) - truncate if too long
  if (threadTitles.length === 1) {
    const title = threadTitles[0];
    if (title.length > 50) {
      return `Create Page from ${title.substring(0, 47)}...`;
    }
    return `Create Page from ${title}`;
  } else if (threadTitles.length === 2) {
    const title1 = threadTitles[0].length > 25 ? threadTitles[0].substring(0, 22) + '...' : threadTitles[0];
    const title2 = threadTitles[1].length > 25 ? threadTitles[1].substring(0, 22) + '...' : threadTitles[1];
    return `Create Page from ${title1} and ${title2}`;
  } else {
    return `Create Page from ${threadTitles.length} threads`;
  }
}

/**
 * Generate suggestions using content-aware approach with fixed templates
 */
export async function generateThreadBundles(maxBundles: number = 5): Promise<ThreadBundle[]> {
  const allThreads = await getAllThreads(false); // Exclude archived
  
  if (allThreads.length === 0) {
    return [];
  }

  // Sort by recency (lastActivityAt > updatedAt > createdAt)
  const now = Date.now();
  allThreads.sort((a, b) => {
    const aTime = (a as any).lastActivityAt || a.updatedAt || a.createdAt || 0;
    const bTime = (b as any).lastActivityAt || b.updatedAt || b.createdAt || 0;
    return bTime - aTime;
  });

  // Get recent threads (last 20 for performance)
  const recentThreads = allThreads.slice(0, 20);
  
  // Load messages and build thread gists
  interface ThreadWithGist {
    thread: Thread;
    messages: Message[];
    userMessages: Message[];
    gist: string;
    keywords: Map<string, number>;
    activityTime: number;
  }
  
  const threadsWithGist: ThreadWithGist[] = [];

  for (const thread of recentThreads) {
    if (!thread?.id) continue;
    
    try {
      const messages = await getThreadMessages(thread.id);
      const userMessages = messages.filter(m => m.role === 'user');
      
      // Build gist from title + recent content
      const gist = buildThreadGist(thread, messages);
      const keywords = extractKeywordsWithFrequency(gist);
      const activityTime = (thread as any).lastActivityAt || thread.updatedAt || thread.createdAt || 0;
      
      threadsWithGist.push({
        thread,
        messages,
        userMessages,
        gist,
        keywords,
        activityTime
      });
    } catch (error) {
      console.warn(`[THREAD-BUNDLES] Error loading messages for thread ${thread.id}:`, error);
    }
  }
  
  if (threadsWithGist.length === 0) {
    return [];
  }

  // Calculate similarity between threads based on keyword overlap in gists
  const calculateSimilarity = (t1: ThreadWithGist, t2: ThreadWithGist): { score: number; sharedKeywords: string[] } => {
    const sharedKeywords: string[] = [];
    let overlapScore = 0;
    
    // Calculate keyword overlap (weighted by frequency)
    const allKeywords = new Set([...t1.keywords.keys(), ...t2.keywords.keys()]);
    let totalWeight = 0;
    let sharedWeight = 0;
    
    for (const keyword of allKeywords) {
      const count1 = t1.keywords.get(keyword) || 0;
      const count2 = t2.keywords.get(keyword) || 0;
      const weight = Math.max(count1, count2);
      totalWeight += weight;
      
      if (count1 > 0 && count2 > 0) {
        sharedWeight += Math.min(count1, count2);
        sharedKeywords.push(keyword);
      }
    }
    
    if (totalWeight > 0) {
      overlapScore = (sharedWeight / totalWeight) * 40; // 0-40 points
    }
    
    // Recency weighting (0-60 points) - heavily favor recent threads
    const age1 = now - t1.activityTime;
    const age2 = now - t2.activityTime;
    const maxAge = Math.max(age1, age2);
    const minAge = Math.min(age1, age2);
    
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDays = 7 * oneDay;
    
    // Exponential decay: very recent threads get high score
    const recencyScore1 = Math.max(0, 1 - Math.pow(age1 / sevenDays, 2));
    const recencyScore2 = Math.max(0, 1 - Math.pow(age2 / sevenDays, 2));
    const avgRecency = (recencyScore1 + recencyScore2) / 2;
    const freshnessBonus = minAge < oneDay ? 0.3 : 0;
    
    const recencyScore = (avgRecency + freshnessBonus) * 60;
    
    return {
      score: overlapScore + recencyScore,
      sharedKeywords: sharedKeywords.slice(0, 10) // Top 10 shared keywords
    };
  };

  const bundles: ThreadBundle[] = [];
  const usedThreadIds = new Set<string>();

  // Suggestion type 1: Create Page from related threads (2-3 threads)
  // Find groups of 2-3 similar threads
  for (let i = 0; i < threadsWithGist.length && bundles.length < maxBundles; i++) {
    const seed = threadsWithGist[i];
    if (usedThreadIds.has(seed.thread.id)) continue;
    
    // Find similar threads
    const candidates: Array<{ thread: ThreadWithGist; score: number; sharedKeywords: string[] }> = [];
    
    for (let j = i + 1; j < threadsWithGist.length; j++) {
      const candidate = threadsWithGist[j];
      if (usedThreadIds.has(candidate.thread.id)) continue;
      
      const similarity = calculateSimilarity(seed, candidate);
      if (similarity.score > 20) { // Minimum threshold
        candidates.push({
          thread: candidate,
          score: similarity.score,
          sharedKeywords: similarity.sharedKeywords
        });
      }
    }
    
    if (candidates.length > 0) {
      // Sort by similarity and take top 1-2 matches (2-3 threads total)
      candidates.sort((a, b) => b.score - a.score);
      const matchesToAdd = Math.min(2, candidates.length);
      const bundleThreads = [seed.thread];
      const allSharedKeywords = new Set<string>();
      
      // Add shared keywords from seed and candidates
      for (let k = 0; k < matchesToAdd; k++) {
        bundleThreads.push(candidates[k].thread.thread);
        candidates[k].sharedKeywords.forEach(kw => allSharedKeywords.add(kw));
        usedThreadIds.add(candidates[k].thread.thread.id);
      }
      
      // Also add keywords from seed similarity with first candidate
      if (candidates.length > 0) {
        const seedSimilarity = calculateSimilarity(seed, candidates[0].thread);
        seedSimilarity.sharedKeywords.forEach(kw => allSharedKeywords.add(kw));
      }
      
      // Get top keywords by frequency across all threads
      const keywordFreq = new Map<string, number>();
      bundleThreads.forEach(t => {
        const gistData = threadsWithGist.find(twg => twg.thread.id === t.id);
        if (gistData) {
          gistData.keywords.forEach((count, keyword) => {
            keywordFreq.set(keyword, (keywordFreq.get(keyword) || 0) + count);
          });
        }
      });
      
      const topKeywords = Array.from(keywordFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([kw]) => kw);
      
      const threadTitles = bundleThreads.map(t => t.title);
      const label = generateCleanTitle(topKeywords, threadTitles, 'related');
      
      bundles.push({
        id: `bundle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        threads: bundleThreads,
        score: candidates[0].score,
        label,
        description: `Combine ${bundleThreads.length} related threads into a Page`,
        defaultPrompt: `Synthesize key ideas and decisions from these ${bundleThreads.length} threads`,
        preselectedThreadIds: bundleThreads.map(t => t.id),
        topicChip: topKeywords[0] ? topKeywords[0].charAt(0).toUpperCase() + topKeywords[0].slice(1) : undefined,
        sharedKeywords: Array.from(allSharedKeywords).slice(0, 5)
      });
      
      usedThreadIds.add(seed.thread.id);
    }
  }

  // Suggestion type 2: Continue most active thread (single thread, very recent)
  const mostActive = threadsWithGist
    .filter(t => !usedThreadIds.has(t.thread.id))
    .sort((a, b) => {
      // Prefer threads with more recent activity and more messages
      const recencyDiff = b.activityTime - a.activityTime;
      if (Math.abs(recencyDiff) < oneDay) {
        // If both recent, prefer more messages
        return b.messages.length - a.messages.length;
      }
      return recencyDiff;
    })[0];
  
  if (mostActive && mostActive.activityTime > now - oneDay && bundles.length < maxBundles) {
    const topKeywords = Array.from(mostActive.keywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([kw]) => kw);
    
    const label = generateCleanTitle(topKeywords, [mostActive.thread.title], 'continue');
    
    bundles.push({
      id: `bundle_continue_${mostActive.thread.id}_${Date.now()}`,
      threads: [mostActive.thread],
      score: 100, // High score for recent activity
      label,
      description: `Continue working on "${mostActive.thread.title}"`,
      defaultPrompt: `Extract key ideas and next steps from this thread`,
      preselectedThreadIds: [mostActive.thread.id],
      topicChip: topKeywords[0] ? topKeywords[0].charAt(0).toUpperCase() + topKeywords[0].slice(1) : undefined,
      sharedKeywords: topKeywords.slice(0, 5)
    });
    
    usedThreadIds.add(mostActive.thread.id);
  }

  // Suggestion type 3: Extract action plan from a thread (threads with action-oriented keywords)
  const actionKeywords = new Set(['action', 'plan', 'next', 'step', 'todo', 'task', 'do', 'implement', 'create', 'build']);
  const actionThreads = threadsWithGist
    .filter(t => !usedThreadIds.has(t.thread.id))
    .filter(t => {
      const gistLower = t.gist.toLowerCase();
      return Array.from(actionKeywords).some(kw => gistLower.includes(kw));
    })
    .sort((a, b) => b.activityTime - a.activityTime)
    .slice(0, Math.min(2, maxBundles - bundles.length));
  
  for (const actionThread of actionThreads) {
    if (bundles.length >= maxBundles) break;
    
    const topKeywords = Array.from(actionThread.keywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([kw]) => kw);
    
    bundles.push({
      id: `bundle_action_${actionThread.thread.id}_${Date.now()}`,
      threads: [actionThread.thread],
      score: 80,
      label: generateCleanTitle(topKeywords, [actionThread.thread.title], 'action'),
      description: `Extract action plan from "${actionThread.thread.title}"`,
      defaultPrompt: `Create an action plan with next steps and decisions from this thread`,
      preselectedThreadIds: [actionThread.thread.id],
      topicChip: 'Action',
      sharedKeywords: topKeywords.slice(0, 5)
    });
    
    usedThreadIds.add(actionThread.thread.id);
  }

  // Suggestion type 4: Extract open questions from a thread
  const questionKeywords = new Set(['question', 'why', 'how', 'what', 'when', 'where', 'uncertain', 'unclear', 'wonder', 'think']);
  const questionThreads = threadsWithGist
    .filter(t => !usedThreadIds.has(t.thread.id))
    .filter(t => {
      const gistLower = t.gist.toLowerCase();
      return Array.from(questionKeywords).some(kw => gistLower.includes(kw)) ||
             t.userMessages.some(m => m.content.includes('?'));
    })
    .sort((a, b) => b.activityTime - a.activityTime)
    .slice(0, Math.min(2, maxBundles - bundles.length));
  
  for (const questionThread of questionThreads) {
    if (bundles.length >= maxBundles) break;
    
    const topKeywords = Array.from(questionThread.keywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([kw]) => kw);
    
    bundles.push({
      id: `bundle_questions_${questionThread.thread.id}_${Date.now()}`,
      threads: [questionThread.thread],
      score: 75,
      label: generateCleanTitle(topKeywords, [questionThread.thread.title], 'questions'),
      description: `Extract open questions from "${questionThread.thread.title}"`,
      defaultPrompt: `Identify and synthesize open questions and uncertainties from this thread`,
      preselectedThreadIds: [questionThread.thread.id],
      topicChip: 'Questions',
      sharedKeywords: topKeywords.slice(0, 5)
    });
    
    usedThreadIds.add(questionThread.thread.id);
  }

  // Suggestion type 5: Refine a recent Page (if pages exist)
  try {
    const recentPages = await listArtifacts();
    const veryRecentPages = recentPages
      .filter(p => {
        const pageAge = now - (p.updatedAt || p.createdAt);
        return pageAge < 7 * 24 * 60 * 60 * 1000; // Within 7 days
      })
      .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
      .slice(0, Math.min(1, maxBundles - bundles.length));
    
    for (const page of veryRecentPages) {
      if (bundles.length >= maxBundles) break;
      
      // Find threads that contributed to this page
      const sourceThreadIds = page.sourceThreadIds || [];
      if (sourceThreadIds.length > 0) {
        const sourceThreads = threadsWithGist
          .filter(t => sourceThreadIds.includes(t.thread.id))
          .map(t => t.thread);
        
        if (sourceThreads.length > 0) {
          bundles.push({
            id: `bundle_refine_${page.id}_${Date.now()}`,
            threads: sourceThreads,
            score: 70,
            label: `Refine ${page.title}`,
            description: `Continue refining "${page.title}" with new insights`,
            defaultPrompt: `Update and refine this page with new ideas and decisions`,
            preselectedThreadIds: sourceThreadIds,
            topicChip: 'Refine',
            sharedKeywords: []
          });
        }
      }
    }
  } catch (error) {
    // Ignore errors loading pages
  }

  // Deduplicate: remove bundles with same type + same primary target
  const deduplicated: ThreadBundle[] = [];
  const seen = new Set<string>();
  
  for (const bundle of bundles) {
    // Create a key from label + first thread ID
    const key = `${bundle.label}:${bundle.preselectedThreadIds[0]}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduplicated.push(bundle);
    }
  }

  // Sort by score (highest first) and return up to maxBundles
  deduplicated.sort((a, b) => b.score - a.score);
  
  return deduplicated.slice(0, maxBundles);
}
