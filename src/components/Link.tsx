import type {ComponentPropsWithoutRef} from 'react';
import {navigate} from '../routes';

export function Link({onClick, ...props}: ComponentPropsWithoutRef<'a'>) {
  return (
    <a
      {...props}
      onClick={(event) => {
        onClick?.(event);
        const link = event.currentTarget;
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          !link.hasAttribute('href') ||
          (link.target && link.target !== '_self') ||
          link.hasAttribute('download')
        ) {
          return;
        }

        const url = new URL(link.href);
        if (url.origin !== window.location.origin || url.hash) return;

        event.preventDefault();
        navigate(url.pathname + url.search);
      }}
    />
  );
}
