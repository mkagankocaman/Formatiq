import React, { useState } from 'react';
import { CheckCircle2, Copy, Check, ExternalLink, Mail, ShieldCheck } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface ContributionSuccessViewProps {
  mailToUrl: string;
  gmailUrl: string;
  emailSubject: string;
  emailBody: string;
  hasAttachment: boolean;
  onReset: () => void;
  onClose: () => void;
}

export const ContributionSuccessView: React.FC<ContributionSuccessViewProps> = ({
  mailToUrl,
  gmailUrl,
  emailSubject,
  emailBody,
  hasAttachment,
  onReset,
  onClose
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = () => {
    const fullText = `Kime: formatiq.app@gmail.com\nKonu: ${emailSubject}\n\n${emailBody}`;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="py-6 px-4 sm:px-6 text-center space-y-4">
      <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-2xs">
        <CheckCircle2 className="w-6 h-6" />
      </div>

      <div className="space-y-1">
        <h4 className="text-base font-bold text-slate-900 dark:text-white">
          Katkı E-Postası Hazırlandı!
        </h4>
        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          Katkınız için teşekkürler! Bilgileri ekibimize ulaştırmak için aşağıdaki yöntemlerden birini seçebilirsiniz:
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
        <a
          href={gmailUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs transition-colors shadow-xs flex items-center justify-center space-x-1.5 cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Gmail'de Aç ve Gönder</span>
        </a>

        <a
          href={mailToUrl}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs transition-colors shadow-xs flex items-center justify-center space-x-1.5 cursor-pointer"
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Varsayılan E-Posta İstemcisiyle Aç</span>
        </a>

        <button
          type="button"
          onClick={handleCopyEmail}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold text-xs transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Kopyalandı!' : 'Metni Kopyala'}</span>
        </button>
      </div>

      {hasAttachment && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg p-2.5 text-[11px] text-amber-800 dark:text-amber-300 text-left">
          <strong>Önemli Not:</strong> Web güvenlik protokolleri gereği seçtiğiniz dosya e-postanıza otomatik olarak eklenemez. Lütfen açılan e-posta penceresinde ilgili dosyayı el ile ek olarak ekleyiniz.
        </div>
      )}

      {/* Verification Notice */}
      <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3 text-left space-y-1">
        <div className="flex items-center space-x-1.5 text-blue-700 dark:text-blue-400 font-bold text-xs">
          <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
          <span>Doğrulama & Kabul Süreci</span>
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          Gönderdiğiniz resmi kılavuz veya şablon, ekibimiz tarafından ilgili üniversite/enstitünün resmi web sitesinden teyit edilir. Teyit edilen kılavuzlar sisteme kalıcı olarak eklenir.
        </p>
      </div>

      <div className="pt-2 flex justify-center space-x-2">
        <Button variant="ghost" size="xs" onClick={onReset}>
          Yeni Katkı Gönder
        </Button>
        <Button variant="secondary" size="xs" onClick={onClose}>
          Pencereyi Kapat
        </Button>
      </div>
    </div>
  );
};
