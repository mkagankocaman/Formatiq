import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Laptop } from 'lucide-react';
import { LanguageMode, useLanguage } from '../i18n';

interface LanguageToggleProps {
  className?: string;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ className = '' }) => {
  const { languageMode, detectedLanguage, resolvedLanguage, setLanguageMode, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const detectedName =
    detectedLanguage === 'tr' ? t.language.langNameTr : t.language.langNameEn;

  const languageOptions: Array<{
    id: LanguageMode;
    label: string;
    subLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'auto',
      label: t.language.autoOptionLabel,
      subLabel: t.language.autoSubLabel(detectedName),
      icon: Laptop,
    },
    {
      id: 'tr',
      label: t.language.trLabel,
      subLabel: t.language.trSubLabel,
      icon: Globe,
    },
    {
      id: 'en',
      label: t.language.enLabel,
      subLabel: t.language.enSubLabel,
      icon: Globe,
    },
  ];

  return (
    <div className={`relative inline-flex items-center ${className}`} ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t.language.menuAriaLabel}
        title={t.language.menuTitle}
        className="inline-flex items-center h-10 rounded-md bg-white dark:bg-[#161D2B] border border-slate-200/90 dark:border-[#232D3F] text-slate-600 dark:text-slate-300 hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] hover:text-[#141A23] dark:hover:text-[#E6ECF5] transition-colors cursor-pointer select-none"
      >
        <span className="flex items-center justify-center gap-1 px-2.5 h-full text-xs font-semibold tracking-wide">
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>{resolvedLanguage.toUpperCase()}</span>
        </span>
        <span className="flex items-center justify-center w-7 h-full border-l border-slate-200/90 dark:border-[#232D3F] text-slate-500 dark:text-slate-400">
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#1E3A5F] dark:text-[#7BA3D6]' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-60 rounded-lg bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] shadow-lg p-1.5 z-50"
          role="menu"
          aria-orientation="vertical"
          aria-label={t.language.menuAriaLabel}
        >
          <div className="px-2.5 py-1.5 mb-1 border-b border-slate-100 dark:border-[#1D2636] flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.language.menuHeader}
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {resolvedLanguage.toUpperCase()}
            </span>
          </div>

          <div className="space-y-0.5">
            {languageOptions.map((option) => {
              const OptionIcon = option.icon;
              const isSelected = languageMode === option.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setLanguageMode(option.id);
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
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#1E3A5F] dark:text-[#7BA3D6] shrink-0 ml-2" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
