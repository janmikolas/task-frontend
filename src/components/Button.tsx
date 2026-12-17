import type {ComponentPropsWithoutRef} from 'react';
import {Link} from './Link';

const variants = {
  primary: 'bg-brand text-inverse not-disabled:hover:bg-brand-hover',
  secondary: 'bg-canvas not-disabled:hover:bg-canvas-hover',
  danger: 'bg-canvas text-danger not-disabled:hover:bg-canvas-hover',
  ghost: 'bg-transparent',
};

const sizes = {
  standard: 'px-5 py-2.5',
  compact: 'px-2.5 py-1.25',
  square: 'w-12 min-h-12 p-0',
};

type Appearance = {variant?: keyof typeof variants; size?: keyof typeof sizes; fullWidth?: boolean};

function buttonClass(
  {variant = 'primary', size = 'standard', fullWidth}: Appearance,
  className = ''
) {
  return `inline-flex items-center justify-center gap-2 rounded-button text-ui font-medium whitespace-nowrap ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim();
}

export function Button({
  variant,
  size,
  fullWidth,
  className,
  type = 'button',
  ...props
}: ComponentPropsWithoutRef<'button'> & Appearance) {
  return (
    <button {...props} type={type} className={buttonClass({variant, size, fullWidth}, className)} />
  );
}

export function ButtonLink({
  variant,
  size,
  fullWidth,
  className,
  ...props
}: ComponentPropsWithoutRef<'a'> & Appearance) {
  return <Link {...props} className={buttonClass({variant, size, fullWidth}, className)} />;
}
