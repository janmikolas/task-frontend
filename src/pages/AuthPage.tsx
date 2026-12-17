import {useState, type FormEvent} from 'react';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {ErrorNotice} from '../components/Feedback';
import {Field} from '../components/Field';
import {Wordmark} from '../components/Header';
import {Icon, iconButtonClasses} from '../components/Icon';
import {Link} from '../components/Link';
import type {Credentials, User} from '../data/client';
import {useAction} from '../hooks/useAction';
import {messages} from '../i18n';
import {routes} from '../routes';

type AuthPageProps = {
  submit: (credentials: Credentials) => Promise<User>;
  onAuthenticated: (user: User) => void;
} & (
  | {mode: 'login' | 'register'; demoUsername?: string}
  | {mode: 'reauthenticate'; username: string; demoUsername?: never}
);

export function AuthPage(props: AuthPageProps) {
  const {mode, demoUsername, submit, onAuthenticated} = props;
  const registering = mode === 'register';
  const reauthenticating = props.mode === 'reauthenticate';
  const initialUsername = reauthenticating ? props.username : '';
  const submitLabel = registering ? messages.auth.register : messages.auth.login;
  const pendingLabel = registering ? messages.auth.registering : messages.auth.loggingIn;
  const action = useAction();
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [title, intro] = reauthenticating
    ? [messages.auth.expiredTitle, messages.auth.expiredIntro]
    : registering
      ? [messages.auth.registerTitle, messages.auth.registerIntro]
      : [messages.auth.loginTitle, messages.auth.loginIntro];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    action.clearError();
    if (username.trim() && password) {
      void action.run(() => submit({username: username.trim(), password}), onAuthenticated);
    }
  }

  return (
    <div className="mx-auto mt-6 max-w-auth">
      {demoUsername && (
        <p className="mb-4 rounded-lg bg-brand/10 px-3 py-2 text-center text-caption">
          {registering
            ? messages.demo.register
            : messages.demo.login(<strong>{demoUsername}</strong>)}
        </p>
      )}
      <div className="mb-6 flex justify-center">
        <Wordmark large />
      </div>
      <Card>
        <h1>{title}</h1>
        <p className="mt-2 mb-6 text-ui text-muted">{intro}</p>
        <ErrorNotice error={action.error} />
        <form onSubmit={handleSubmit} noValidate aria-busy={action.pending}>
          <Field
            label={messages.auth.username}
            required
            error={submitted && !username.trim() ? messages.common.required : undefined}
          >
            {(control) => (
              <input
                {...control}
                autoComplete="username"
                value={username}
                disabled={action.pending}
                readOnly={reauthenticating}
                onChange={(event) => setUsername(event.target.value)}
              />
            )}
          </Field>
          <Field
            label={messages.auth.password}
            required
            error={submitted && !password ? messages.common.required : undefined}
          >
            {(control) => (
              <>
                <input
                  {...control}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  autoFocus={reauthenticating}
                  value={password}
                  disabled={action.pending}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  className={`${iconButtonClasses} mr-1.5`}
                  type="button"
                  aria-label={
                    showPassword ? messages.auth.hidePassword : messages.auth.showPassword
                  }
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <Icon name={showPassword ? 'hide' : 'show'} />
                </button>
              </>
            )}
          </Field>
          <Button type="submit" fullWidth disabled={action.pending}>
            {action.pending ? pendingLabel : submitLabel}
            <Icon name="forward" />
          </Button>
        </form>
        {!reauthenticating && (
          <p className="mt-4 text-center text-ui text-muted [&_a]:font-medium [&_a]:text-brand [&_a:hover]:underline">
            {registering
              ? messages.auth.switchToLogin(<Link href={routes.login}>{messages.auth.login}</Link>)
              : messages.auth.switchToRegister(
                  <Link href={routes.register}>{messages.auth.register}</Link>
                )}
          </p>
        )}
      </Card>
    </div>
  );
}
