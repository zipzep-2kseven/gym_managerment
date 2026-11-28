import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext.js';
import { I18nProvider } from './i18n/I18nProvider';
import { AppRoutes } from './routes/AppRoutes.js';
import './styles/base.css';
import './index.css';
import './gym.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0, networkMode: 'always' }, mutations: { retry: false, gcTime: 0, networkMode: 'always' } } });

export function App() {
  return (
    <QueryClientProvider client={queryClient}><BrowserRouter>
      <AuthProvider>
        <I18nProvider>
          <AppRoutes />
        </I18nProvider>
      </AuthProvider>
    </BrowserRouter></QueryClientProvider>
  );
}

export default App;
