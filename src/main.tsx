import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/reset.css';
import './styles/theme.css';
import './styles/leaflet.css';

if (import.meta.env.DEV) {
  // Eager-load and install test hooks so Playwright can manipulate the running app.
  void import('./test-hooks/windowHooks').then(({ installDroneTestHooks }) => installDroneTestHooks());
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
