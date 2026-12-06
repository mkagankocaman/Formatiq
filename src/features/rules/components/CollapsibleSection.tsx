import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';

interface AccordionCategoryProps {
  id: string;
  isOpen: boolean;
  onToggle: () => void;
  badge?: React.ReactNode;
  title: string;
  hasActiveIndicator?: boolean;
  className?: string;
  children: React.ReactNode;
}

const ACCORDION_EASE = [0.22, 1, 0.36, 1] as const;

export const AccordionCategory: React.FC<AccordionCategoryProps> = ({
  id,
  isOpen,
  onToggle,
  badge,
  title,
  hasActiveIndicator = false,
  className = '',
  children,
}) => {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const panelId = `rule-section-${id}`;

  const transition = shouldReduceMotion
    ? { duration: 0 }
    : {
        height: { duration: 0.22, ease: ACCORDION_EASE },
        opacity: { duration: 0.16, ease: 'easeOut' as const },
      };

  return (
    <section className={className ? `py-1.5 ${className}` : 'py-1.5'}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex items-center justify-between w-full min-h-12 text-left py-2.5 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/40 dark:focus-visible:ring-[#6B93C6]/50 rounded-md"
      >
        <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#141A23] dark:group-hover:text-white transition-colors flex items-center gap-2.5 min-w-0">
          {badge && <span className="shrink-0 flex items-center">{badge}</span>}
          <span className="truncate">{title}</span>
          {hasActiveIndicator && (
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-[#1E3A5F] dark:bg-[#7BA3D6]"
            />
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Unmounts cleanly when closed so hidden form fields never receive Tab focus */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={panelId}
            initial={shouldReduceMotion ? { opacity: 1, height: 'auto' } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={transition}
            className="overflow-hidden"
          >
            <div className="mt-1 pb-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

interface AnimatedSubPanelProps {
  isOpen: boolean;
  children: React.ReactNode;
}

export const AnimatedSubPanel: React.FC<AnimatedSubPanelProps> = ({ isOpen, children }) => {
  const shouldReduceMotion = Boolean(useReducedMotion());

  const transition = shouldReduceMotion
    ? { duration: 0 }
    : {
        height: { duration: 0.22, ease: ACCORDION_EASE },
        opacity: { duration: 0.16, ease: 'easeOut' as const },
      };

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1, height: 'auto' } : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={transition}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
