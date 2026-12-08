import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ProductService, GalleryService, DEFAULT_RELENTLESS_LOOKBOOK } from '../services/storeService';
import Hero from '../components/Hero';
import ProductCard from '../components/ProductCard';
import { Shield, Zap, Award, Instagram, ExternalLink, Settings as SettingsIcon, AlertCircle, RefreshCw } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const [products, setProducts] = useState<any[]>([]);
  const [gallery, setGallery] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const { settings } = useSettings();
  const { userRole } = useAuth();

  const handleRetry = useCallback(() => {
    setLoading(true);
    setLoadError('');
    setRetryToken(t => t + 1);
  }, []);

  useEffect(() => {
    setLoading(true);
    setLoadError('');

    const unsubscribeProducts = ProductService.subscribeToProducts(
      (data) => {
        setProducts(data);
        setLoading(false);
        setLoadError('');
      },
      8,
      (errMsg) => {
        setLoadError(errMsg);
        setLoading(false);
      }
    );

    const unsubscribeGallery = GalleryService.subscribeToGallery(
      (data) => {
        setGallery(data);
      },
      6,
      (errMsg) => {
        console.warn('Gallery fallback active:', errMsg);
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeGallery();
    };
  }, [retryToken]);

  const instagramHandle = (settings?.instagram || 'relentless.ng').replace('@', '');
  const instagramUrl = `https://instagram.com/${instagramHandle}`;

  const displayGallery = gallery.length > 0
    ? gallery
    : (settings?.instagramGallery && settings.instagramGallery.length > 0)
    ? settings.instagramGallery.map((url, idx) => ({
        id: `setting-${idx}`,
        imageUrl: url,
        username: instagramHandle
      }))
    : DEFAULT_RELENTLESS_LOOKBOOK;

  return (
    <div className="bg-white">
      <Hero />

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-6 md:px-10 py-16">
        <div className="flex justify-between items-end mb-8">
          <h2 className="text-[20px] font-display uppercase">Featured Gear</h2>
          <Link
            to="/collections/all"
            className="text-[12px] font-bold uppercase underline decoration-2 underline-offset-4 hover:opacity-70 transition-opacity"
          >
            View All
          </Link>
        </div>

        {loadError && (
          <div className="mb-8 p-6 bg-red-50 border-2 border-red-300 text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">{loadError}</span>
            </div>
            <button
              onClick={handleRetry}
              className="px-4 py-2 bg-black text-white text-xs font-black uppercase tracking-widest flex items-center gap-2 self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="editorial-grid">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="animate-pulse border border-gray-100">
                <div className="bg-brand-muted aspect-[3/4]"></div>
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-brand-muted w-3/4"></div>
                  <div className="h-4 bg-brand-muted w-1/4"></div>
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 && !loadError ? (
          <div className="bg-gray-50 border-2 border-dashed border-gray-200 p-12 text-center">
            <p className="text-sm font-black uppercase tracking-widest text-gray-500 mb-4">No products available yet.</p>
            <Link to="/collections/all" className="inline-block px-6 py-3 bg-black text-white text-xs font-black uppercase tracking-widest">
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="editorial-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Why Relentless */}
      <section className="bg-black text-white py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-12 text-center">
            <div className="space-y-4">
              <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <Zap className="w-8 h-8 text-white" />
              </div>
              <h4 className="text-xl font-black uppercase italic">High Performance</h4>
              <p className="text-gray-400 text-sm leading-relaxed">
                Engineered with advanced moisture-wicking fabrics to keep you cool and dry during the most intense workouts.
              </p>
            </div>
            <div className="space-y-4">
              <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <h4 className="text-xl font-black uppercase italic">Built to Last</h4>
              <p className="text-gray-400 text-sm leading-relaxed">
                Reinforced stitching and premium materials ensure your gear survives every rep, set, and session.
              </p>
            </div>
            <div className="space-y-4">
              <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <Award className="w-8 h-8 text-white" />
              </div>
              <h4 className="text-xl font-black uppercase italic">Premium Style</h4>
              <p className="text-gray-400 text-sm leading-relaxed">
                Minimalist, bold designs that look as good in the streets as they do in the gym.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Instagram Lookbook / Community Gallery */}
      {settings?.showInstagramSection !== false && (
        <section className="py-24 overflow-hidden border-t border-gray-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-black text-white mb-4">
              <Instagram className="w-6 h-6" />
            </div>
            <h3 className="text-3xl sm:text-4xl font-black tracking-tighter italic uppercase">Make a Statement</h3>
            <p className="text-gray-500 mt-2 text-sm max-w-md mx-auto">
              Tag <span className="font-bold text-black">@{instagramHandle}</span> on Instagram to be featured in our official community lookbook.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-brand-accent hover:text-black transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)]"
              >
                <Instagram className="w-3.5 h-3.5" />
                Follow @{instagramHandle}
                <ExternalLink className="w-3 h-3 ml-0.5" />
              </a>

              {userRole === 'admin' && (
                <Link
                  to="/admin/gallery"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-800 text-xs font-bold uppercase tracking-widest border border-gray-300 hover:bg-gray-200 transition-colors"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                  Manage Photos
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 px-2 max-w-[1800px] mx-auto">
            {displayGallery.slice(0, 6).map((item: any, i: number) => {
              const itemUser = (item.username || instagramHandle).replace('@', '');
              const itemLink = `https://instagram.com/${itemUser}`;

              return (
                <a
                  key={item.id || i}
                  href={itemLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aspect-square bg-gray-950 overflow-hidden group relative block"
                  title={`View @${itemUser} on Instagram`}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.caption || `Relentless fitness by @${itemUser}`}
                    className="w-full h-full object-cover grayscale contrast-105 group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500 cursor-pointer"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="flex items-center gap-1.5 text-white">
                      <Instagram className="w-3.5 h-3.5 text-brand-accent" />
                      <p className="text-[11px] font-black uppercase tracking-[0.15em] truncate">
                        @{itemUser}
                      </p>
                    </div>
                    {item.caption && (
                      <p className="text-[10px] text-gray-300 line-clamp-1 mt-0.5">
                        {item.caption}
                      </p>
                    )}
                    <span className="text-[9px] font-bold text-brand-accent uppercase tracking-wider mt-1 flex items-center gap-1">
                      View on Instagram <ExternalLink className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
