import { Link } from 'react-router-dom';
import {
  Construction,
  Droplets,
  HeartPulse,
  Lightbulb,
  Recycle,
  Waves,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import type { TranslationKey } from '@/i18n/translations';

const categories: {
  value: string;
  label: TranslationKey;
  icon: LucideIcon;
  style: string;
  selectedStyle: string;
}[] = [
  {
    value: 'Drinking Water',
    label: 'Drinking Water',
    icon: Droplets,
    style: 'bg-sky-50 text-sky-700',
    selectedStyle: 'border-sky-400 ring-2 ring-sky-100',
  },
  {
    value: 'Roads',
    label: 'Roads',
    icon: Construction,
    style: 'bg-orange-50 text-orange-700',
    selectedStyle: 'border-orange-400 ring-2 ring-orange-100',
  },
  {
    value: 'Streetlights',
    label: 'Streetlights',
    icon: Lightbulb,
    style: 'bg-amber-50 text-amber-700',
    selectedStyle: 'border-amber-400 ring-2 ring-amber-100',
  },
  {
    value: 'Drainage',
    label: 'Drainage',
    icon: Waves,
    style: 'bg-cyan-50 text-cyan-700',
    selectedStyle: 'border-cyan-400 ring-2 ring-cyan-100',
  },
  {
    value: 'Sanitation',
    label: 'Sanitation',
    icon: HeartPulse,
    style: 'bg-rose-50 text-rose-700',
    selectedStyle: 'border-rose-400 ring-2 ring-rose-100',
  },
  {
    value: 'Waste Management',
    label: 'Waste Management',
    icon: Recycle,
    style: 'bg-emerald-50 text-emerald-700',
    selectedStyle: 'border-emerald-400 ring-2 ring-emerald-100',
  },
];

type CivicCategoryGridProps = {
  selected?: string;
  onSelect?: (category: string) => void;
};

export default function CivicCategoryGrid({
  selected,
  onSelect,
}: CivicCategoryGridProps) {
  const { t } = useLanguage();

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
      {categories.map(({ value, label, icon: Icon, style, selectedStyle }) => {
        const className = `group flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border bg-white p-3 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
          selected === value
            ? selectedStyle
            : 'border-slate-200 hover:border-slate-300'
        }`;
        const content = (
          <>
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${style}`}>
              <Icon aria-hidden="true" className="h-5 w-5" />
            </span>
            <span className="text-xs font-semibold leading-tight text-slate-700">{t(label)}</span>
          </>
        );

        return onSelect ? (
          <button
            key={value}
            type="button"
            className={className}
            aria-pressed={selected === value}
            onClick={() => onSelect(value)}
          >
            {content}
          </button>
        ) : (
          <Link
            key={value}
            to={`/citizen/report?category=${encodeURIComponent(value)}`}
            className={className}
            aria-label={`Report ${label}`}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}
