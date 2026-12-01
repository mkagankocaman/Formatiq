import React, { useMemo } from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

export interface ComparisonMetricRow {
  label: string;
  detected: string;
  required: string;
  status: 'pass' | 'warning' | 'fail' | 'unknown';
  category: string;
}

export interface MetricsComparisonProps {
  metrics: ComparisonMetricRow[];
}

export const MetricsComparison: React.FC<MetricsComparisonProps> = ({ metrics }) => {
  const groupedMetrics = useMemo(() => {
    const groups: Array<{ category: string; items: ComparisonMetricRow[] }> = [];
    const indexMap = new Map<string, number>();

    metrics.forEach((item) => {
      const existingIdx = indexMap.get(item.category);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(item);
      } else {
        indexMap.set(item.category, groups.length);
        groups.push({ category: item.category, items: [item] });
      }
    });

    return groups;
  }, [metrics]);

  return (
    <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
      <div className="px-3.5 py-3 sm:px-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Belgeden Okunan Değerler ve Hedef Kurallar
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Yüklenen belgenin OpenXML özellikleri ile 01–06 kural kategorileri karşılaştırılır.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[560px] text-left text-[13px] border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/20 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <th className="py-2.5 px-3.5 sm:px-4">Özellik</th>
              <th className="py-2.5 px-3.5 sm:px-4">Belgede Tespit Edilen</th>
              <th className="py-2.5 px-3.5 sm:px-4">Hedef Kural</th>
              <th className="py-2.5 px-3.5 sm:px-4 text-right">Durum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {groupedMetrics.map((group) => (
              <React.Fragment key={group.category}>
                <tr className="bg-zinc-50/90 dark:bg-zinc-900/60 border-y border-zinc-200/80 dark:border-zinc-800/80">
                  <td
                    colSpan={4}
                    className="py-2 px-3.5 sm:px-4 text-[11px] font-semibold tracking-wide text-zinc-700 dark:text-zinc-300"
                  >
                    {group.category}
                  </td>
                </tr>
                {group.items.map((item, idx) => (
                  <tr
                    key={`${group.category}-${item.label}-${idx}`}
                    className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <td className="py-2.5 px-3.5 sm:px-4">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{item.label}</div>
                    </td>
                    <td className="py-2.5 px-3.5 sm:px-4 font-mono text-xs text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {item.detected}
                    </td>
                    <td className="py-2.5 px-3.5 sm:px-4 font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {item.required}
                    </td>
                    <td className="py-2.5 px-3.5 sm:px-4 text-right whitespace-nowrap">
                      {item.status === 'pass' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Uyumlu
                        </span>
                      ) : item.status === 'warning' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5" /> Uyarı
                        </span>
                      ) : item.status === 'fail' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                          <XCircle className="w-3.5 h-3.5" /> Uyumsuz
                        </span>
                      ) : (
                        <span className="text-zinc-400 dark:text-zinc-600 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
