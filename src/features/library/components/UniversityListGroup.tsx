import React from 'react';
import { Building2 } from 'lucide-react';
import { InstituteRules } from '../../../types/thesis';

export interface UniversityGroupItem {
  university: string;
  institutes: InstituteRules[];
}

export interface UniversityListGroupProps {
  universityGroups: UniversityGroupItem[];
  totalFilteredCount: number;
  activeInstituteId: string;
  onSelectInstituteId: (id: string) => void;
}

export const UniversityListGroup: React.FC<UniversityListGroupProps> = ({
  universityGroups,
  totalFilteredCount,
  activeInstituteId,
  onSelectInstituteId
}) => {
  return (
    <div className="lg:col-span-4 space-y-4">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Kayıtlı Üniversiteler ({universityGroups.length})
        </h3>
        <span className="text-[10px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full">
          {totalFilteredCount} Kılavuz
        </span>
      </div>

      {universityGroups.length === 0 ? (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Eşleşen üniversite veya enstitü bulunamadı.
        </div>
      ) : (
        universityGroups.map(({ university, institutes }) => (
          <div
            key={university}
            className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-3.5 space-y-2.5 shadow-2xs"
          >
            {/* University Category Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-sm">
                  {university}
                </h4>
              </div>
              <span className="text-[10px] text-blue-700 dark:text-blue-300 font-semibold bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800/60">
                {institutes.length} enstitü
              </span>
            </div>

            {/* Institutes under this University */}
            <div className="space-y-2">
              {institutes.map((rules) => {
                const m = rules.institute_metadata;
                const isActive = m.id === activeInstituteId;

                return (
                  <div
                    key={m.id}
                    onClick={() => onSelectInstituteId(m.id)}
                    className={`p-2.5 sm:p-3 rounded-lg border transition-all cursor-pointer group ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-2 border-blue-600 dark:border-blue-500 shadow-2xs'
                        : 'bg-slate-50/70 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 hover:border-blue-400 dark:hover:border-slate-600 hover:bg-blue-50/40 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h5 className="font-semibold text-slate-900 dark:text-slate-100 text-xs truncate group-hover:text-blue-900 dark:group-hover:text-white transition-colors">
                          {m.institute}
                        </h5>
                        <span className="inline-block text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                          {m.version_year ? `${m.version_year} Kılavuzu` : 'Resmi Kılavuz'}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 group-hover:bg-blue-600 group-hover:text-white dark:group-hover:bg-blue-600 dark:group-hover:text-white'
                        }`}
                      >
                        {isActive ? 'Seçili' : 'İncele'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
