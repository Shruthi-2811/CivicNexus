import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500" role="status">
      <Loader2 className="h-6 w-6 animate-spin text-civic-500" />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
      {icon && <div className="mb-3 text-civic-300">{icon}</div>}
      <p className="font-display text-lg font-semibold text-slate-700">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const toneClasses = {
  info: 'border-civic-200 bg-civic-50 text-civic-700',
  success: 'border-leaf-100 bg-leaf-50 text-leaf-700',
  warning: 'border-sun-100 bg-sun-50 text-sun-600',
  error: 'border-berry-100 bg-berry-50 text-berry-600',
} as const;

const toneIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertTriangle,
} as const;

export function Alert({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof toneClasses;
  children: ReactNode;
}) {
  const Icon = toneIcons[tone];
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${toneClasses[tone]}`} role="alert">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} aria-hidden />
      <div className="relative w-full max-w-lg rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="font-display text-lg font-bold text-civic-700">{title}</h3>
          <button onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

const badgeTones: Record<string, string> = {
  Submitted: 'bg-civic-50 text-civic-600 border-civic-100',
  'Pending Approval': 'bg-sun-50 text-sun-600 border-sun-100',
  'Under Review': 'bg-sun-50 text-sun-600 border-sun-100',
  Accepted: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  Assigned: 'bg-civic-50 text-civic-600 border-civic-100',
  'In Progress': 'bg-sun-50 text-sun-600 border-sun-100',
  'Awaiting Verification': 'bg-sun-50 text-sun-600 border-sun-100',
  Resolved: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  Rejected: 'bg-berry-50 text-berry-600 border-berry-100',
  Reopened: 'bg-berry-50 text-berry-600 border-berry-100',
  Approved: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  'Under Panchayat Review': 'bg-sun-50 text-sun-600 border-sun-100',
  'Seeking Community Participation': 'bg-civic-50 text-civic-600 border-civic-100',
  'Seeking NGO/CSR Support': 'bg-civic-50 text-civic-600 border-civic-100',
  'Ready for Implementation': 'bg-civic-50 text-civic-600 border-civic-100',
  Completed: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  'On Hold': 'bg-slate-100 text-slate-600 border-slate-200',
  'Under Review ': 'bg-sun-50 text-sun-600 border-sun-100',
  Withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',
  Deleted: 'bg-slate-100 text-slate-600 border-slate-200',
  Fulfilled: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  verified: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  pending: 'bg-sun-50 text-sun-600 border-sun-100',
  rejected: 'bg-berry-50 text-berry-600 border-berry-100',
  accepted: 'bg-leaf-50 text-leaf-700 border-leaf-100',
  declined: 'bg-berry-50 text-berry-600 border-berry-100',
};

export function StatusBadge({ status }: { status: string }) {
  const tone = badgeTones[status] ?? 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}
