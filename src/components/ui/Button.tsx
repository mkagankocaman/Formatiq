import React from 'react';
import { motion, HTMLMotionProps } from 'motion/react';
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

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  children?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: 
    'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600 dark:active:bg-blue-700 text-white font-bold shadow-xs hover:shadow-sm shadow-blue-500/15 focus-visible:ring-2 focus-visible:ring-blue-500/40',
  secondary: 
    'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:bg-slate-200/80 dark:active:bg-slate-700 text-slate-900 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-slate-700 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 focus-visible:ring-2 focus-visible:ring-slate-400/30',
  outline: 
    'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:bg-slate-100 dark:active:bg-slate-700 text-slate-900 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-slate-700 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 focus-visible:ring-2 focus-visible:ring-slate-400/30',
  ghost: 
    'bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 active:bg-slate-200/70 dark:active:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white focus-visible:ring-2 focus-visible:ring-slate-400/30',
  danger: 
    'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold shadow-xs hover:shadow-sm shadow-rose-500/15 focus-visible:ring-2 focus-visible:ring-rose-500/40',
  'danger-subtle': 
    'bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 active:bg-rose-200/80 text-rose-800 dark:text-rose-200 font-semibold border border-rose-200 dark:border-rose-900/60 focus-visible:ring-2 focus-visible:ring-rose-500/30',
  success: 
    'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold shadow-xs hover:shadow-sm shadow-emerald-500/15 focus-visible:ring-2 focus-visible:ring-emerald-500/40',
  'success-subtle': 
    'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 active:bg-emerald-200/80 text-emerald-800 dark:text-emerald-200 font-semibold border border-emerald-200 dark:border-emerald-900/60 focus-visible:ring-2 focus-visible:ring-emerald-500/30',
  warning: 
    'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold shadow-xs hover:shadow-sm shadow-amber-500/15 focus-visible:ring-2 focus-visible:ring-amber-500/40',
  'warning-subtle': 
    'bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 active:bg-amber-200/80 text-amber-900 dark:text-amber-200 font-semibold border border-amber-200 dark:border-amber-900/60 focus-visible:ring-2 focus-visible:ring-amber-500/30',
  amber: 
    'bg-amber-700 dark:bg-amber-600 hover:bg-amber-800 dark:hover:bg-amber-500 active:bg-amber-900 text-white font-bold shadow-xs hover:shadow-sm shadow-amber-700/20 focus-visible:ring-2 focus-visible:ring-amber-500/40',
  dark: 
    'bg-slate-900 dark:bg-blue-500 hover:bg-slate-800 dark:hover:bg-blue-600 active:bg-slate-950 dark:active:bg-blue-700 text-white font-bold shadow-xs hover:shadow-sm focus-visible:ring-2 focus-visible:ring-slate-500/40'
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'text-[11px] font-semibold px-2.5 py-1.5 rounded-lg gap-1.5',
  sm: 'text-xs font-semibold px-3 py-1.5 sm:py-2 rounded-xl gap-1.5',
  md: 'text-xs sm:text-sm font-bold px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl gap-2',
  lg: 'text-sm sm:text-base font-bold px-5 py-2.5 sm:py-3 rounded-2xl gap-2.5',
  'icon-xs': 'p-1 rounded-md text-xs',
  'icon-sm': 'p-1.5 sm:p-2 rounded-lg text-xs',
  'icon-md': 'p-2 sm:p-2.5 rounded-xl text-sm',
  'icon-lg': 'p-3 rounded-2xl text-base'
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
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
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        whileHover={isDisabled ? undefined : { scale: 1.015 }}
        whileTap={isDisabled ? undefined : { scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className={`
          inline-flex items-center justify-center 
          text-center whitespace-nowrap select-none
          transition-colors duration-150 outline-none
          cursor-pointer disabled:cursor-not-allowed disabled:opacity-50
          ${fullWidth ? 'w-full' : 'w-auto'}
          ${variantStyles[variant]}
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className={`animate-spin shrink-0 ${isIconOnly ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'}`} />
            {loadingText && <span className="truncate whitespace-nowrap min-w-0">{loadingText}</span>}
          </>
        ) : (
          <>
            {leftIcon && <span className="inline-flex shrink-0 items-center justify-center pointer-events-none">{leftIcon}</span>}
            {children && <span className="truncate whitespace-nowrap min-w-0 text-center">{children}</span>}
            {rightIcon && <span className="inline-flex shrink-0 items-center justify-center pointer-events-none">{rightIcon}</span>}
          </>
        )}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
