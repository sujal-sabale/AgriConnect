import { HashRouter } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { CommunityProvider } from './context/CommunityContext';
import { MarketplaceProvider } from './context/MarketplaceContext';
import AppRoutes from './routes/AppRoutes';

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ToastProvider>
          <CommunityProvider>
            <MarketplaceProvider>
              <HashRouter>
                <AppRoutes />
              </HashRouter>
            </MarketplaceProvider>
          </CommunityProvider>
        </ToastProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
