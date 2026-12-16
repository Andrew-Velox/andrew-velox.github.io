interface FooterLinkProps {
  icon: React.ReactNode;
  href: string;
  label: string;
  className?: string;
}

export function FooterLink({ icon, href, label, className = '' }: FooterLinkProps) {
  return (
    <a
      href={href}
      target={href.startsWith('mailto:') ? undefined : '_blank'}
      rel={href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
      aria-label={label}
      className={`transition-colors text-current opacity-80 hover:opacity-100 ${className}`}
    >
      {icon}
    </a>
  );
}
