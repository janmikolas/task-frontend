import {useEffect} from 'react';
import {Card} from './components/Card';
import {ErrorNotice, Loading} from './components/Feedback';
import {Header} from './components/Header';
import type {TaskClient} from './data/client';
import {useAction} from './hooks/useAction';
import {useRequest} from './hooks/useRequest';
import {messages} from './i18n';
import {AuthPage} from './pages/AuthPage';
import {WorkspacePage} from './pages/WorkspacePage';
import {navigate, routes, useRoute} from './routes';

export default function App({client, demoUsername}: {client: TaskClient; demoUsername?: string}) {
  const route = useRoute();
  const session = useRequest(client.getSession);
  const logout = useAction();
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
      <div className="auth">
        <Card>
          <Loading>{messages.app.loading}</Loading>
        </Card>
      </div>
    );
  } else if (session.state.status === 'error') {
    content = (
      <div className="auth">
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
  } else {
    content = (
      <WorkspacePage
        key={`${user.username}:${route.workspaceUuid ?? ''}`}
        user={user}
        client={client}
        route={route}
      />
    );
  }

  return (
    <div className="layout">
      {user && (
        <Header
          user={user}
          pending={logout.pending}
          onLogout={() =>
            void logout.run(client.logout, () => {
              session.setData(null);
              navigate(routes.login, {replace: true});
            })
          }
        />
      )}
      <main>
        {user && <ErrorNotice error={logout.error} />}
        {content}
      </main>
    </div>
  );
}
