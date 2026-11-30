import React, { useState, useRef, useEffect } from 'react';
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
}> = [
  {
    id: 'light',
    label: 'Açık Tema',
    subLabel: 'Aydınlık çalışma yüzeyi',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Koyu Tema',
    subLabel: 'Düşük ışıklı ortam modu',
    icon: Moon,
  },
  {
    id: 'auto',
    label: 'Sistem Teması',
    subLabel: 'Cihaz tercihini izler',
    icon: Laptop,
  },
];

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { themeMode, resolvedTheme, setThemeMode, toggleTheme } = useTheme();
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  return (
    <div className={`relative inline-flex items-center ${className}`} ref={menuRef}>
      <div className="inline-flex items-center h-10 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 divide-x divide-zinc-200 dark:divide-zinc-800">
        {/* Sol: Hızlı tema değiştirme ikonu */}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center justify-center w-10 h-full rounded-l-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer select-none"
          title={`Temayı Değiştir (${resolvedTheme === 'dark' ? 'Açık' : 'Koyu'})`}
          aria-label="Hızlı Tema Değiştir"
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
          className="flex items-center justify-center w-7 h-full rounded-r-md text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer select-none"
          aria-label="Tema Seçenekleri Menüsü"
          aria-haspopup="true"
          aria-expanded={isOpen}
          title="Görünüm Seçenekleri"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-zinc-900 dark:text-zinc-100' : ''
            }`}
          />
        </button>
      </div>

      {isOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-60 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-lg p-1.5 z-50"
          role="menu"
          aria-orientation="vertical"
        >
          <div className="px-2.5 py-1.5 mb-1 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Görünüm
            </span>
            <span className="text-xs text-zinc-400 dark:text-zinc-500">
              {resolvedTheme === 'dark' ? 'Koyu' : 'Açık'}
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
                      ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                  role="menuitem"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <OptionIcon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate leading-tight">{option.label}</div>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate mt-0.5">
                        {option.subLabel}
                      </p>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-zinc-900 dark:text-zinc-100 shrink-0 ml-2" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
