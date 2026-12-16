import type {ComponentPropsWithoutRef} from 'react';
import {Link} from './Link';

type Variant = 'primary' | 'secondary' | 'danger';
type Appearance = {variant?: Variant; fullWidth?: boolean};

function buttonClass({variant = 'primary', fullWidth}: Appearance) {
  return `button button--${variant}${fullWidth ? ' button--full' : ''}`;
}

export function Button({
  variant,
  fullWidth,
  type = 'button',
  ...props
}: ComponentPropsWithoutRef<'button'> & Appearance) {
  return <button {...props} type={type} className={buttonClass({variant, fullWidth})} />;
}

export function ButtonLink({
  variant,
  fullWidth,
  ...props
}: ComponentPropsWithoutRef<'a'> & Appearance) {
  return <Link {...props} className={buttonClass({variant, fullWidth})} />;
}
