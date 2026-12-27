import Link from 'next/link';

import { Icon, type IconName } from './icon';

/**
 * The site's buttons. One filled pill per screen (primary, white on dark); the rest are outlined.
 * Danger is an outline in the text colour, never red; the words say what it does.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra = '') {
  const v = variant === 'primary' ? ' btn-primary' : variant === 'danger' ? ' btn-danger' : variant === 'ghost' ? ' btn-ghost' : '';
  const s = size === 'sm' ? ' btn-sm' : size === 'lg' ? ' btn-lg' : '';
  return `btn${v}${s}${extra ? ` ${extra}` : ''}`;
}

type Common = { variant?: ButtonVariant; size?: ButtonSize; icon?: IconName; className?: string; children: React.ReactNode };

export function Button({ variant, size, icon, className = '', children, type = 'button', ...rest }: Common & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 16} />}
      {children}
    </button>
  );
}

/** A link that looks like a button. Site paths go through next/link. */
export function ButtonLink({ href, variant, size, icon, className = '', children, ...rest }: Common & { href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const cls = buttonClass(variant, size, className);
  const inner = (
    <>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 16} />}
      {children}
    </>
  );
  return href.startsWith('/') ? (
    <Link href={href} className={cls} {...rest}>
      {inner}
    </Link>
  ) : (
    <a href={href} className={cls} {...rest}>
      {inner}
    </a>
  );
}
