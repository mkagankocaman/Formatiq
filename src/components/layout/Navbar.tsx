import React from 'react';
import { FileCheck2, Sliders, Shield } from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { countActiveRules } from '../../core/rules/ruleCompiler';
import { ThemeToggle } from '../ThemeToggle';

export interface NavbarProps {
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenLegal }) => {
  const { ruleForm, setIsRulePanelOpen, toggleRulePanel } = useDocumentStore();
  const activeCount = countActiveRules(ruleForm);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs text-slate-800 dark:text-slate-100 transition-colors duration-200 flex-shrink-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
          {/* 1. Sol: Logo & Marka */}
          <div className="flex items-center space-x-2.5 select-none">
            <div className="bg-gradient-to-tr from-indigo-600 to-indigo-900 p-2 rounded-xl text-white shadow-xs flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col min-w-0 justify-center">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white leading-tight">
                  Formatiq
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-bold tracking-wide uppercase bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800/60 leading-none">
                  Studio
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline truncate leading-none font-medium mt-0.5">
                Word (.docx) Biçim Denetleme & Otomatik Düzeltme
              </span>
            </div>
          </div>

          {/* 2. Orta: Aktif Kural Durumu (Tablet/Desktop) */}
          <div className="hidden md:flex items-center gap-2 bg-slate-100/80 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-slate-700/80 text-xs">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                activeCount > 0 ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {activeCount > 0 ? `${activeCount} Aktif Kural Devrede` : 'Kural Girilmedi'}
            </span>
          </div>

          {/* 3. Sağ: Aksiyonlar & Tema Değiştirici */}
          <div className="flex items-center space-x-2 shrink-0">
            {/* Mobil Kurallar Butonu */}
            <button
              type="button"
              onClick={toggleRulePanel}
              className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition hover:bg-indigo-100"
              title="Kuralları Yapılandır"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Kurallar</span>
              {activeCount > 0 && (
                <span className="h-4 w-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {activeCount}
                </span>
              )}
            </button>

            {/* Gizlilik & KVKK Butonu */}
            {onOpenLegal && (
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Gizlilik</span>
              </button>
            )}

            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
};
