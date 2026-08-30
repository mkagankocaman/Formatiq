import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Building2, ChevronDown, GraduationCap, Sliders, Check } from 'lucide-react';
import { InstituteRules } from '../../../types/thesis';
import { Button } from '../../../components/ui/Button';
import { InstituteSpecsQuickCard } from './InstituteSpecsQuickCard';

export interface UniversityAccordionItemProps {
  university: string;
  institutes: InstituteRules[];
  isExpanded: boolean;
  selectedInstituteId?: string;
  openSpecsInstituteId: string | null;
  onToggleUniversity: (uni: string) => void;
  onToggleSpecs: (id: string) => void;
  onSelectInstitute: (rules: InstituteRules) => void;
  onViewDetailedGuide?: (rules: InstituteRules) => void;
}

export const UniversityAccordionItem: React.FC<UniversityAccordionItemProps> = ({
  university,
  institutes,
  isExpanded,
  selectedInstituteId,
  openSpecsInstituteId,
  onToggleUniversity,
  onToggleSpecs,
  onSelectInstitute,
  onViewDetailedGuide
}) => {
  const hasActiveInstitute = institutes.some(
    (inst) => inst.institute_metadata.id === selectedInstituteId
  );

  return (
    <div
      className={`bg-white dark:bg-slate-900 border rounded-xl transition-colors shadow-2xs overflow-hidden ${
        hasActiveInstitute
          ? 'border-blue-400 dark:border-blue-500/80 ring-1 ring-blue-500/20'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* University Accordion Trigger */}
      <button
        type="button"
        onClick={() => onToggleUniversity(university)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100/80 dark:active:bg-slate-800 transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center space-x-2.5 min-w-0">
          <div
            className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-xs font-bold transition-colors ${
              hasActiveInstitute
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm block truncate">
              {university}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0 ml-2">
          {hasActiveInstitute && (
            <span className="text-[9px] font-bold bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-md hidden xs:inline-block">
              Aktif
            </span>
          )}
          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-slate-700">
            {institutes.length} Enstitü
          </span>
          <div className="text-slate-400 dark:text-slate-500">
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ease-out transform ${
                isExpanded ? 'rotate-180 text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
              }`}
            />
          </div>
        </div>
      </button>

      {/* Expanded Institutes Sub-list */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key={`uni-content-${university}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: 'auto',
              opacity: 1,
              transition: {
                height: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
                opacity: { duration: 0.16, ease: 'easeOut' }
              }
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: {
                duration: 0.18,
                ease: [0.4, 0, 0.2, 1]
              }
            }}
            className="overflow-hidden"
          >
            <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2 space-y-1.5">
              {institutes.map((rules) => {
                const meta = rules.institute_metadata;
                const isSelected = selectedInstituteId === meta.id;
                const isSpecsOpen = openSpecsInstituteId === meta.id;

                return (
                  <div
                    key={meta.id}
                    className={`rounded-lg border transition-all ${
                      isSelected
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-400 dark:border-blue-500 shadow-2xs'
                        : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {/* Main Institute Row */}
                    <div className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-start space-x-2 min-w-0">
                        <div
                          className={`p-1.5 rounded-md shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-1.5 flex-wrap">
                            <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                              {meta.institute}
                            </h5>
                            {meta.version_year && (
                              <span className="text-[9px] bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600 font-mono">
                                {meta.version_year}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons: Specs & Select */}
                      <div className="flex items-center space-x-1.5 self-end sm:self-center shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => onToggleSpecs(meta.id)}
                          className={
                            isSpecsOpen
                              ? '!bg-blue-50 dark:!bg-blue-950/80 hover:!bg-blue-100 dark:hover:!bg-blue-900/60 !text-blue-700 dark:!text-blue-300 hover:!text-blue-800 dark:hover:!text-blue-200 !border-blue-300 dark:!border-blue-700 font-semibold transition-colors'
                              : '!bg-slate-100 dark:!bg-slate-800 hover:!bg-slate-200 dark:hover:!bg-slate-700 !text-slate-700 dark:!text-slate-200 hover:!text-slate-900 dark:hover:!text-white !border-slate-200 dark:!border-slate-700 hover:!border-slate-300 dark:hover:!border-slate-600 font-medium transition-colors'
                          }
                          leftIcon={
                            <Sliders
                              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                isSpecsOpen ? 'rotate-90 text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            />
                          }
                          title="Kılavuz Biçim Özellikleri"
                        >
                          <span>Özellikler</span>
                        </Button>

                        <Button
                          type="button"
                          variant={isSelected ? 'primary' : 'secondary'}
                          size="xs"
                          onClick={() => onSelectInstitute(rules)}
                          className={
                            isSelected
                              ? '!bg-blue-600 hover:!bg-blue-700 !text-white font-bold !border-blue-600'
                              : '!bg-slate-100 dark:bg-slate-800 hover:!bg-blue-600 dark:hover:!bg-blue-600 hover:!text-white dark:hover:!text-white !text-slate-800 dark:!text-slate-200 font-bold !border-slate-200 dark:border-slate-700 hover:!border-blue-600 dark:hover:!border-blue-600 transition-all'
                          }
                          leftIcon={isSelected ? <Check className="w-3.5 h-3.5" /> : undefined}
                        >
                          {isSelected ? 'Seçili' : 'Seç →'}
                        </Button>
                      </div>
                    </div>

                    {/* Collapsible Guideline Specifications Panel */}
                    <AnimatePresence initial={false}>
                      {isSpecsOpen && (
                        <motion.div
                          key={`specs-content-${meta.id}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{
                            height: 'auto',
                            opacity: 1,
                            transition: {
                              height: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
                              opacity: { duration: 0.16, ease: 'easeOut' }
                            }
                          }}
                          exit={{
                            height: 0,
                            opacity: 0,
                            transition: {
                              duration: 0.18,
                              ease: [0.4, 0, 0.2, 1]
                            }
                          }}
                          className="overflow-hidden"
                        >
                          <InstituteSpecsQuickCard
                            rules={rules}
                            onViewDetailedGuide={onViewDetailedGuide}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
