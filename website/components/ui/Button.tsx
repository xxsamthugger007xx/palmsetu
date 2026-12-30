import Link from 'next/link';
import type { ComponentProps } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

const base =
  'inline-flex items-center justify-center gap-2 rounded-pill font-medium transition-[filter,background-color,border-color,color] duration-200 focus-visible:outline-offset-4';

const variants: Record<Variant, string> = {
  primary: 'bg-cta text-white shadow-[0_8px_30px_-10px_rgba(106,90,240,0.7)] hover:brightness-110',
  secondary:
    'border border-border bg-surface/60 text-text-primary hover:border-brand-accentBorder hover:bg-surface-elevated',
  ghost: 'text-text-secondary hover:text-text-primary',
};

const sizes = {
  md: 'h-11 px-5 text-small',
  lg: 'h-12 px-6 text-body',
};

type Props = ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes };

export function Button({ variant = 'primary', size = 'md', className = '', ...props }: Props) {
  return <Link className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}
