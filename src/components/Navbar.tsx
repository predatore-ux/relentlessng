import { Link } from 'react-router-dom';
import { ShoppingCart, User, Menu, X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../context/CartContext';
import { User as FirebaseUser } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import BrandLogo from './BrandLogo';

interface NavbarProps {
  onCartClick: () => void;
  user: FirebaseUser | null;
  userRole: string | null;
}

export default function Navbar({ onCartClick, user, userRole }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { itemCount } = useCart();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-bottom border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex-shrink-0 flex items-center gap-3">
            <BrandLogo className="h-8 w-auto" color="black" />
            <span className="text-2xl font-display tracking-tighter uppercase hidden sm:block">
              RELENTLESS<span className="text-brand-accent">.NG</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-8">
            <Link to="/collections/new-arrivals" className="text-[13px] font-bold uppercase hover:text-brand-gray transition-colors">New Arrivals</Link>
            <Link to="/collections/men" className="text-[13px] font-bold uppercase hover:text-brand-gray transition-colors">Men</Link>
            <Link to="/collections/women" className="text-[13px] font-bold uppercase hover:text-brand-gray transition-colors">Women</Link>
            <Link to="/collections/accessories" className="text-[13px] font-bold uppercase hover:text-brand-gray transition-colors">Accessories</Link>
            <Link to="/collections/sale" className="text-[13px] font-bold uppercase text-red-600 hover:text-red-700 transition-colors">Sale</Link>
            {userRole === 'admin' && (
              <Link to="/admin" className="text-[13px] font-bold uppercase text-brand-ink hover:opacity-70 transition-colors">Admin</Link>
            )}
          </div>

          {/* Icons */}
          <div className="flex items-center space-x-4 md:space-x-6">
            <button className="text-[13px] font-bold uppercase hidden lg:block">Search</button>
            {user && (
              <Link to="/orders" className="text-[13px] font-bold uppercase hidden lg:block hover:text-brand-gray transition-colors">
                Orders
              </Link>
            )}
            <Link to={user ? "/account" : "/login"} className="text-[13px] font-bold uppercase hidden lg:block">
              Account
            </Link>
            <button 
              onClick={onCartClick}
              className="flex items-center gap-1.5 md:gap-2 text-[13px] font-bold uppercase"
            >
              <span className="hidden sm:block">Cart</span>
              <div className="bg-brand-ink text-white w-[18px] h-[18px] rounded-full text-[10px] flex items-center justify-center">
                {itemCount}
              </div>
            </button>
            <button 
              className="md:hidden p-2 hover:bg-brand-muted rounded-full transition-colors"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t border-gray-100 overflow-hidden"
          >
            <div className="px-4 pt-2 pb-6 space-y-4">
              <Link to="/collections/new-arrivals" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>New Arrivals</Link>
              <Link to="/collections/men" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Men</Link>
              <Link to="/collections/women" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Women</Link>
              <Link to="/collections/accessories" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Accessories</Link>
              {user ? (
                <>
                  <Link to="/account" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>My Account</Link>
                  <Link to="/orders" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Order History</Link>
                </>
              ) : (
                <Link to="/login" className="block text-lg font-bold uppercase tracking-widest py-2 text-brand-accent bg-black px-4" onClick={() => setIsMenuOpen(false)}>Login / Join</Link>
              )}
              {userRole === 'admin' && (
                <Link to="/admin" className="block text-lg font-bold uppercase tracking-widest py-2 text-red-600" onClick={() => setIsMenuOpen(false)}>Admin Panel</Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
