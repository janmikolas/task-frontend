import {messages} from '../i18n';
import {ButtonLink} from './Button';

export function Pagination({
  page = 1,
  hasPrevious,
  hasNext,
  href,
}: {
  page?: number;
  hasPrevious: boolean;
  hasNext: boolean;
  href: (page: number) => string;
}) {
  if (!hasPrevious && !hasNext) return null;

  return (
    <nav
      className="mt-5 flex flex-wrap items-center justify-center gap-3"
      aria-label={messages.pagination.label}
    >
      {hasPrevious && (
        <ButtonLink variant="secondary" href={href(page - 1)}>
          {messages.pagination.previous}
        </ButtonLink>
      )}
      <span className="text-ui text-muted" aria-current="page">
        {messages.pagination.page(page)}
      </span>
      {hasNext && (
        <ButtonLink variant="secondary" href={href(page + 1)}>
          {messages.pagination.next}
        </ButtonLink>
      )}
    </nav>
  );
}
