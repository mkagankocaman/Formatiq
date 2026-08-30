import React, { useState } from 'react';
import { SAMPLE_THESES } from '../../data/sampleTheses';
import { ALL_INSTITUTES } from '../../data/instituteRules';
import { SampleDocument, InstituteRules } from '../../types/thesis';
import { AuditService } from '../../services/auditService';
import { CommunityContributionModal } from '../contributions';
import {
  SampleThesesHeader,
  SampleThesisCard,
  SampleContributeCard,
  SampleDocxPreviewModal
} from './components';

export interface SampleThesesViewProps {
  onSelectSample: (sample: SampleDocument) => void;
  onOpenLegal?: (docId: 'kvkk' | 'privacy' | 'terms') => void;
}

export const SampleThesesView: React.FC<SampleThesesViewProps> = ({
  onSelectSample,
  onOpenLegal
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [previewSample, setPreviewSample] = useState<SampleDocument | null>(null);
  const [previewDocxSource, setPreviewDocxSource] = useState<Blob | string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const filteredSamples = SAMPLE_THESES.filter((sample) => {
    const q = searchQuery.toLowerCase();
    const uni = ALL_INSTITUTES[sample.universityId]?.institute_metadata.university.toLowerCase() || '';
    return sample.title.toLowerCase().includes(q) || sample.description.toLowerCase().includes(q) || uni.includes(q);
  });

  const handleDownloadDocx = async (sample: SampleDocument) => {
    try {
      setDownloadingId(sample.id);
      let blob: Blob;

      if (sample.fileUrl) {
        const res = await fetch(sample.fileUrl);
        blob = await res.blob();
      } else {
        const matchedRules: InstituteRules | undefined = ALL_INSTITUTES[sample.universityId];
        blob = await AuditService.generateSampleDocx(sample, matchedRules);
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sample.title}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading docx:', err);
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePreviewDocx = async (sample: SampleDocument) => {
    setPreviewSample(sample);
    setPreviewDocxSource(null);

    try {
      if (sample.fileUrl) {
        setPreviewDocxSource(sample.fileUrl);
      } else {
        const matchedRules: InstituteRules | undefined = ALL_INSTITUTES[sample.universityId];
        const blob = await AuditService.generateSampleDocx(sample, matchedRules);
        setPreviewDocxSource(blob);
      }
    } catch (err) {
      console.error('Error generating preview docx:', err);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-12">
      {/* Header and Search */}
      <SampleThesesHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filteredCount={filteredSamples.length}
        onOpenContributeModal={() => setIsContributeModalOpen(true)}
      />

      {/* Grid of Verified Official Sample Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {filteredSamples.map((sample) => (
          <SampleThesisCard
            key={sample.id}
            sample={sample}
            onSelectSample={onSelectSample}
            onPreviewDocx={handlePreviewDocx}
            onDownloadDocx={handleDownloadDocx}
            downloadingId={downloadingId}
          />
        ))}
      </div>

      {/* Contribute Banner */}
      <SampleContributeCard onOpenContributeModal={() => setIsContributeModalOpen(true)} />

      {/* Live Docx Preview Modal */}
      <SampleDocxPreviewModal
        sample={previewSample}
        docxSource={previewDocxSource}
        onClose={() => setPreviewSample(null)}
        onSelectSample={onSelectSample}
        onDownloadDocx={handleDownloadDocx}
        isDownloading={downloadingId === previewSample?.id}
      />

      {/* Community Contribution Modal */}
      <CommunityContributionModal
        isOpen={isContributeModalOpen}
        onClose={() => setIsContributeModalOpen(false)}
        initialType="sample"
        onOpenLegal={onOpenLegal}
      />
    </div>
  );
};
