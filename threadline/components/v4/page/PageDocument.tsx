'use client';

import Link from 'next/link';
import Button from '@/components/v4/shared/Button';

interface PageDraft {
  title: string;
  one_liner: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  highlights: string[];
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
}

interface Page {
  id: string;
  title: string;
  pageDraft?: PageDraft;
  sourceThreadIds?: string[];
}

interface PageDocumentProps {
  page: Page;
  onStartChat: () => void;
}

export default function PageDocument({ page, onStartChat }: PageDocumentProps) {
  const draft = page.pageDraft;

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      {/* Title */}
      <h1 className="text-3xl font-bold text-black dark:text-zinc-50 mb-4">
        {draft?.title || page.title}
      </h1>

      {/* One-liner */}
      {draft?.one_liner && (
        <p className="text-lg text-zinc-600 dark:text-zinc-400 mb-8">
          {draft.one_liner}
        </p>
      )}

      {/* Start Chat CTA */}
      <div className="mb-8">
        <Button onClick={onStartChat} variant="primary">
          Start chat with this page
        </Button>
      </div>

      {/* Sections */}
      {draft?.sections && draft.sections.length > 0 && (
        <div className="space-y-6 mb-8">
          {draft.sections.map((section, idx) => (
            <div key={idx}>
              <h2 className="text-xl font-semibold text-black dark:text-zinc-50 mb-3">
                {section.heading}
              </h2>
              {section.paragraphs && section.paragraphs.length > 0 && (
                <div className="space-y-3 mb-3">
                  {section.paragraphs.map((para, pIdx) => (
                    <p
                      key={pIdx}
                      className="text-black dark:text-zinc-50 leading-relaxed"
                    >
                      {para}
                    </p>
                  ))}
                </div>
              )}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc list-inside space-y-1 mb-3">
                  {section.bullets.map((bullet, bIdx) => (
                    <li
                      key={bIdx}
                      className="text-black dark:text-zinc-50"
                    >
                      {bullet}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Highlights */}
      {draft?.highlights && draft.highlights.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-black dark:text-zinc-50 mb-3">
            Key Highlights
          </h2>
          <ul className="list-disc list-inside space-y-2">
            {draft.highlights.map((highlight, idx) => (
              <li key={idx} className="text-black dark:text-zinc-50">
                {highlight}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sources */}
      {(draft?.sources && draft.sources.length > 0) || (page.sourceThreadIds && page.sourceThreadIds.length > 0) ? (
        <div className="mt-8 pt-8 border-t border-zinc-200 dark:border-zinc-800">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50 mb-3">
            Sources
          </h2>
          <div className="space-y-2">
            {page.sourceThreadIds && page.sourceThreadIds.length > 0 ? (
              page.sourceThreadIds.map((threadId) => (
                <Link
                  key={threadId}
                  href={`/v4/t/${threadId}`}
                  className="block text-sm text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 hover:underline"
                >
                  Thread: {threadId}
                </Link>
              ))
            ) : (
              draft?.sources && draft.sources.map((source, idx) => (
                <Link
                  key={idx}
                  href={`/v4/t/${source.threadId}`}
                  className="block text-sm text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 hover:underline"
                >
                  Thread: {source.threadId} ({source.messageIds.length} messages)
                </Link>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
