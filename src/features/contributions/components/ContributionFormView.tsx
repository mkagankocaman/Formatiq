import React from 'react';
import {
  FileText,
  UploadCloud,
  FileCheck,
  Trash2,
  Lock,
  Building2,
  Calendar,
  Send,
  Info
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ContributionFormViewProps {
  type: 'guide' | 'sample';
  setType: (type: 'guide' | 'sample') => void;
  universityName: string;
  setUniversityName: (val: string) => void;
  instituteName: string;
  setInstituteName: (val: string) => void;
  versionYear: string;
  setVersionYear: (val: string) => void;
  sourceUrl: string;
  setSourceUrl: (val: string) => void;
  contributorName: string;
  setContributorName: (val: string) => void;
  contributorEmail: string;
  setContributorEmail: (val: string) => void;
  notes: string;
  setNotes: (val: string) => void;
  attachedFile: File | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAttachment: () => void;
  kvkkAccepted: boolean;
  setKvkkAccepted: (val: boolean) => void;
  error: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
  isSubmitting?: boolean;
}

export const ContributionFormView: React.FC<ContributionFormViewProps> = ({
  type,
  setType,
  universityName,
  setUniversityName,
  instituteName,
  setInstituteName,
  versionYear,
  setVersionYear,
  sourceUrl,
  setSourceUrl,
  contributorName,
  setContributorName,
  contributorEmail,
  setContributorEmail,
  notes,
  setNotes,
  attachedFile,
  fileInputRef,
  onFileSelect,
  onRemoveAttachment,
  kvkkAccepted,
  setKvkkAccepted,
  error,
  onSubmit,
  onOpenLegal,
  isSubmitting
}) => {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* 1. Contribution Type Toggle */}
      <div>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
          Katkı Türü <span className="text-red-500">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('guide')}
            className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center space-x-2 cursor-pointer ${
              type === 'guide'
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-700 dark:text-blue-300 shadow-2xs'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tez Yazım Kılavuzu (PDF / Link)</span>
          </button>

          <button
            type="button"
            onClick={() => setType('sample')}
            className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center space-x-2 cursor-pointer ${
              type === 'sample'
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-700 dark:text-blue-300 shadow-2xs'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Resmi Tez Şablonu (.docx)</span>
          </button>
        </div>
      </div>

      {/* 2. University & Institute Name */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Üniversite Adı <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              required
              placeholder="Örn: Gazi Üniversitesi"
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-2xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Enstitü Adı <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="Örn: Eğitim Bilimleri Enstitüsü"
            value={instituteName}
            onChange={(e) => setInstituteName(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-2xs"
          />
        </div>
      </div>

      {/* 3. Year & Official URL */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Kılavuz Yılı / Versiyonu
          </label>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Örn: 2024"
              value={versionYear}
              onChange={(e) => setVersionYear(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-2xs"
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Resmi Enstitü Web Sitesi / Kılavuz URL'si
          </label>
          <input
            type="url"
            placeholder="https://ebe.gazi.edu.tr/tez-yazim-kilavuzu"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-2xs"
          />
        </div>
      </div>

      {/* 4. File Attachment Dropzone */}
      <div>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
          Dosya Eki (İsteğe Bağlı: .pdf, .docx, .doc, .zip)
        </label>
        <input
          type="file"
          ref={fileInputRef}
          onChange={onFileSelect}
          accept=".pdf,.docx,.doc,.zip"
          className="hidden"
        />

        {attachedFile ? (
          <div className="flex items-center justify-between p-2.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-xl">
            <div className="flex items-center space-x-2 min-w-0">
              <FileCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                  {attachedFile.name}
                </span>
                <span className="text-[10px] text-slate-500">
                  {(attachedFile.size / 1024).toFixed(1)} KB
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onRemoveAttachment}
              className="p-1 text-red-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded cursor-pointer"
              title="Dosyayı Kaldır"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 rounded-xl p-3 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-800/40"
          >
            <UploadCloud className="w-5 h-5 text-slate-400 dark:text-slate-500 mx-auto mb-1" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Kılavuz PDF'i veya Şablon .docx Dosyasını Seçmek İçin Tıklayın
            </span>
            <p className="text-[10px] text-slate-400 mt-0.5">Maksimum 25 MB</p>
          </div>
        )}
      </div>

      {/* 5. Contributor Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Adınız / Unvanınız (İsteğe Bağlı)
          </label>
          <input
            type="text"
            placeholder="Örn: Arş. Gör. Ahmet Yılmaz"
            value={contributorName}
            onChange={(e) => setContributorName(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-2xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            İletişim E-Postanız (İsteğe Bağlı)
          </label>
          <input
            type="email"
            placeholder="ornek@universite.edu.tr"
            value={contributorEmail}
            onChange={(e) => setContributorEmail(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-2xs"
          />
        </div>
      </div>

      {/* 6. Notes */}
      <div>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
          Eklemek İstediğiniz Notlar veya Özel İstisnalar (İsteğe Bağlı)
        </label>
        <textarea
          rows={2}
          placeholder="Örn: Bu enstitüde sol marj 3.5 cm yerine 4.0 cm'dir, APA 7 kuralları geçerlidir..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all resize-none shadow-2xs"
        />
      </div>

      {/* 7. KVKK Checkbox & Privacy */}
      <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
        <label className="flex items-start space-x-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={kvkkAccepted}
            onChange={(e) => setKvkkAccepted(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <span className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
            Paylaştığım kılavuz/şablon bilgilerinin kamuya açık resmi üniversite kaynaklarına ait olduğunu,{' '}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenLegal?.('kvkk');
              }}
              className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
            >
              KVKK Aydınlatma Metni
            </button>
            'ni okuduğumu ve kabul ettiğimi onaylıyorum.
          </span>
        </label>
      </div>

      {error && (
        <div className="p-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-xs flex items-center space-x-2">
          <Info className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Submit Button */}
      <div className="pt-2">
        <Button
          type="submit"
          variant="primary"
          size="md"
          className="w-full shadow-xs"
          isLoading={isSubmitting}
          leftIcon={<Send className="w-4 h-4" />}
        >
          <span>Katkıyı Gönder / E-Posta Oluştur</span>
        </Button>
      </div>
    </form>
  );
};
