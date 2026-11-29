import React from 'react';
import { ShieldCheck, Lock, Scale, FileText } from 'lucide-react';

export interface FooterProps {
  onOpenLegal: (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#1E293B] py-5 text-xs text-slate-500 dark:text-slate-400 mt-auto shadow-xs transition-colors duration-200 flex-shrink-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Brand and Copyright */}
          <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300 text-center md:text-left">
            <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm">Formatiq</span>
            <span>—</span>
            <span>Word (.docx) Biçim Denetleme & Otomatik Düzeltme Platformu</span>
          </div>

          {/* Legal Document Links */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onOpenLegal('kvkk')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1 px-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>KVKK Aydınlatma Metni</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1 px-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Gizlilik & Fikri Mülkiyet</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1 px-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Scale className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Kullanım Koşulları</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLegal('disclaimer')}
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1 px-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Yasal Uyarı & Feragatname</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2.5 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 gap-2">
          <p>
            Yüklenen belgeler hiçbir sunucuya aktarılmaz; tüm ayrıştırma ve düzeltmeler %100 yerel tarayıcı Web Worker'ında gerçekleştirilir.
          </p>
          <p className="font-mono">
            © {new Date().getFullYear()} Formatiq. Tüm hakları saklıdır.
          </p>
        </div>
      </div>
    </footer>
  );
};
