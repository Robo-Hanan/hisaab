import type { ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  warning?: string;
  children: ReactNode;
  className?: string;
}

// Form field chrome — Hisaab_Design_Document.md §7.5
export function FormField({ label, htmlFor, error, warning, children, className = '' }: FormFieldProps) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block font-body text-xs font-semibold uppercase tracking-[0.05em] text-neutral-700"
      >
        {label}
      </label>
      {children}
      {warning && (
        <p className="mt-1 flex items-center gap-1 font-body text-xs text-warning-text">{warning}</p>
      )}
      {error && (
        <p className="mt-1 flex items-center gap-1 font-body text-xs text-expense-text">{error}</p>
      )}
    </div>
  );
}
