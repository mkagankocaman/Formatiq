import React, { useState, useRef, useLayoutEffect } from 'react';
import { motion } from 'motion/react';
import {
  FileCheck2,
  BookOpenCheck,
  FileText,
  ChevronDown,
  Building2
} from 'lucide-react';
import { InstituteRules } from '../../types/thesis';
import { ThemeToggle } from '../ThemeToggle';

export interface NavbarProps {
  activeTab: 'audit' | 'library' | 'samples';
  setActiveTab: (tab: 'audit' | 'library' | 'samples') => void;
  selectedInstitute: InstituteRules | null;
  onOpenInstituteModal: () => void;
}

const navTabs: Array<{
  id: 'audit' | 'library' | 'samples';
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'audit', label: 'Tez Denetimi', mobileLabel: 'Tez Denetimi', icon: FileCheck2 },
  { id: 'library', label: 'Enstitü Kılavuzları', mobileLabel: 'Kılavuzlar', icon: BookOpenCheck },
  { id: 'samples', label: 'Örnek Tezler', mobileLabel: 'Örnek Tezler', icon: FileText },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  selectedInstitute,
  onOpenInstituteModal
}) => {
  const meta = selectedInstitute?.institute_metadata;

  const desktopButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});
  const mobileButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  const [desktopPill, setDesktopPill] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [mobilePill, setMobilePill] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const updatePills = () => {
      const dBtn = desktopButtonRefs.current[activeTab];
      if (dBtn) {
        setDesktopPill({
          left: dBtn.offsetLeft,
          top: dBtn.offsetTop,
          width: dBtn.offsetWidth,
          height: dBtn.offsetHeight,
        });
      }
      const mBtn = mobileButtonRefs.current[activeTab];
      if (mBtn) {
        setMobilePill({
          left: mBtn.offsetLeft,
          top: mBtn.offsetTop,
          width: mBtn.offsetWidth,
          height: mBtn.offsetHeight,
        });
      }
    };

    updatePills();

    window.addEventListener('resize', updatePills);
    return () => window.removeEventListener('resize', updatePills);
  }, [activeTab]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 w-full">
        {/* Main Header Bar */}
        <div className="flex items-center justify-between min-h-[3.5rem] sm:min-h-[4rem] py-1.5 sm:py-2 gap-1.5 sm:gap-4 w-full">
          {/* 1. Left: Logo & Brand */}
          <div
            className="flex items-center space-x-2 sm:space-x-2.5 cursor-pointer shrink-0 group select-none"
            onClick={() => setActiveTab('audit')}
            title="Ana Sayfaya Dön"
          >
            <div className="bg-gradient-to-tr from-blue-700 to-slate-900 dark:from-blue-600 dark:to-indigo-900 p-1.5 sm:p-2 rounded-xl text-white shadow-xs flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <FileCheck2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="flex flex-col min-w-0 justify-center">
              <span className="font-extrabold text-base sm:text-xl tracking-tight text-slate-900 dark:text-white leading-tight">
                Formatiq
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold tracking-wide uppercase bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60 leading-none">
                  Beta
                </span>
                <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 hidden md:inline truncate leading-none font-medium">
                  Akademik Tez Yazım & Format Denetimi
                </span>
              </div>
            </div>
          </div>

          {/* 2. Center: Desktop Navigation Tabs */}
          <nav className="relative hidden md:flex items-center space-x-1 text-sm font-medium shrink-0 bg-slate-100/90 dark:bg-slate-800/90 p-1 rounded-2xl border border-slate-200/70 dark:border-slate-700/80" role="tablist" aria-label="Ana Gezinme">
            {desktopPill && (
              <motion.div
                className="absolute bg-blue-600 dark:bg-blue-500 rounded-xl shadow-xs shadow-blue-500/20 pointer-events-none"
                initial={false}
                animate={{
                  left: desktopPill.left,
                  top: desktopPill.top,
                  width: desktopPill.width,
                  height: desktopPill.height,
                }}
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                style={{ willChange: 'left, width', transform: 'translateZ(0)' }}
              />
            )}
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => { desktopButtonRefs.current[tab.id] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className="relative z-10 inline-flex items-center justify-center gap-2 px-3 lg:px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer select-none"
                >
                  <Icon className={`w-4 h-4 transition-colors duration-200 shrink-0 ${isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span className={`transition-colors duration-200 py-0.5 leading-snug tracking-normal ${isActive ? 'text-white font-bold' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* 3. Right: Active Institute Switcher Pill & Theme Switcher */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0 min-w-0">
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={onOpenInstituteModal}
              type="button"
              className="flex items-center gap-1 sm:gap-2 bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100/90 dark:hover:bg-slate-700/80 active:bg-slate-200/70 dark:active:bg-slate-700 border border-slate-200 dark:border-slate-700/80 hover:border-blue-300 dark:hover:border-blue-500/60 px-1.5 sm:px-3 py-1 sm:py-2 rounded-xl transition-colors text-xs text-left group shrink min-w-0 max-w-[110px] xs:max-w-[140px] sm:max-w-[200px] md:max-w-[240px] shadow-xs cursor-pointer select-none"
              title="Kılavuz Değiştir"
            >
              <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-blue-100/80 dark:bg-blue-950/80 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white dark:group-hover:bg-blue-500 transition-colors">
                <Building2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <span className="text-[8px] sm:text-[9px] text-slate-400 dark:text-slate-400 font-semibold uppercase tracking-wider block leading-tight truncate">
                  {meta ? 'Aktif Enstitü' : 'Kılavuz'}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate block text-[11px] sm:text-xs leading-tight">
                  {meta ? meta.university : 'Kılavuz Seç'}
                </span>
              </div>
              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 dark:text-slate-400 shrink-0 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-y-0.5 transition-transform" />
            </motion.button>

            <ThemeToggle />
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <div className="flex md:hidden items-center gap-1 p-1 pb-2 bg-transparent">
          <div
            className="relative w-full flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/90 rounded-2xl border border-slate-200/70 dark:border-slate-700/80"
            role="tablist"
            aria-label="Mobil Gezinme"
          >
            {mobilePill && (
              <motion.div
                className="absolute bg-blue-600 dark:bg-blue-500 rounded-xl shadow-xs shadow-blue-500/20 pointer-events-none"
                initial={false}
                animate={{
                  left: mobilePill.left,
                  top: mobilePill.top,
                  width: mobilePill.width,
                  height: mobilePill.height,
                }}
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                style={{ willChange: 'left, width', transform: 'translateZ(0)' }}
              />
            )}
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => { mobileButtonRefs.current[tab.id] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className="relative z-10 flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[11px] sm:text-xs font-medium transition-colors cursor-pointer select-none"
                >
                  <Icon className={`w-3.5 h-3.5 transition-colors duration-200 shrink-0 ${isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span className={`truncate transition-colors duration-200 py-0.5 leading-snug tracking-normal ${isActive ? 'text-white font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
                    {tab.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
};
