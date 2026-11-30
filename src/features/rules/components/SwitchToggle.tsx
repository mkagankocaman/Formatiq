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
            disabled ? 'text-zinc-400 dark:text-zinc-500' : 'text-zinc-800 dark:text-zinc-200'
          } cursor-pointer select-none`}
        >
          {label}
        </label>
        {description && (
          <span className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">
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
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 ${
          checked
            ? 'bg-zinc-900 dark:bg-zinc-100'
            : 'bg-zinc-200 dark:bg-zinc-800'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-2xs transition duration-150 ${
            checked
              ? 'translate-x-5 bg-white dark:bg-zinc-900'
              : 'translate-x-0.5 bg-white dark:bg-zinc-400'
          } mt-[1px]`}
        />
      </button>
    </div>
  );
};
