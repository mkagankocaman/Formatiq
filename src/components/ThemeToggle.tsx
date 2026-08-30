import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sun, Moon, Laptop, Check, ChevronDown } from 'lucide-react';
import { useTheme, ThemeMode } from '../context/ThemeContext';

interface ThemeToggleProps {
  className?: string;
}

const themeOptions: Array<{
  id: ThemeMode;
  label: string;
  subLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  accentBg: string;
}> = [
  {
    id: 'light',
    label: 'Açık Tema',
    subLabel: 'Aydınlık ve ferah görünüm',
    icon: Sun,
    iconColor: 'text-amber-500',
    accentBg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
  },
  {
    id: 'dark',
    label: 'Koyu Tema',
    subLabel: 'Gözü yormayan gece modu',
    icon: Moon,
    iconColor: 'text-indigo-400',
    accentBg: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
  },
  {
    id: 'auto',
    label: 'Sistem Teması',
    subLabel: 'Cihaz ayarlarını takip eder',
    icon: Laptop,
    iconColor: 'text-blue-500 dark:text-blue-400',
    accentBg: 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
  }
];

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { themeMode, resolvedTheme, setThemeMode, toggleTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const getModeLabel = () => {
    if (themeMode === 'light') return 'Açık';
    if (themeMode === 'dark') return 'Koyu';
    return `Oto (${resolvedTheme === 'dark' ? 'Koyu' : 'Açık'})`;
  };

  return (
    <div className={`relative inline-flex items-center ${className}`} ref={menuRef}>
      <div className="inline-flex items-center rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs hover:shadow-xs transition-all p-0.5">
        {/* Fast Toggle Button (Direct Sun/Moon Toggle) */}
        <button
          type="button"
          onClick={toggleTheme}
          className="relative flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700/90 transition-all active:scale-90 cursor-pointer overflow-hidden group select-none"
          title={`Hızlı Değiştir: ${resolvedTheme === 'dark' ? 'Açık Mod' : 'Koyu Mod'}`}
          aria-label="Hızlı Tema Değiştir"
        >
          <AnimatePresence mode="wait" initial={false}>
            {resolvedTheme === 'dark' ? (
              <motion.div
                key="dark-icon"
                initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-center justify-center"
              >
                <Moon className="w-4 h-4 text-indigo-400 group-hover:text-indigo-300 drop-shadow-[0_0_8px_rgba(129,140,248,0.4)]" />
              </motion.div>
            ) : (
              <motion.div
                key="light-icon"
                initial={{ rotate: 90, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: -90, scale: 0.5, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-center justify-center"
              >
                <Sun className="w-4 h-4 text-amber-500 group-hover:text-amber-600 drop-shadow-[0_0_8px_rgba(245,158,11,0.4)]" />
              </motion.div>
            )}
          </AnimatePresence>
        </button>

        {/* Dropdown Options Trigger */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center gap-1 pl-1 pr-1.5 sm:px-2 py-1 rounded-lg hover:bg-white/80 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer select-none text-xs font-semibold"
          aria-label="Tema Seçenekleri Menüsü"
          aria-haspopup="true"
          aria-expanded={isOpen}
          title={`Görünüm Seçenekleri: ${getModeLabel()}`}
        >
          <span className="hidden sm:inline text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {getModeLabel()}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
            }`}
          />
        </button>
      </div>

      {/* Floating Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 shadow-2xl shadow-slate-900/15 dark:shadow-black/50 p-1.5 z-50 focus:outline-hidden"
            role="menu"
            aria-orientation="vertical"
          >
            <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800/90 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Görünüm Modu
              </span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {resolvedTheme === 'dark' ? '🌙 Koyu Aktif' : '☀️ Açık Aktif'}
              </span>
            </div>

            <div className="space-y-1">
              {themeOptions.map((option) => {
                const OptionIcon = option.icon;
                const isSelected = themeMode === option.id;

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setThemeMode(option.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-all cursor-pointer group ${
                      isSelected
                        ? 'bg-blue-50/90 dark:bg-slate-800/90 text-blue-900 dark:text-blue-100 font-semibold shadow-2xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium'
                    }`}
                    role="menuitem"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${
                          isSelected
                            ? option.accentBg
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <OptionIcon className={`w-4 h-4 ${isSelected ? option.iconColor : ''}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="truncate">{option.label}</span>
                          {option.id === 'auto' && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-md font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              {resolvedTheme === 'dark' ? 'Koyu' : 'Açık'}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate leading-tight">
                          {option.subLabel}
                        </p>
                      </div>
                    </div>

                    {isSelected && (
                      <motion.div
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="flex-shrink-0 ml-2"
                      >
                        <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </motion.div>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
