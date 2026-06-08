const BASE_INPUT =
  'h-11 w-full rounded-md border bg-white px-3.5 font-body text-sm text-neutral-900 transition-colors placeholder:text-neutral-500 focus:outline-none focus:ring-3';

export function inputClassName(hasIssue?: boolean) {
  return `${BASE_INPUT} ${
    hasIssue
      ? 'border-warning-border focus:border-warning-border focus:ring-warning-border/15'
      : 'border-neutral-300 focus:border-primary-500 focus:ring-primary-500/15'
  }`;
}
