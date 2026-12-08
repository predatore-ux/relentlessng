import { HashRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from './context/AuthContext';

// Pages
import Home from './pages/Home';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import AdminDashboard from './pages/admin/Dashboard';
import AdminProducts from './pages/admin/Products';
import AdminOrders from './pages/admin/Orders';
import AdminSettings from './pages/admin/Settings';
import AdminUsers from './pages/admin/Users';
import AdminGallery from './pages/admin/Gallery';
import AdminLogin from './pages/admin/Login';
import OrderHistory from './pages/OrderHistory';
import PolicyPage from './pages/PolicyPage';
import CategoryPage from './pages/CategoryPage';
import Login from './pages/Login';
import Account from './pages/Account';

// Components
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import ErrorBoundary from './components/ErrorBoundary';

export default function App() {
  const { user, userRole, loading } = useAuth();
  const [isCartOpen, setIsCartOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-black text-white">
        <div className="animate-pulse text-2xl font-bold tracking-tighter">RELENTLESS.NG</div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Router>
        <div className="min-h-screen bg-white text-black font-sans selection:bg-black selection:text-white">
          <Navbar onCartClick={() => setIsCartOpen(true)} user={user} userRole={userRole} />

          <main className="pt-16">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/orders" element={<OrderHistory />} />
              <Route path="/collections/:categoryName" element={<CategoryPage />} />
              <Route path="/shipping" element={<PolicyPage type="shipping" />} />
              <Route path="/returns" element={<PolicyPage type="returns" />} />
              <Route path="/size-guide" element={<PolicyPage type="size-guide" />} />
              <Route path="/faq" element={<PolicyPage type="faq" />} />
              <Route path="/contact" element={<PolicyPage type="contact" />} />
              <Route path="/privacy" element={<PolicyPage type="privacy" />} />
              <Route path="/terms" element={<PolicyPage type="terms" />} />
              <Route path="/:type" element={<PolicyPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/account" element={<Account />} />
              <Route path="/admin/login" element={<AdminLogin />} />

              {/* Admin Routes */}
              <Route
                path="/admin/*"
                element={
                  userRole === 'admin' ? (
                    <Routes>
                      <Route path="/" element={<AdminDashboard />} />
                      <Route path="/orders" element={<AdminOrders />} />
                      <Route path="/products" element={<AdminProducts />} />
                      <Route path="/settings" element={<AdminSettings />} />
                      <Route path="/users" element={<AdminUsers />} />
                      <Route path="/gallery" element={<AdminGallery />} />
                    </Routes>
                  ) : (
                    <Navigate to="/admin/login" />
                  )
                }
              />
            </Routes>
          </main>

          <Footer />
          <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

          {userRole === 'admin' && (
            <Link
              to="/admin"
              className="fixed bottom-5 right-5 bg-brand-ink text-white px-5 py-2.5 rounded-full text-[11px] font-bold flex items-center gap-2.5 shadow-xl z-[100] hover:scale-105 transition-transform"
            >
              <div className="w-2 h-2 rounded-full bg-[#00FF00]"></div>
              ADMIN DASHBOARD • /admin
            </Link>
          )}
        </div>
      </Router>
    </ErrorBoundary>
  );
}
