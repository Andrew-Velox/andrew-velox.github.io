// A GitHub glyph beside its number (★ 456, a merge icon and 28). The word lives in the tooltip and for screen readers,
// so the figures read at a glance and the page stays quiet. Used by Open Source, Selected repositories and Overview.
export default function Glyph({
  icon: Icon,
  value,
  label,
  className = '',
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  value: React.ReactNode;
  /** What the number counts, e.g. "stars" */
  label: string;
  className?: string;
}) {
  return (
    <span title={`${value} ${label}`} className={`inline-flex items-center gap-1 font-mono tabular-nums ${className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
      {value}
      <span className="sr-only"> {label}</span>
    </span>
  );
}
