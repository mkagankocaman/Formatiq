import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Laptop, Check, ChevronDown } from 'lucide-react';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { useLanguage } from '../i18n';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { themeMode, resolvedTheme, setThemeMode, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const themeOptions: Array<{
    id: ThemeMode;
    label: string;
    subLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'light',
      label: t.theme.lightLabel,
      subLabel: t.theme.lightSub,
      icon: Sun,
    },
    {
      id: 'dark',
      label: t.theme.darkLabel,
      subLabel: t.theme.darkSub,
      icon: Moon,
    },
    {
      id: 'auto',
      label: t.theme.autoLabel,
      subLabel: t.theme.autoSub,
      icon: Laptop,
    },
  ];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const nextThemeShort = resolvedTheme === 'dark' ? t.theme.lightShort : t.theme.darkShort;
  const activeThemeShort = resolvedTheme === 'dark' ? t.theme.darkShort : t.theme.lightShort;

  return (
    <div className={`relative inline-flex items-center ${className}`} ref={menuRef}>
      <div className="inline-flex items-center h-10 rounded-md bg-white dark:bg-[#161D2B] border border-slate-200/90 dark:border-[#232D3F] divide-x divide-slate-200/90 dark:divide-[#232D3F]">
        {/* Sol: Hızlı tema değiştirme ikonu */}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center justify-center w-10 h-full rounded-l-md text-slate-600 dark:text-slate-300 hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] hover:text-[#141A23] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer select-none"
          title={t.theme.quickToggleTitle(nextThemeShort)}
          aria-label={t.theme.quickToggleAria}
        >
          {resolvedTheme === 'dark' ? (
            <Moon className="w-4 h-4" />
          ) : (
            <Sun className="w-4 h-4" />
          )}
        </button>

        {/* Sağ: Sadece küçük açılır menü oku */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center justify-center w-7 h-full rounded-r-md text-slate-500 dark:text-slate-400 hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] hover:text-[#141A23] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer select-none"
          aria-label={t.theme.menuAria}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          title={t.theme.menuTitle}
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#1E3A5F] dark:text-[#7BA3D6]' : ''
            }`}
          />
        </button>
      </div>

      {isOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-60 rounded-lg bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] shadow-lg p-1.5 z-50"
          role="menu"
          aria-orientation="vertical"
          aria-label={t.theme.menuAria}
        >
          <div className="px-2.5 py-1.5 mb-1 border-b border-slate-100 dark:border-[#1D2636] flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.theme.menuHeader}
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {activeThemeShort}
            </span>
          </div>

          <div className="space-y-0.5">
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
                  className={`w-full min-h-11 flex items-center justify-between px-3 py-2 rounded-md text-left text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F3F5F8] dark:bg-[#161D2B] text-[#1E3A5F] dark:text-[#E6ECF5] font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-[#F3F5F8]/70 dark:hover:bg-[#161D2B]/60 hover:text-[#141A23] dark:hover:text-[#E6ECF5]'
                  }`}
                  role="menuitemradio"
                  aria-checked={isSelected}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <OptionIcon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate leading-tight">{option.label}</div>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                        {option.subLabel}
                      </p>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#1E3A5F] dark:text-[#7BA3D6] shrink-0 ml-2" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
