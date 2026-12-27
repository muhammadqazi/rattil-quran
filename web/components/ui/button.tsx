import type { ComponentProps } from 'react';

/**
 * Rattil's buttons. One filled pill per screen at most ("primary": the text colour filled, so white on
 * the dark site and black on the light one); "secondary" is the outlined pill; "ghost" is text only;
 * "icon" is a round outlined button for a single symbol (give it an aria-label).
 */
type Variant = 'primary' | 'secondary' | 'ghost' | 'icon';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,border-color,color,opacity,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50';
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:opacity-85',
  secondary: 'border border-hairline text-ink hover:border-ink-3',
  ghost: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
  icon: 'border border-hairline text-ink hover:border-ink-3',
};
const sizes: Record<Size, string> = {
  sm: 'h-10 px-4 text-[14px]',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-14 px-7 text-[16px]',
};
const iconSizes: Record<Size, string> = { sm: 'size-10', md: 'size-11', lg: 'size-12' };

/** The class for a button look, for links and other elements that should look like a button. */
export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', extra = '') =>
  `${base} ${variants[variant]} ${variant === 'icon' ? iconSizes[size] : sizes[size]} ${extra}`;

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...rest }: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}
