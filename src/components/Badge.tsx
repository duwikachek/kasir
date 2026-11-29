import React from 'react';

type BadgeVariant = 'success' | 'warning' | 'error' | 'neutral' | 'primary';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container-high text-neutral-80 border border-neutral-20',
  primary: 'bg-primary-container text-on-primary-container',
};

export const Badge: React.FC<{
  variant: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}> = ({ variant, children, className = '' }) => (
  <span
    role="status"
    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm shrink-0 ${VARIANT_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);
