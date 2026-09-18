import { Link } from 'react-router-dom';
import { Instagram, Twitter, Facebook, Mail, Phone, MapPin } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import BrandLogo from './BrandLogo';

export default function Footer() {
  const { settings } = useSettings();

  return (
    <footer className="bg-black text-white pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          {/* Brand */}
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-3">
              <BrandLogo className="h-10 w-auto" color="white" />
              <span className="text-3xl font-display tracking-tighter uppercase">
                Relentless<span className="text-brand-accent">.ng</span>
              </span>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed max-w-xs">
              Premium fitness apparel for those who never settle. Engineered for performance, designed for the bold.
            </p>
            <div className="flex space-x-4">
              {settings?.instagram && (
                <a href={`https://instagram.com/${settings.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="p-2 bg-white/10 rounded-full hover:bg-white hover:text-black transition-all">
                  <Instagram className="w-5 h-5" />
                </a>
              )}
              {settings?.twitter && (
                <a href={`https://twitter.com/${settings.twitter.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="p-2 bg-white/10 rounded-full hover:bg-white hover:text-black transition-all">
                  <Twitter className="w-5 h-5" />
                </a>
              )}
              {settings?.facebook && (
                <a href={`https://facebook.com/${settings.facebook}`} target="_blank" rel="noopener noreferrer" className="p-2 bg-white/10 rounded-full hover:bg-white hover:text-black transition-all">
                  <Facebook className="w-5 h-5" />
                </a>
              )}
            </div>
          </div>

          {/* Shop */}
          <div className="lg:pt-10">
            <h4 className="text-xs font-black uppercase tracking-[0.3em] mb-8">Shop</h4>
            <ul className="space-y-4 text-sm text-gray-400">
              <li><Link to="/" className="hover:text-white transition-colors">All Products</Link></li>
              <li><Link to="/collections/gym-wear" className="hover:text-white transition-colors">Gym Wear</Link></li>
              <li><Link to="/collections/compression" className="hover:text-white transition-colors">Compression</Link></li>
              <li><Link to="/collections/accessories" className="hover:text-white transition-colors">Accessories</Link></li>
              <li><Link to="/collections/new-arrivals" className="hover:text-white transition-colors">New Arrivals</Link></li>
            </ul>
          </div>

          {/* Support */}
          <div className="lg:pt-10">
            <h4 className="text-xs font-black uppercase tracking-[0.3em] mb-8">Support</h4>
            <ul className="space-y-4 text-sm text-gray-400">
              <li><Link to="/shipping" className="hover:text-white transition-colors">Shipping Policy</Link></li>
              <li><Link to="/returns" className="hover:text-white transition-colors">Returns & Exchanges</Link></li>
              <li><Link to="/size-guide" className="hover:text-white transition-colors">Size Guide</Link></li>
              <li><Link to="/faq" className="hover:text-white transition-colors">FAQs</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:pt-10">
            <h4 className="text-xs font-black uppercase tracking-[0.3em] mb-8">Contact</h4>
            <ul className="space-y-4 text-sm text-gray-400">
              <li className="flex items-start gap-3">
                <MapPin className="w-5 h-5 flex-shrink-0" />
                <span>{settings?.address || 'Lagos, Nigeria'}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-5 h-5 flex-shrink-0" />
                <span>{settings?.whatsappNumber ? `+${settings.whatsappNumber}` : '+234 814 710 6292'}</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-5 h-5 flex-shrink-0" />
                <a 
                  href={`mailto:${settings?.email || 'relentless.ng25@gmail.com'}`}
                  className="hover:text-white transition-colors"
                >
                  {settings?.email || 'relentless.ng25@gmail.com'}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-12 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest">
            © 2026 PredAtorE guild. All Rights Reserved.
          </p>
          <div className="flex gap-8 text-[10px] text-gray-500 uppercase tracking-widest">
            <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
