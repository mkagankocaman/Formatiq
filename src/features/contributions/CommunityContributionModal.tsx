import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, UploadCloud } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ContributionFormView, ContributionSuccessView } from './components';

export interface CommunityContributionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: 'guide' | 'sample';
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const CommunityContributionModal: React.FC<CommunityContributionModalProps> = ({
  isOpen,
  onClose,
  initialType = 'guide',
  onOpenLegal
}) => {
  const [type, setType] = useState<'guide' | 'sample'>(initialType);
  const [universityName, setUniversityName] = useState('');
  const [instituteName, setInstituteName] = useState('');
  const [versionYear, setVersionYear] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [contributorName, setContributorName] = useState('');
  const [contributorEmail, setContributorEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setType(initialType);
  }, [initialType]);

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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 25 * 1024 * 1024) {
        setError('Dosya boyutu 25 MB sınırını aşamaz.');
        return;
      }
      setAttachedFile(file);
      setError(null);
    }
  };

  const handleRemoveAttachment = () => {
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!universityName.trim() || !instituteName.trim()) {
      setError('Lütfen üniversite ve enstitü adını belirtiniz.');
      return;
    }
    if (!kvkkAccepted) {
      setError('Lütfen KVKK aydınlatma metnini onaylayınız.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let base64Attachment = '';
      if (attachedFile) {
        base64Attachment = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(attachedFile);
        });
      }

      await fetch('/api/community/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          universityName: universityName.trim(),
          instituteName: instituteName.trim(),
          versionYear: versionYear.trim() || undefined,
          sourceUrl: sourceUrl.trim() || undefined,
          contributorName: contributorName.trim() || undefined,
          contributorEmail: contributorEmail.trim() || undefined,
          notes: notes.trim() || undefined,
          attachmentName: attachedFile?.name,
          attachmentSize: attachedFile?.size,
          attachmentBase64: base64Attachment || undefined
        })
      }).catch((err) => {
        console.warn('Backend contribution endpoint warning:', err);
      });

      setIsSubmitted(true);
    } catch (err: any) {
      console.error('Submission error:', err);
      setIsSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const emailSubject = encodeURIComponent(
    `[Formatiq Kılavuz Katkısı] ${universityName} - ${instituteName} (${type === 'guide' ? 'Kılavuz' : 'Şablon'})`
  );

  const emailBody = encodeURIComponent(
    `Merhaba Formatiq Ekibi,\n\n` +
      `Aşağıdaki tez kılavuzu / şablonu bilgisini Formatiq kütüphanesine eklenmek üzere iletiyorum:\n\n` +
      `Katkı Türü: ${type === 'guide' ? 'Yazım Kılavuzu (PDF / Link)' : 'Resmi Word Şablonu (.docx)'}\n` +
      `Üniversite: ${universityName}\n` +
      `Enstitü: ${instituteName}\n` +
      `Kılavuz Yılı: ${versionYear || 'Belirtilmedi'}\n` +
      `Resmi Kaynak Linki: ${sourceUrl || 'Belirtilmedi'}\n` +
      `Gönderen: ${contributorName || 'Anonim'} (${contributorEmail || 'E-posta belirtilmedi'})\n\n` +
      `Eklenen Dosya: ${attachedFile ? attachedFile.name : 'Dosya eklenmedi'}\n\n` +
      `Notlar ve İstisnalar:\n${notes || 'Yok'}\n\n` +
      `Bilgilerinize sunar, iyi çalışmalar dilerim.`
  );

  const mailToUrl = `mailto:formatiq.app@gmail.com?subject=${emailSubject}&body=${emailBody}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=formatiq.app@gmail.com&su=${emailSubject}&body=${emailBody}`;

  const handleReset = () => {
    setIsSubmitted(false);
    setUniversityName('');
    setInstituteName('');
    setVersionYear('');
    setSourceUrl('');
    setNotes('');
    setAttachedFile(null);
    setKvkkAccepted(false);
    setError(null);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="contribution-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="contribution-modal-content"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-slate-800 dark:text-slate-100"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/80 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 shadow-2xs">
                  <UploadCloud className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    Kılavuz / Şablon Katkısı Gönder
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Üniversitenizin tez yazım kılavuzunu veya şablonunu topluluğa kazandırın
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon-xs"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                title="Kapat (ESC)"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 bg-white dark:bg-slate-900">
              {isSubmitted ? (
                <ContributionSuccessView
                  mailToUrl={mailToUrl}
                  gmailUrl={gmailUrl}
                  emailSubject={emailSubject}
                  emailBody={emailBody}
                  hasAttachment={!!attachedFile}
                  onReset={handleReset}
                  onClose={onClose}
                />
              ) : (
                <ContributionFormView
                  type={type}
                  setType={setType}
                  universityName={universityName}
                  setUniversityName={setUniversityName}
                  instituteName={instituteName}
                  setInstituteName={setInstituteName}
                  versionYear={versionYear}
                  setVersionYear={setVersionYear}
                  sourceUrl={sourceUrl}
                  setSourceUrl={setSourceUrl}
                  contributorName={contributorName}
                  setContributorName={setContributorName}
                  contributorEmail={contributorEmail}
                  setContributorEmail={setContributorEmail}
                  notes={notes}
                  setNotes={setNotes}
                  attachedFile={attachedFile}
                  fileInputRef={fileInputRef}
                  onFileSelect={handleFileSelect}
                  onRemoveAttachment={handleRemoveAttachment}
                  kvkkAccepted={kvkkAccepted}
                  setKvkkAccepted={setKvkkAccepted}
                  error={error}
                  onSubmit={handleSubmit}
                  onOpenLegal={onOpenLegal}
                  isSubmitting={isSubmitting}
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
