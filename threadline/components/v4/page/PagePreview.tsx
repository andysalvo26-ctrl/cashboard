'use client';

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

interface PagePreviewProps {
  draft: PageDraft;
}

export default function PagePreview({ draft }: PagePreviewProps) {
  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6">
      <h3 className="text-xl font-semibold text-black dark:text-zinc-50 mb-2">
        {draft.title}
      </h3>
      {draft.one_liner && (
        <p className="text-zinc-600 dark:text-zinc-400 mb-4">{draft.one_liner}</p>
      )}
      {draft.sections && draft.sections.length > 0 && (
        <div className="space-y-4">
          {draft.sections.map((section, idx) => (
            <div key={idx}>
              <h4 className="font-medium text-black dark:text-zinc-50 mb-2">
                {section.heading}
              </h4>
              {section.paragraphs && section.paragraphs.length > 0 && (
                <div className="space-y-2">
                  {section.paragraphs.map((para, pIdx) => (
                    <p key={pIdx} className="text-sm text-black dark:text-zinc-50">
                      {para}
                    </p>
                  ))}
                </div>
              )}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc list-inside space-y-1">
                  {section.bullets.map((bullet, bIdx) => (
                    <li key={bIdx} className="text-sm text-black dark:text-zinc-50">
                      {bullet}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
      {draft.highlights && draft.highlights.length > 0 && (
        <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <h4 className="font-medium text-black dark:text-zinc-50 mb-2">Key Highlights</h4>
          <ul className="list-disc list-inside space-y-1">
            {draft.highlights.map((highlight, idx) => (
              <li key={idx} className="text-sm text-black dark:text-zinc-50">
                {highlight}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
