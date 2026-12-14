import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { AboutPage } from './pages/AboutPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CctvServicesPage } from './pages/CctvServicesPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { InternetServicesPage } from './pages/InternetServicesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { AdminPortal } from './pages/admin/AdminPortal';
import { CustomerPortal } from './pages/customer/CustomerPortal';
import { TechnicianPortal } from './pages/technician/TechnicianPortal';
import { UserRole } from './types/models';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
);

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <ScrollToTop />
            <OfflineIndicator />
            <CartDrawer />
            <Routes>
              {/* Public Website */}
              <Route
                path="/"
                element={
                  <PublicLayout>
                    <HomePage />
                  </PublicLayout>
                }
              />
              <Route
                path="/internet"
                element={
                  <PublicLayout>
                    <InternetServicesPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/cctv"
                element={
                  <PublicLayout>
                    <CctvServicesPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/shop"
                element={
                  <PublicLayout>
                    <ShopPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/shop/:productId"
                element={
                  <PublicLayout>
                    <ProductDetailPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/about"
                element={
                  <PublicLayout>
                    <AboutPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/contact"
                element={
                  <PublicLayout>
                    <ContactPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/login"
                element={
                  <PublicLayout>
                    <LoginPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicLayout>
                    <RegisterPage />
                  </PublicLayout>
                }
              />

              {/* Role-Protected Portals */}
              <Route
                path="/customer/*"
                element={
                  <ProtectedRoute allowedRoles={[UserRole.CUSTOMER, UserRole.ADMIN]}>
                    <CustomerPortal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/technician/*"
                element={
                  <ProtectedRoute allowedRoles={[UserRole.TECHNICIAN, UserRole.ADMIN]}>
                    <TechnicianPortal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute allowedRoles={[UserRole.ADMIN]}>
                    <AdminPortal />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
