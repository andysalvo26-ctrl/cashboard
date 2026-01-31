import { NextResponse } from 'next/server';
import { createThread, addMessage, getAllThreads, getAllMessages } from '@/lib/threads';
import { createArtifact } from '@/lib/artifacts';
import { promises as fs } from 'fs';
import path from 'path';
import { safeWrite } from '@/lib/safe-fs';

const THREADS_FILE = path.join(process.cwd(), 'threads.json');
const MESSAGES_FILE = path.join(process.cwd(), 'messages.json');
const ARTIFACTS_FILE = path.join(process.cwd(), 'artifacts.json');
const ARTIFACT_ITEMS_FILE = path.join(process.cwd(), 'artifact_items.json');

const BASE_TIME = 1704067200000; // 2024-01-01 00:00:00 UTC

const THREAD_TITLES = [
  'Machine Learning in Sports Analysis',
  'Sustainable Energy Solutions',
  'Remote Work Productivity Tools',
  'Climate Change Adaptation Strategies',
  'Digital Privacy and Security',
  'Healthcare Innovation Trends',
  'Urban Planning for Smart Cities',
  'Educational Technology Evolution',
  'Food Security and Agriculture',
  'Space Exploration Technologies',
  'Renewable Energy Storage',
  'Mental Health Support Systems',
  'Cybersecurity Best Practices',
  'Sustainable Transportation',
  'Artificial Intelligence Ethics',
  'Clean Water Access Solutions',
  'Financial Inclusion Technologies',
  'Disaster Preparedness Planning',
  'Cultural Heritage Preservation',
  'Social Media Impact Analysis',
];

const PAGE_TITLES = [
  'Synthesis: AI and Ethics',
  'Energy Transition Overview',
  'Remote Work Best Practices',
  'Climate Action Framework',
  'Privacy Protection Guide',
  'Healthcare Innovation Summary',
  'Smart City Planning',
  'EdTech Trends Analysis',
];

const MESSAGE_TEMPLATES = [
  { user: 'What are the key challenges in this field?', assistant: 'The main challenges include scalability, resource constraints, and the need for interdisciplinary collaboration. Each area requires careful consideration of technical, social, and economic factors.' },
  { user: 'Can you provide examples of successful implementations?', assistant: 'Several successful implementations have emerged, including pilot programs in various regions. These demonstrate the feasibility of the approach and provide valuable lessons for broader adoption.' },
  { user: 'What are the potential risks and how can they be mitigated?', assistant: 'Potential risks include technical failures, resource limitations, and resistance to change. Mitigation strategies involve phased rollouts, stakeholder engagement, and robust monitoring systems.' },
  { user: 'How does this compare to traditional approaches?', assistant: 'Compared to traditional approaches, this method offers improved efficiency, better scalability, and enhanced user experience. However, it requires careful planning and adequate resources.' },
  { user: 'What are the next steps for implementation?', assistant: 'Next steps include conducting feasibility studies, securing necessary resources, engaging stakeholders, and developing a detailed implementation plan with clear milestones and success metrics.' },
  { user: 'What research supports these recommendations?', assistant: 'Research from multiple institutions supports these recommendations, including peer-reviewed studies and real-world case studies. The evidence base continues to grow as more implementations are documented.' },
  { user: 'How can we measure success?', assistant: 'Success can be measured through key performance indicators such as adoption rates, user satisfaction, efficiency gains, and achievement of stated objectives. Regular monitoring and evaluation are essential.' },
  { user: 'What are the long-term implications?', assistant: 'Long-term implications include potential transformation of existing systems, emergence of new opportunities, and the need for ongoing adaptation. Strategic planning is crucial for sustainable outcomes.' },
];

async function clearData() {
  const files = [THREADS_FILE, MESSAGES_FILE, ARTIFACTS_FILE, ARTIFACT_ITEMS_FILE];
  for (const file of files) {
    try {
      await fs.unlink(file);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
}

export async function POST() {
  // Only allow in development
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { ok: false, error: 'Seed endpoint only available in development' },
      { status: 403 }
    );
  }
  
  try {
    // Clear existing data
    await clearData();
    
    // Create threads
    const threads = [];
    for (let i = 0; i < 20; i++) {
      const title = THREAD_TITLES[i % THREAD_TITLES.length];
      const thread = await createThread(title, undefined, 'balanced');
      threads.push({ id: thread.id, title: thread.title });
    }
    
    // Create messages
    let messageCount = 0;
    for (const thread of threads) {
      const messageCountForThread = 8 + (thread.id.charCodeAt(thread.id.length - 1) % 5);
      for (let i = 0; i < messageCountForThread; i++) {
        const template = MESSAGE_TEMPLATES[i % MESSAGE_TEMPLATES.length];
        await addMessage(thread.id, 'user', template.user);
        await addMessage(thread.id, 'assistant', template.assistant);
        messageCount += 2;
      }
    }
    
    // Create pages
    const pages = [];
    for (let i = 0; i < 8; i++) {
      const title = PAGE_TITLES[i % PAGE_TITLES.length];
      const selectedThreads = threads.slice(i * 2, i * 2 + 2 + (i % 2));
      
      const pageDraft = {
        title,
        one_liner: `A comprehensive overview of ${title.toLowerCase()}`,
        sections: [
          {
            heading: 'Key Points',
            paragraphs: [`This section covers the main aspects of ${title.toLowerCase()}.`],
            bullets: [
              `Important consideration: ${selectedThreads[0]?.title || 'Topic A'}`,
              `Another key point: ${selectedThreads[1]?.title || 'Topic B'}`,
            ],
          },
          {
            heading: 'Analysis',
            paragraphs: [`Detailed analysis reveals several important patterns and trends.`],
          },
        ],
        highlights: [
          `Key highlight from ${selectedThreads[0]?.title || 'source'}`,
          `Important insight from ${selectedThreads[1]?.title || 'source'}`,
        ],
      };
      
      const artifact = await createArtifact({ title, pageDraft });
      pages.push({ id: artifact.id, title: artifact.title });
    }
    
    // Attach pages to threads
    const threadsData = JSON.parse(
      await fs.readFile(THREADS_FILE, 'utf-8').catch(() => '{}')
    );
    
    for (let i = 0; i < 2; i++) {
      if (threads[i] && pages[i] && threadsData[threads[i].id]) {
        threadsData[threads[i].id].attachedPageIds = [pages[i].id];
        if (pages[i + 1]) {
          threadsData[threads[i].id].attachedPageIds.push(pages[i + 1].id);
        }
      }
    }
    
    await safeWrite(THREADS_FILE, JSON.stringify(threadsData, null, 2));
    
    const allMessages = await getAllMessages();
    
    return NextResponse.json({
      ok: true,
      message: 'Seed data created successfully',
      stats: {
        threads: threads.length,
        messages: allMessages.length,
        pages: pages.length,
      },
    });
  } catch (error: any) {
    console.error('[SEED-API] Error:', error);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to seed data' },
      { status: 500 }
    );
  }
}

