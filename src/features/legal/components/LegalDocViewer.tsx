import React from 'react';
import { LegalDocument } from '../../../data/legalDocuments';
import { useLanguage } from '../../../i18n';

export interface LegalDocViewerProps {
  document: LegalDocument;
}

export const LegalDocViewer: React.FC<LegalDocViewerProps> = ({ document: doc }) => {
  const { t } = useLanguage();
  const lines = doc.content.split('\n');
  const sections: { title: string; paragraphs: string[] }[] = [];
  let currentSection = { title: doc.title, paragraphs: [] as string[] };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('### ')) {
      if (currentSection.paragraphs.length > 0 || currentSection.title !== doc.title) {
        sections.push(currentSection);
      }
      currentSection = {
        title: trimmed.replace(/^###\s+/, ''),
        paragraphs: [],
      };
    } else if (trimmed !== '---' && trimmed) {
      currentSection.paragraphs.push(trimmed);
    }
  });

  if (currentSection.paragraphs.length > 0 || sections.length === 0) {
    sections.push(currentSection);
  }

  return (
    <div className="space-y-4">
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          {doc.title}
        </h4>
        <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
          {t.legal.lastUpdatedPrefix} {doc.lastUpdated}
        </span>
      </div>

      <div className="space-y-3 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
        {sections.map((section, sIdx) => (
          <div
            key={sIdx}
            className="space-y-1.5 bg-zinc-50 dark:bg-zinc-900/60 p-3.5 rounded-md border border-zinc-200/80 dark:border-zinc-800"
          >
            <h5 className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs">
              {section.title}
            </h5>
            <div className="space-y-1.5">
              {section.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-zinc-600 dark:text-zinc-400 text-xs leading-relaxed">
                  {p.startsWith('- ') ? `• ${p.slice(2)}` : p}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
