/** A home-page section title with its icon, and optionally something quiet on the right (a total, a link) */
export default function SectionHeading({
  icon: Icon,
  children,
  aside,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-white/15 pb-3">
      <Icon className="h-6 w-6 shrink-0 text-white/80" aria-hidden />
      <h2 className="min-w-0 flex-1 font-serif text-2xl italic text-white sm:text-3xl">{children}</h2>
      {aside}
    </div>
  );
}
