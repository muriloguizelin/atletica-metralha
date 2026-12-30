import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { Navbar } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { StorePage } from './pages/StorePage';
import { IntermedPage } from './pages/IntermedPage';
import { MembershipPage } from './pages/MembershipPage';
import { OrdersPage } from './pages/OrdersPage';
import { AuthPage } from './pages/AuthPage';
import { AdminPage } from './pages/AdminPage';
import { DiretoriaLoginPage } from './pages/DiretoriaLoginPage';
import { SportsPage } from './pages/SportsPage';
import { EventsPage } from './pages/EventsPage';
import { InstallmentsPage } from './pages/InstallmentsPage';
import { PublicInstallmentPage } from './pages/PublicInstallmentPage';

function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <CartDrawer />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SiteSettingsProvider>
        <AuthProvider>
          <CartProvider>
            <Routes>
              {/* Sistema à parte da Diretoria */}
              <Route path="/diretoria/entrar" element={<DiretoriaLoginPage />} />
              <Route path="/diretoria" element={<AdminPage />} />
              <Route path="/admin" element={<Navigate to="/diretoria" replace />} />

              {/* Loja Pública e Área do Aluno */}
              <Route
                path="/"
                element={
                  <StoreLayout>
                    <HomePage />
                  </StoreLayout>
                }
              />
              <Route
                path="/loja"
                element={
                  <StoreLayout>
                    <StorePage />
                  </StoreLayout>
                }
              />
              <Route
                path="/intermed"
                element={
                  <StoreLayout>
                    <IntermedPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/esportes"
                element={
                  <StoreLayout>
                    <SportsPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/eventos"
                element={
                  <StoreLayout>
                    <EventsPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/parcelas"
                element={
                  <StoreLayout>
                    <InstallmentsPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/parcelamento/:token"
                element={
                  <StoreLayout>
                    <PublicInstallmentPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/associacao"
                element={
                  <StoreLayout>
                    <MembershipPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/pedidos"
                element={
                  <StoreLayout>
                    <OrdersPage />
                  </StoreLayout>
                }
              />
              <Route
                path="/entrar"
                element={
                  <StoreLayout>
                    <AuthPage />
                  </StoreLayout>
                }
              />
            </Routes>
          </CartProvider>
        </AuthProvider>
      </SiteSettingsProvider>
    </BrowserRouter>
  );
}
