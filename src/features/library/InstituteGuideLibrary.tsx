import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ALL_INSTITUTES } from '../../data/instituteRules';
import { InstituteRules } from '../../types/thesis';
import { CommunityContributionModal } from '../contributions';
import { InstituteLibraryHeader, UniversityListGroup, InstituteSpecsPanel } from './components';

export interface InstituteGuideLibraryProps {
  onSelectInstitute: (rules: InstituteRules) => void;
  selectedInstituteId?: string;
  onOpenLegal?: (docId: 'kvkk' | 'privacy' | 'terms') => void;
}

export const InstituteGuideLibrary: React.FC<InstituteGuideLibraryProps> = ({
  onSelectInstitute,
  selectedInstituteId,
  onOpenLegal
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const allKeys = Object.keys(ALL_INSTITUTES);
  const [activeInstituteId, setActiveInstituteId] = useState<string>(selectedInstituteId || allKeys[0] || 'gazi_ebe');
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);

  const scrollToDetails = useCallback(() => {
    if (detailsRef.current) {
      detailsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    if (selectedInstituteId && ALL_INSTITUTES[selectedInstituteId]) {
      setActiveInstituteId(selectedInstituteId);
      const timer = setTimeout(() => {
        scrollToDetails();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [selectedInstituteId, scrollToDetails]);

  const activeRules = ALL_INSTITUTES[activeInstituteId] || ALL_INSTITUTES[allKeys[0]] || ALL_INSTITUTES.gazi_ebe;

  const term = searchTerm.trim().toLowerCase();
  const allRules = Object.values(ALL_INSTITUTES);

  const filteredInstitutes = allRules.filter((rules) => {
    if (!term) return true;
    const m = rules.institute_metadata;
    return (
      m.university.toLowerCase().includes(term) ||
      m.institute.toLowerCase().includes(term) ||
      (m.version_year && m.version_year.toString().includes(term))
    );
  });

  const universityGroupsMap = new Map<string, InstituteRules[]>();
  filteredInstitutes.forEach((rules) => {
    const uni = rules.institute_metadata.university;
    if (!universityGroupsMap.has(uni)) {
      universityGroupsMap.set(uni, []);
    }
    universityGroupsMap.get(uni)!.push(rules);
  });

  const universityGroups = Array.from(universityGroupsMap.entries()).map(([university, institutes]) => ({
    university,
    institutes
  }));

  const handleSelectInstituteId = (id: string) => {
    setActiveInstituteId(id);
    if (window.innerWidth < 1024) {
      setTimeout(scrollToDetails, 50);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-12">
      {/* Header Banner & Search */}
      <InstituteLibraryHeader
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onOpenContributeModal={() => setIsContributeModalOpen(true)}
      />

      {/* Main Grid: Left List, Right Detailed Specifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <UniversityListGroup
          universityGroups={universityGroups}
          totalFilteredCount={filteredInstitutes.length}
          activeInstituteId={activeInstituteId}
          onSelectInstituteId={handleSelectInstituteId}
        />

        <InstituteSpecsPanel
          activeRules={activeRules}
          onSelectInstitute={onSelectInstitute}
          detailsRef={detailsRef}
        />
      </div>

      {/* Community Contribution Modal */}
      <CommunityContributionModal
        isOpen={isContributeModalOpen}
        onClose={() => setIsContributeModalOpen(false)}
        initialType="guide"
        onOpenLegal={onOpenLegal}
      />
    </div>
  );
};
