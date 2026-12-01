import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { App } from './App';
import i18n from './i18n';
import { RoleProvider } from './RoleSwitch';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <BrowserRouter>
          <RoleProvider>
            <App />
          </RoleProvider>
        </BrowserRouter>
        <Toaster
          position="bottom-left"
          toastOptions={{ closeButtonAriaLabel: i18n.t('update.dismiss') }}
        />
      </I18nextProvider>
    </QueryClientProvider>
  </StrictMode>,
);
