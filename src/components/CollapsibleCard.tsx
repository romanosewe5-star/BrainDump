import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleCardProps {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  accent?: 'emerald' | 'lavender' | 'slate';
  children: ReactNode;
}

export function CollapsibleCard({
  title,
  subtitle,
  defaultOpen = true,
  accent = 'slate',
  children,
}: CollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const borderClasses =
    accent === 'emerald'
      ? 'border-emerald-500/30 bg-gradient-to-b from-emerald-950/30 to-[#12192D]'
      : accent === 'lavender'
      ? 'border-violet-400/25 bg-[#12192D]'
      : 'border-slate-800/90 bg-[#12192D]';

  return (
    <section className={`rounded-2xl border ${borderClasses} shadow-lg shadow-black/20`}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.02] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-400 rounded-2xl"
      >
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-slate-100 sm:text-lg">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
          )}
        </div>
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="border-t border-slate-800/70 px-5 pb-5 pt-4">
          {children}
        </div>
      )}
    </section>
  );
}
