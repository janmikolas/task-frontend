import {useEffect} from 'react';
import {Card} from './components/Card';
import {ErrorNotice, Loading} from './components/Feedback';
import {Header} from './components/Header';
import type {TaskClient, User} from './data/client';
import {SessionRecoveryContext, useSessionRecovery} from './hooks/sessionRecovery';
import {useAction} from './hooks/useAction';
import {useRequest} from './hooks/useRequest';
import {messages} from './i18n';
import {AuthPage} from './pages/AuthPage';
import {WorkspacePage} from './pages/WorkspacePage';
import {confirmNavigation, navigate, routes, useRoute, type Route} from './routes';

export default function App({client, demoUsername}: {client: TaskClient; demoUsername?: string}) {
  const route = useRoute();
  const session = useRequest(client.getSession);
  const user = session.state.status === 'success' ? session.state.data : null;
  const authPage = route.page === 'login' || route.page === 'register';
  useEffect(() => {
    if (session.state.status !== 'success') return;
    if (!user && route.page === 'unknown') navigate(routes.login, {replace: true});
    if (user && (authPage || route.page === 'unknown')) navigate(routes.tasks, {replace: true});
  }, [authPage, route.page, session.state.status, user]);

  let content;
  if (session.state.status === 'loading') {
    content = (
      <div className="mx-auto mt-6 max-w-auth">
        <Card>
          <Loading>{messages.app.loading}</Loading>
        </Card>
      </div>
    );
  } else if (session.state.status === 'error') {
    content = (
      <div className="mx-auto mt-6 max-w-auth">
        <Card>
          <ErrorNotice error={session.state.error} retry={session.retry} />
        </Card>
      </div>
    );
  } else if (!user) {
    const mode = route.page === 'register' ? 'register' : 'login';
    content = (
      <AuthPage
        key={mode}
        mode={mode}
        demoUsername={demoUsername}
        submit={mode === 'register' ? client.register : client.login}
        onAuthenticated={session.setData}
      />
    );
  }

  return (
    <div className="mx-auto max-w-app px-4 pb-12">
      {user ? (
        <SignedInWorkspace
          key={user.username}
          user={user}
          client={client}
          onLogout={() => {
            session.setData(null);
            navigate(routes.login, {replace: true, confirmed: true});
          }}
          route={route}
        />
      ) : (
        <main>{content}</main>
      )}
    </div>
  );
}

function SignedInWorkspace({
  user,
  client,
  onLogout,
  route,
}: {
  user: User;
  client: TaskClient;
  onLogout: () => void;
  route: Route;
}) {
  const logout = useAction();
  const recovery = useSessionRecovery();

  return (
    <>
      {!recovery.expired && (
        <Header
          user={user}
          pending={logout.pending}
          onLogout={() => {
            if (confirmNavigation()) void logout.run(client.logout, onLogout);
          }}
        />
      )}
      <main>
        <div hidden={recovery.expired}>
          <ErrorNotice error={logout.error} />
          <SessionRecoveryContext value={recovery}>
            <WorkspacePage key={route.workspaceUuid} user={user} client={client} route={route} />
          </SessionRecoveryContext>
        </div>
        {recovery.expired && (
          <AuthPage
            mode="reauthenticate"
            username={user.username}
            submit={async (credentials) => {
              const authenticated = await client.login(credentials);
              if (authenticated.username !== user.username) {
                throw new Error(messages.auth.resumeAccount);
              }
              return authenticated;
            }}
            onAuthenticated={recovery.resume}
          />
        )}
      </main>
    </>
  );
}
