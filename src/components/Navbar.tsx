import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Menu, X, ArrowRight, Loader2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { User as FirebaseUser } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import BrandLogo from './BrandLogo';
import { ProductService, Product, getProductCategories } from '../services/storeService';
import { formatPrice } from '../lib/utils';

interface NavbarProps {
  onCartClick: () => void;
  user: FirebaseUser | null;
  userRole: string | null;
}

export default function Navbar({ onCartClick, user, userRole }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [searchError, setSearchError] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { itemCount } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSearchOpen) return;
    setTimeout(() => searchInputRef.current?.focus(), 60);

    if (allProducts.length === 0) {
      setLoadingProducts(true);
      setSearchError('');
      ProductService.getAllProducts()
        .then(prods => {
          setAllProducts(prods);
        })
        .catch(() => {
          setSearchError('Unable to load products right now.');
        })
        .finally(() => {
          setLoadingProducts(false);
        });
    }
  }, [isSearchOpen, allProducts.length]);

  const matchingProducts = searchTerm.trim()
    ? allProducts.filter(p => {
        const q = searchTerm.toLowerCase().trim();
        const cats = getProductCategories(p).join(' ').toLowerCase();
        const colors = (p.colors || []).join(' ').toLowerCase();
        return (
          p.name?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          cats.includes(q) ||
          colors.includes(q) ||
          p.sku?.toLowerCase().includes(q)
        );
      })
    : allProducts.slice(0, 6);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setIsSearchOpen(false);
    setIsMenuOpen(false);
    if (q) {
      navigate(`/collections/all?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/collections/all');
    }
  };

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100">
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
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="flex items-center gap-1.5 text-[13px] font-bold uppercase hover:text-brand-gray transition-colors cursor-pointer"
                aria-label="Search products"
              >
                <Search className="w-4 h-4" />
                <span className="hidden lg:inline">Search</span>
              </button>
              <Link to="/orders" className="text-[13px] font-bold uppercase hidden lg:block hover:text-brand-gray transition-colors">
                {user ? 'Orders' : 'Track Order'}
              </Link>
              <Link to={user ? '/account' : '/login'} className="text-[13px] font-bold uppercase hidden lg:block hover:text-brand-gray transition-colors">
                {user ? 'Account' : 'Login'}
              </Link>
              <button
                type="button"
                onClick={onCartClick}
                className="flex items-center gap-1.5 md:gap-2 text-[13px] font-bold uppercase cursor-pointer"
              >
                <span className="hidden sm:block">Cart</span>
                <div className="bg-brand-ink text-white w-[18px] h-[18px] rounded-full text-[10px] flex items-center justify-center">
                  {itemCount}
                </div>
              </button>
              <button
                type="button"
                className="md:hidden p-2 hover:bg-brand-muted rounded-full transition-colors"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                aria-label="Toggle menu"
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
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full flex items-center gap-2 text-left text-sm font-bold uppercase tracking-widest py-2 px-3 bg-gray-100"
                >
                  <Search className="w-4 h-4" /> Search Products...
                </button>
                <Link to="/collections/all" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>All Products</Link>
                <Link to="/collections/new-arrivals" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>New Arrivals</Link>
                <Link to="/collections/men" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Men</Link>
                <Link to="/collections/women" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Women</Link>
                <Link to="/collections/accessories" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>Accessories</Link>
                <Link to="/collections/sale" className="block text-lg font-bold uppercase tracking-widest py-2 text-red-600" onClick={() => setIsMenuOpen(false)}>Sale</Link>
                <Link to="/orders" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>
                  {user ? 'Order History' : 'Track Order'}
                </Link>
                {user ? (
                  <Link to="/account" className="block text-lg font-bold uppercase tracking-widest py-2" onClick={() => setIsMenuOpen(false)}>My Account</Link>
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

      {/* Search Modal */}
      <AnimatePresence>
        {isSearchOpen && (
          <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSearchOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="relative w-full max-w-2xl bg-white border-2 border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden z-10"
            >
              <form onSubmit={handleSearchSubmit} className="flex items-center border-b-2 border-black p-4 gap-3 bg-gray-50">
                <Search className="w-5 h-5 text-black shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search hoodies, compression shirts, men, women, SKU..."
                  className="flex-1 bg-transparent font-bold text-sm focus:outline-none"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="text-xs font-bold uppercase text-gray-500 hover:text-black px-2"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-gray-800"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(false)}
                  className="p-1.5 hover:bg-gray-200 rounded-full"
                  aria-label="Close search"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>

              <div className="max-h-[60vh] overflow-y-auto p-4 sm:p-6">
                {loadingProducts ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading Catalog...
                  </div>
                ) : searchError ? (
                  <p className="py-8 text-center text-xs font-bold text-red-600 uppercase tracking-widest">{searchError}</p>
                ) : matchingProducts.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm font-black uppercase tracking-widest text-gray-500">
                      No products matched "{searchTerm}"
                    </p>
                    <Link
                      to="/collections/all"
                      onClick={() => setIsSearchOpen(false)}
                      className="inline-block px-5 py-2.5 bg-black text-white text-xs font-black uppercase tracking-widest"
                    >
                      Browse All Gear
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        {searchTerm.trim() ? `Matches (${matchingProducts.length})` : 'Popular Gear'}
                      </span>
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="text-[10px] font-black uppercase tracking-widest underline flex items-center gap-1 hover:opacity-70"
                      >
                        View in Catalog <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {matchingProducts.slice(0, 8).map(prod => (
                        <Link
                          key={prod.id}
                          to={`/product/${prod.id}`}
                          onClick={() => setIsSearchOpen(false)}
                          className="flex items-center gap-3 p-2.5 border border-gray-200 hover:border-black transition-colors bg-white"
                        >
                          <img
                            src={prod.images?.[0]}
                            alt={prod.name}
                            className="w-14 h-16 object-cover bg-gray-100 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold uppercase text-gray-400 truncate">
                              {getProductCategories(prod).join(' • ')}
                            </p>
                            <p className="text-xs font-black uppercase tracking-tight truncate">{prod.name}</p>
                            <p className="text-xs font-bold text-gray-700 mt-0.5">{formatPrice(prod.price)}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
