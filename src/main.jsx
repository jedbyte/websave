import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './AuthGate';
import { EnvProvider } from './context/EnvContext';
import { ThemeProvider } from './context/ThemeContext';
import { SubscriptionProvider } from './context/SubscriptionContext';
import { ToastProvider } from './components/ui/Toast';
import { IconContext } from '@phosphor-icons/react';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <EnvProvider>
          <SubscriptionProvider>
            <ToastProvider>
              <IconContext.Provider value={{ weight: 'regular' }}>
                <App />
              </IconContext.Provider>
            </ToastProvider>
          </SubscriptionProvider>
        </EnvProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
