import React from 'react';
import { ShieldCheck, CheckCircle } from 'lucide-react';
import { LegalDocument } from '../../../data/legalDocuments';

export interface LegalDocViewerProps {
  document: LegalDocument;
}

export const LegalDocViewer: React.FC<LegalDocViewerProps> = ({ document: doc }) => {
  // Parse sections based on markdown headers (### ...)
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
        paragraphs: []
      };
    } else if (trimmed === '---') {
      // separator line
    } else if (trimmed) {
      currentSection.paragraphs.push(trimmed);
    }
  });

  if (currentSection.paragraphs.length > 0 || sections.length === 0) {
    sections.push(currentSection);
  }

  return (
    <div className="space-y-4">
      {/* Document Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2">
        <div>
          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
            {doc.title}
          </h4>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
            Son Güncelleme: {doc.lastUpdated} &bull; Resmi Metin
          </span>
        </div>
        <div className="flex items-center space-x-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 shrink-0 self-start sm:self-center">
          <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          <span>Yürürlükte</span>
        </div>
      </div>

      {/* Structured Sections */}
      <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        {sections.map((section, sIdx) => (
          <div
            key={sIdx}
            className="space-y-2 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80"
          >
            <h5 className="font-bold text-slate-800 dark:text-slate-100 text-xs flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"></span>
              <span>{section.title}</span>
            </h5>
            <div className="space-y-1.5">
              {section.paragraphs.map((p, pIdx) => {
                if (p.startsWith('- ')) {
                  return (
                    <div key={pIdx} className="flex items-start space-x-1.5 text-[11px] pl-1">
                      <CheckCircle className="w-3 h-3 text-blue-500 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {p.replace(/^-\s+/, '')}
                      </span>
                    </div>
                  );
                }
                return (
                  <p key={pIdx} className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                    {p}
                  </p>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Security Guarantee Footer Note */}
      <div className="p-3 bg-blue-50/60 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 rounded-xl text-[11px] text-blue-950 dark:text-blue-200 flex items-start space-x-2">
        <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <strong>İstemci Tarafı (Client-Side) Güvenlik Garantisi:</strong> Formatiq, akademik gizliliğinizi en üst düzeyde korur. Yüklediğiniz tez belgeleri tarayıcınızda yerel bellek üzerinde denetlenir ve sunucularımıza kaydedilmez.
        </div>
      </div>
    </div>
  );
};
