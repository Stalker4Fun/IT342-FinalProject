import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

const ROLE_PILL_STYLES = {
  donor: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  recipient: 'bg-teal-50 text-teal-800 border-teal-200/80',
  admin: 'bg-slate-900 text-emerald-300 border-slate-800',
};

export const DashboardHeader = ({
  badge,
  roleTone = 'donor',
  breadcrumbs,
  title,
  subtitle,
  actions,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-slate-200/80">
    <div className="space-y-1.5 min-w-0">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs font-medium text-slate-500">
          {breadcrumbs.map((crumb, index) => (
            <span key={crumb.label} className="inline-flex items-center gap-1.5">
              {index > 0 && <span className="text-slate-300">/</span>}
              {crumb.to ? (
                <Link to={crumb.to} className="text-emerald-700 hover:text-emerald-800 hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-slate-600">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      {badge && (
        <div>
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
              ROLE_PILL_STYLES[roleTone] || ROLE_PILL_STYLES.donor
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {badge}
          </span>
        </div>
      )}
      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-slate-500 max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {actions}
      </div>
    )}
  </div>
);

const STAT_TONES = {
  emerald: {
    card: 'border-slate-200/80 hover:border-emerald-200',
    iconBox: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60',
    value: 'text-slate-900',
    sub: 'text-emerald-700/90',
  },
  teal: {
    card: 'border-slate-200/80 hover:border-teal-200',
    iconBox: 'bg-teal-50 text-teal-600 ring-1 ring-teal-200/60',
    value: 'text-slate-900',
    sub: 'text-teal-700/90',
  },
  amber: {
    card: 'border-amber-200/90 bg-gradient-to-br from-white to-amber-50/40 hover:border-amber-300',
    iconBox: 'bg-amber-100/80 text-amber-700 ring-1 ring-amber-200/80',
    value: 'text-amber-950',
    sub: 'text-amber-700',
  },
  slate: {
    card: 'border-slate-200/80 hover:border-slate-300',
    iconBox: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/80',
    value: 'text-slate-900',
    sub: 'text-slate-500',
  },
};

export const StatCard = ({
  label,
  value,
  helper,
  icon: Icon,
  tone = 'slate',
  className = '',
}) => {
  const styles = STAT_TONES[tone] || STAT_TONES.slate;
  return (
    <div
      className={`bento-card-interactive p-5 flex flex-col justify-between ${styles.card} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 leading-snug">
          {label}
        </p>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBox}`}>
            <Icon className="w-4.5 h-4.5" strokeWidth={2} />
          </div>
        )}
      </div>
      <div className="mt-3.5">
        <p className={`font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${styles.value}`}>
          {value}
        </p>
        {helper && (
          <p className={`text-xs font-medium mt-1 ${styles.sub}`}>
            {helper}
          </p>
        )}
      </div>
    </div>
  );
};

export const StatusBadge = ({ label, badgeClass, dotClass = 'bg-current' }) => (
  <span
    className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold border ${badgeClass}`}
  >
    <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
    {label}
  </span>
);

export const AlertBanner = ({ variant = 'success', message, onDismiss }) => {
  if (!message) return null;
  const isError = variant === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-3 shadow-xs ${
        isError
          ? 'bg-rose-50 border-rose-200 text-rose-800'
          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isError ? (
          <AlertCircle className="w-4.5 h-4.5 text-rose-600 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
        )}
        <span className="font-medium leading-snug">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className={`p-1 rounded-lg transition-colors shrink-0 ${
            isError ? 'text-rose-700 hover:bg-rose-100' : 'text-emerald-700 hover:bg-emerald-100'
          }`}
          aria-label={isError ? 'Dismiss error' : 'Dismiss message'}
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export const LoadingCard = ({ label = 'Loading...' }) => (
  <div className="bento-card py-16 px-6 flex flex-col items-center justify-center space-y-3">
    <div className="w-9 h-9 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
    <p className="font-mono text-xs font-medium text-slate-500">{label}</p>
  </div>
);

export const PaginationBar = ({
  page,
  totalPages,
  totalElements,
  first,
  last,
  loading,
  itemLabel = 'items',
  onPrevious,
  onNext,
}) => {
  if (totalPages <= 1) return null;
  return (
    <div className="bento-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-3.5">
      <p className="font-mono text-xs font-medium text-slate-500 tabular-nums">
        Page <span className="font-semibold text-slate-800">{page + 1}</span> of{' '}
        <span className="font-semibold text-slate-800">{totalPages}</span>{' '}
        <span className="text-slate-300">•</span> {totalElements} {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={first || loading}
          onClick={onPrevious}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>
        <button
          type="button"
          disabled={last || loading}
          onClick={onNext}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
