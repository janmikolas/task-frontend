import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {httpClient} from './data/httpClient';
import {messages} from './i18n';
import {restoreLegacyRoute} from './routes';
import './theme/styles.css';
import {applyTheme} from './theme/applyTheme';

document.documentElement.lang = messages.locale;
applyTheme(document.documentElement);
restoreLegacyRoute();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App client={httpClient} />
  </StrictMode>
);
