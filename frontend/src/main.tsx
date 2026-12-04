import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { AuthProvider } from '@/auth/AuthProvider';
import { ToastProvider } from '@/components/Toast';
import { cacheIdentity, OFFLINE_MAX_AGE, queryClient, queryPersister } from '@/offline/queryClient';
import { App } from './App';
import '@/theme/style.css';
import '@/layout/print.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      // Cache relu au lancement seulement s'il appartient au compte (et au dépôt) actif.
      persistOptions={{ persister: queryPersister, maxAge: OFFLINE_MAX_AGE, buster: cacheIdentity() }}
    >
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
);
