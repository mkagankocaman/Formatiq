import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-subtle'
  | 'success'
  | 'success-subtle'
  | 'warning'
  | 'warning-subtle'
  | 'amber'
  | 'dark';

export type ButtonSize =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'icon-xs'
  | 'icon-sm'
  | 'icon-md'
  | 'icon-lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1E3A5F] hover:bg-[#162C49] active:bg-[#0F1F35] dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:active:bg-[#1E3A5F] text-white dark:text-white font-medium shadow-2xs focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/40 dark:focus-visible:ring-[#6B93C6]/50',
  secondary:
    'bg-[#F3F5F8] hover:bg-slate-200/80 dark:bg-[#161D2B] dark:hover:bg-[#1E283A] text-[#141A23] dark:text-[#E6ECF5] border border-slate-200/90 dark:border-[#232D3F] font-medium focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/30',
  outline:
    'bg-white dark:bg-[#111620] hover:bg-[#F3F5F8] dark:hover:bg-[#161D2B] text-slate-800 dark:text-slate-200 border border-slate-200/90 dark:border-[#232D3F] font-medium shadow-2xs focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/30',
  ghost:
    'bg-transparent hover:bg-[#F3F5F8] dark:hover:bg-[#161D2B] text-slate-600 dark:text-slate-300 hover:text-[#141A23] dark:hover:text-[#E6ECF5] font-medium focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/30',
  danger:
    'bg-rose-600 hover:bg-rose-700 text-white font-medium shadow-2xs focus-visible:ring-2 focus-visible:ring-rose-500/40',
  'danger-subtle':
    'bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 font-medium',
  success:
    'bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-2xs focus-visible:ring-2 focus-visible:ring-emerald-500/40',
  'success-subtle':
    'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 font-medium',
  warning:
    'bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-2xs',
  'warning-subtle':
    'bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60 font-medium',
  amber:
    'bg-amber-700 hover:bg-amber-800 text-white font-medium shadow-2xs',
  dark:
    'bg-[#1E3A5F] hover:bg-[#162C49] active:bg-[#0F1F35] dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:active:bg-[#1E3A5F] text-white dark:text-white font-medium shadow-2xs focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/40 dark:focus-visible:ring-[#6B93C6]/50',
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'h-7 text-xs px-2.5 rounded-md gap-1.5',
  sm: 'h-8 text-xs px-3 rounded-md gap-1.5',
  md: 'h-9 text-[13px] px-3.5 rounded-md gap-2',
  lg: 'h-10 text-sm px-4 rounded-lg gap-2',
  'icon-xs': 'w-7 h-7 rounded-md text-xs',
  'icon-sm': 'w-8 h-8 rounded-md text-xs',
  'icon-md': 'w-9 h-9 rounded-md text-sm',
  'icon-lg': 'w-10 h-10 rounded-lg text-base',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'sm',
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      fullWidth = false,
      className = '',
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isIconOnly = size.startsWith('icon');
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center text-center whitespace-nowrap select-none transition-colors duration-150 outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
          fullWidth ? 'w-full' : 'w-auto'
        } ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className={`animate-spin shrink-0 ${isIconOnly ? 'w-4 h-4' : 'w-3.5 h-3.5'}`} />
            {loadingText && <span className="truncate whitespace-nowrap min-w-0">{loadingText}</span>}
          </>
        ) : (
          <>
            {leftIcon && <span className="inline-flex shrink-0 items-center justify-center pointer-events-none">{leftIcon}</span>}
            {children && <span className="truncate whitespace-nowrap min-w-0">{children}</span>}
            {rightIcon && <span className="inline-flex shrink-0 items-center justify-center pointer-events-none">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
