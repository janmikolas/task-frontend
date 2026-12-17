import type {ReactNode} from 'react';

export const cardClasses = 'rounded-2xl bg-surface p-6 shadow-card mobile:p-4';

export function Card({children}: {children: ReactNode}) {
  return <div className={`${cardClasses} mobile:w-full`}>{children}</div>;
}
