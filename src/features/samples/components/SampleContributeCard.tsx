import React from 'react';
import { UploadCloud, Sparkles } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface SampleContributeCardProps {
  onOpenContributeModal: () => void;
}

export const SampleContributeCard: React.FC<SampleContributeCardProps> = ({
  onOpenContributeModal
}) => {
  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 border border-blue-200/80 dark:border-blue-800/60 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center space-x-3.5">
        <div className="w-10 h-10 rounded-xl bg-white dark:bg-blue-900/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 flex-shrink-0 shadow-2xs">
          <UploadCloud className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
            Kendi Üniversitenizin Resmi Şablonunu Eklemek İster misiniz?
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Enstitünüzün resmi Word (.docx) şablonunu veya kılavuz bağlantısını bize gönderin, denetim motoruna ekleyelim.
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={onOpenContributeModal}
        leftIcon={<Sparkles className="w-4 h-4 text-amber-300" />}
        className="flex-shrink-0 whitespace-nowrap shadow-xs"
      >
        <span>Şablon / Kılavuz Gönder</span>
      </Button>
    </div>
  );
};
