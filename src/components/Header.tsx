import logo from '../assets/logo.svg';
import type {User} from '../data/client';
import {messages} from '../i18n';
import {routes} from '../routes';
import {Button} from './Button';
import {Link} from './Link';

export function Wordmark({large = false}: {large?: boolean}) {
  return (
    <span
      className={`inline-flex items-center gap-2 leading-none font-bold ${large ? 'h-8 text-title' : 'h-7 text-body'}`}
      role="img"
      aria-label={messages.app.name}
    >
      <img className="h-full w-auto" src={logo} alt="" />
      {messages.app.name}
    </span>
  );
}

export function Header({
  user,
  onLogout,
  pending,
}: {
  user: User;
  onLogout: () => void;
  pending: boolean;
}) {
  const initials = user.username
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return (
    <header className="flex items-center justify-between gap-4 py-6">
      <Link href={routes.tasks} aria-label={messages.app.home}>
        <Wordmark />
      </Link>
      <div className="flex min-w-0 items-center gap-2 text-ui font-medium">
        <span
          className="grid size-6 flex-none place-items-center rounded-full bg-avatar text-tiny text-inverse"
          aria-hidden="true"
        >
          {initials}
        </span>
        <span className="truncate">{user.username}</span>
        <Button
          variant="ghost"
          size="compact"
          className="flex-none"
          disabled={pending}
          onClick={onLogout}
        >
          {messages.auth.logout}
        </Button>
      </div>
    </header>
  );
}
