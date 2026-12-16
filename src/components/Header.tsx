import logo from '../assets/logo.svg';
import type {User} from '../data/client';
import {messages} from '../i18n';
import {routes} from '../routes';
import {Button} from './Button';
import {Link} from './Link';

export function Wordmark() {
  return (
    <span className="wordmark" role="img" aria-label={messages.app.name}>
      <img src={logo} alt="" />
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
    <header className="topbar">
      <Link href={routes.tasks} aria-label={messages.app.home}>
        <Wordmark />
      </Link>
      <div className="account">
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="account__name">{user.username}</span>
        <Button variant="secondary" disabled={pending} onClick={onLogout}>
          {messages.auth.logout}
        </Button>
      </div>
    </header>
  );
}
