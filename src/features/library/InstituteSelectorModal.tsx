import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Building2, Search, GraduationCap } from 'lucide-react';
import { ALL_INSTITUTES } from '../../data/instituteRules';
import { InstituteRules, ThesisDegreeType } from '../../types/thesis';
import { useThesisStore } from '../../store/useThesisStore';
import { Button } from '../../components/ui/Button';
import { UniversityAccordionItem } from './components';

export interface InstituteSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedInstitute: InstituteRules | null;
  onSelectInstitute: (rules: InstituteRules) => void;
  onViewDetailedGuide?: (rules: InstituteRules) => void;
}

export const InstituteSelectorModal: React.FC<InstituteSelectorModalProps> = ({
  isOpen,
  onClose,
  selectedInstitute,
  onSelectInstitute,
  onViewDetailedGuide
}) => {
  const degreeType = useThesisStore((s) => s.degreeType);
  const setDegreeType = useThesisStore((s) => s.setDegreeType);

  const [searchTerm, setSearchTerm] = useState('');

  const [expandedUnis, setExpandedUnis] = useState<Record<string, boolean>>(() => {
    if (selectedInstitute) {
      return { [selectedInstitute.institute_metadata.university]: true };
    }
    return {};
  });

  const [openSpecsInstituteId, setOpenSpecsInstituteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const allRulesList = useMemo(() => Object.values(ALL_INSTITUTES), []);

  const universityGroups = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const map = new Map<string, InstituteRules[]>();

    allRulesList.forEach((rules) => {
      const meta = rules.institute_metadata;
      const matchesSearch =
        !term ||
        meta.university.toLowerCase().includes(term) ||
        meta.institute.toLowerCase().includes(term) ||
        (meta.version_year && meta.version_year.toString().includes(term));

      if (matchesSearch) {
        if (!map.has(meta.university)) {
          map.set(meta.university, []);
        }
        map.get(meta.university)!.push(rules);
      }
    });

    return Array.from(map.entries()).map(([university, institutes]) => ({
      university,
      institutes
    }));
  }, [allRulesList, searchTerm]);

  const toggleUniversity = (uni: string) => {
    setExpandedUnis((prev) => ({
      ...prev,
      [uni]: !prev[uni]
    }));
  };

  const toggleSpecs = (id: string) => {
    setOpenSpecsInstituteId((prev) => (prev === id ? null : id));
  };

  const areAllExpanded = useMemo(() => {
    if (universityGroups.length === 0) return false;
    return universityGroups.every((g) => expandedUnis[g.university] || searchTerm.trim() !== '');
  }, [universityGroups, expandedUnis, searchTerm]);

  const toggleAll = () => {
    const nextState: Record<string, boolean> = {};
    const shouldExpand = !areAllExpanded;
    universityGroups.forEach((g) => {
      nextState[g.university] = shouldExpand;
    });
    setExpandedUnis(nextState);
  };

  const handleSelectAndClose = (rules: InstituteRules) => {
    onSelectInstitute(rules);
    onClose();
  };

  const handleDetailedGuideAndClose = (rules: InstituteRules) => {
    onViewDetailedGuide?.(rules);
    onClose();
  };

  const handleDegreeChange = (type: ThesisDegreeType) => {
    setDegreeType(type);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="institute-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          style={{ willChange: 'opacity' }}
        >
          <motion.div
            key="institute-modal-content"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            style={{ willChange: 'transform, opacity' }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-slate-800 dark:text-slate-100 transform-gpu"
          >
            {/* Header */}
            <div className="px-4 py-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 shadow-2xs">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate leading-tight">
                    Enstitü Tez Kılavuzu ve Derece Seçimi
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                    Tez derecenizi belirleyip üniversite/enstitü kılavuzunu aktif yapın
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0 ml-2">
                <Button type="button" variant="secondary" size="xs" onClick={toggleAll}>
                  <span className="hidden sm:inline">
                    {areAllExpanded ? 'Tümünü Daralt' : 'Tümünü Genişlet'}
                  </span>
                  <span className="sm:hidden">{areAllExpanded ? 'Daralt' : 'Genişlet'}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={onClose}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800"
                  title="Kapat (ESC)"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Mandatory Degree Level Selector Bar */}
            <div className="px-3 py-2.5 sm:px-4 border-b border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Tez Derecesi (Zorunlu):
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Tez Derecesi"
                className="inline-flex p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl border border-slate-300/60 dark:border-slate-700"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={degreeType === 'master'}
                  onClick={() => handleDegreeChange('master')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    degreeType === 'master'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Yüksek Lisans Tezi
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={degreeType === 'doctorate'}
                  onClick={() => handleDegreeChange('doctorate')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    degreeType === 'doctorate'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Doktora Tezi
                </button>
              </div>
            </div>

            {/* Search Bar */}
            <div className="p-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 shrink-0">
              <div className="relative w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Üniversite veya enstitü ara... (Örn: Gazi, Selçuk, SBE)"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                    title="Aramayı Temizle"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Universities & Institutes List */}
            <div className="p-3 sm:p-4 overflow-y-auto space-y-2 flex-1 min-h-0 bg-slate-50/40 dark:bg-slate-950/60">
              {universityGroups.length === 0 ? (
                <div className="text-center py-10 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 space-y-2">
                  <Building2 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <h4 className="font-bold text-slate-700 dark:text-slate-200 text-xs">
                    Eşleşen Kılavuz Bulunamadı
                  </h4>
                  <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                    "{searchTerm}" aramasına uygun üniversite veya enstitü kaydı bulunamadı.
                  </p>
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="mt-1 text-[11px] text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer"
                    >
                      Aramayı Temizle
                    </button>
                  )}
                </div>
              ) : (
                universityGroups.map(({ university, institutes }) => (
                  <UniversityAccordionItem
                    key={university}
                    university={university}
                    institutes={institutes}
                    isExpanded={searchTerm.trim() !== '' || !!expandedUnis[university]}
                    selectedInstituteId={selectedInstitute?.institute_metadata.id}
                    openSpecsInstituteId={openSpecsInstituteId}
                    onToggleUniversity={toggleUniversity}
                    onToggleSpecs={toggleSpecs}
                    onSelectInstitute={handleSelectAndClose}
                    onViewDetailedGuide={handleDetailedGuideAndClose}
                  />
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
