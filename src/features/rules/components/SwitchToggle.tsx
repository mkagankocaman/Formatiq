import React from 'react';

interface SwitchToggleProps {
  id?: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export const SwitchToggle: React.FC<SwitchToggleProps> = ({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
}) => {
  return (
    <div
      onClick={() => !disabled && onChange(!checked)}
      className={`flex items-center justify-between gap-3 py-1.5 ${
        disabled ? 'cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <div className="flex flex-col min-w-0">
        <label
          htmlFor={id}
          onClick={(e) => e.stopPropagation()}
          className={`text-sm font-medium leading-snug ${
            disabled ? 'text-slate-400 dark:text-slate-500' : 'text-[#141A23] dark:text-[#E6ECF5]'
          } cursor-pointer select-none`}
        >
          {label}
        </label>
        {description && (
          <span className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
            {description}
          </span>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) onChange(!checked);
        }}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/40 dark:focus-visible:ring-[#6B93C6]/50 ${
          checked
            ? 'bg-[#1E3A5F] dark:bg-[#35639B]'
            : 'bg-slate-200 dark:bg-[#232D3F]'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-2xs transition duration-150 ${
            checked
              ? 'translate-x-5 bg-white'
              : 'translate-x-0.5 bg-white dark:bg-slate-400'
          } mt-[1px]`}
        />
      </button>
    </div>
  );
};
