import React from 'react';

export interface FooterProps {
  onOpenLegal: (docId: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  return (
    <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-4 text-xs text-zinc-500 dark:text-zinc-400 flex-shrink-0">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-2">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">Formatiq</span>
            <span>·</span>
            <span>Word (.docx) Biçim Denetimi</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
            <button
              type="button"
              onClick={() => onOpenLegal('kvkk')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              KVKK Aydınlatma Metni
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Gizlilik Politikası
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Kullanım Koşulları
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('disclaimer')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              Yasal Uyarı
            </button>
          </div>
        </div>

        <div className="border-t border-zinc-100 dark:border-zinc-900 pt-2 flex flex-col sm:flex-row items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500 gap-1">
          <p>
            Belgeler yalnızca tarayıcınızın yerel belleğinde işlenir, sunucuya yüklenmez.
          </p>
          <p className="tabular-nums">
            © {new Date().getFullYear()} Formatiq
          </p>
        </div>
      </div>
    </footer>
  );
};
