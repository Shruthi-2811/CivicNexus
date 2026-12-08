import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import IllustrationImage from '@/components/IllustrationImage';

const backgrounds = {
  citizen: 'from-civic-900 via-civic-800 to-[#168B75]',
  panchayat: 'from-[#123B65] via-[#205A78] to-[#168B75]',
  ngo: 'from-[#364B82] via-[#3F7180] to-[#168B75]',
  admin: 'from-[#123B65] via-[#1D4F72] to-[#168B75]',
} as const;

export default function DashboardHero({
  variant,
  eyebrow,
  title,
  subtitle,
  image,
  imageAlt,
  fallbackIcon,
  actions,
}: {
  variant: keyof typeof backgrounds;
  eyebrow: string;
  title: ReactNode;
  subtitle: string;
  image: string;
  imageAlt: string;
  fallbackIcon: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <section className={`relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-br ${backgrounds[variant]} px-5 py-6 text-white shadow-xl shadow-civic-900/10 sm:px-7 sm:py-7 lg:px-9`}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 right-28 h-72 w-72 rounded-full border border-white/10" />
      <div className="relative grid items-center gap-5 md:grid-cols-[1.1fr_0.9fr] lg:gap-8">
        <div className="relative z-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-100">{eyebrow}</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">{subtitle}</p>
          {actions && <div className="mt-5 flex flex-wrap gap-3">{actions}</div>}
        </div>
        <IllustrationImage
          src={image}
          alt={imageAlt}
          className="aspect-[16/9] w-full rounded-2xl border border-white/30 object-cover shadow-lg sm:aspect-[16/8] md:aspect-[16/10]"
          fallbackIcon={fallbackIcon}
        />
      </div>
    </section>
  );
}
