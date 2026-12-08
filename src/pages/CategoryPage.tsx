import { useState, useEffect, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Product,
  ProductService,
  PRODUCT_CATEGORIES,
  getProductCategories,
  normalizeCategorySlug,
  getTotalAvailableVariants
} from '../services/storeService';
import ProductCard from '../components/ProductCard';
import { motion, AnimatePresence } from 'motion/react';
import { Filter, SlidersHorizontal, ArrowLeft, X, Search, AlertCircle, RefreshCw } from 'lucide-react';

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'name-asc' | 'in-stock';

export default function CategoryPage() {
  const { categoryName } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  // Filter & Sort UI State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [searchText, setSearchText] = useState(initialQuery);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  useEffect(() => {
    setSearchText(searchParams.get('q') || '');
  }, [searchParams]);

  const slug = normalizeCategorySlug(categoryName || 'all');
  const isAllCollection = slug === 'all' || slug === '';

  const displayTitle = isAllCollection
    ? 'All Products'
    : (categoryName || 'Products')
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');

  useEffect(() => {
    setLoading(true);
    setLoadError('');

    const unsubscribe = ProductService.subscribeToProducts(
      (data) => {
        setAllProducts(data);
        setLoading(false);
        setLoadError('');
      },
      100,
      (errMsg) => {
        setLoadError(errMsg);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [retryToken]);

  // Reset extra filters when switching routes
  useEffect(() => {
    setSelectedCategories([]);
    setSelectedSizes([]);
    setSelectedColors([]);
    setInStockOnly(false);
    setMinPrice('');
    setMaxPrice('');
  }, [categoryName]);

  // Base products scoped by route category
  const categoryProducts = useMemo(() => {
    if (isAllCollection) return allProducts;
    return allProducts.filter(p =>
      getProductCategories(p).some(c => normalizeCategorySlug(c) === slug)
    );
  }, [allProducts, isAllCollection, slug]);

  // Available facets from categoryProducts
  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    categoryProducts.forEach(p => (p.sizes || []).forEach(s => set.add(s)));
    return Array.from(set);
  }, [categoryProducts]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    categoryProducts.forEach(p => (p.colors || []).forEach(c => set.add(c)));
    return Array.from(set);
  }, [categoryProducts]);

  // Apply Search + Filters + Sorting
  const filteredProducts = useMemo(() => {
    let list = [...categoryProducts];

    if (searchText.trim()) {
      const q = searchText.toLowerCase().trim();
      list = list.filter(p => {
        const cats = getProductCategories(p).join(' ').toLowerCase();
        const cols = (p.colors || []).join(' ').toLowerCase();
        return (
          p.name?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          cats.includes(q) ||
          cols.includes(q) ||
          p.sku?.toLowerCase().includes(q)
        );
      });
    }

    if (selectedCategories.length > 0) {
      list = list.filter(p =>
        getProductCategories(p).some(c =>
          selectedCategories.some(sc => normalizeCategorySlug(sc) === normalizeCategorySlug(c))
        )
      );
    }

    if (selectedSizes.length > 0) {
      list = list.filter(p => (p.sizes || []).some(s => selectedSizes.includes(s)));
    }

    if (selectedColors.length > 0) {
      list = list.filter(p => (p.colors || []).some(c => selectedColors.includes(c)));
    }

    if (inStockOnly) {
      list = list.filter(p => {
        const totalVar = getTotalAvailableVariants(p);
        return p.stockStatus === 'In Stock' && (totalVar === null || totalVar > 0);
      });
    }

    const minP = parseFloat(minPrice);
    if (!isNaN(minP) && minP >= 0) {
      list = list.filter(p => p.price >= minP);
    }
    const maxP = parseFloat(maxPrice);
    if (!isNaN(maxP) && maxP > 0) {
      list = list.filter(p => p.price <= maxP);
    }

    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => (a.price || 0) - (b.price || 0));
        break;
      case 'price-desc':
        list.sort((a, b) => (b.price || 0) - (a.price || 0));
        break;
      case 'name-asc':
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        break;
      case 'in-stock':
        list.sort((a, b) => {
          const aStock = a.stockStatus === 'In Stock' ? 1 : 0;
          const bStock = b.stockStatus === 'In Stock' ? 1 : 0;
          return bStock - aStock;
        });
        break;
      case 'newest':
      default:
        break;
    }

    return list;
  }, [categoryProducts, searchText, selectedCategories, selectedSizes, selectedColors, inStockOnly, minPrice, maxPrice, sortBy]);

  const activeFilterCount =
    selectedSizes.length +
    selectedColors.length +
    selectedCategories.length +
    (inStockOnly ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (searchText.trim() ? 1 : 0);

  const clearAllFilters = () => {
    setSelectedSizes([]);
    setSelectedColors([]);
    setSelectedCategories([]);
    setInStockOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSearchText('');
    if (searchParams.has('q')) {
      searchParams.delete('q');
      setSearchParams(searchParams);
    }
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter(i => i !== value) : [...list, value]);
  };

  const sortLabels: Record<SortOption, string> = {
    newest: 'Newest',
    'price-asc': 'Price: Low to High',
    'price-desc': 'Price: High to Low',
    'name-asc': 'Name: A–Z',
    'in-stock': 'In Stock First'
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest mb-4 hover:opacity-70 transition-opacity">
            <ArrowLeft className="w-3 h-3" /> Back to Home
          </Link>
          <h1 className="text-4xl xs:text-5xl sm:text-6xl font-black uppercase italic tracking-tighter leading-none">
            {displayTitle}
          </h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-4">
            Showing {filteredProducts.length} {filteredProducts.length === 1 ? 'Piece' : 'Relentless Pieces'}
            {searchText.trim() ? ` for "${searchText.trim()}"` : ''}
          </p>
        </div>

        <div className="w-full md:w-auto flex flex-wrap gap-3 sm:gap-4 relative">
          <button
            type="button"
            onClick={() => {
              setIsFilterOpen(prev => !prev);
              setIsSortOpen(false);
            }}
            className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 sm:px-6 py-3.5 border-2 border-black text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
              isFilterOpen || activeFilterCount > 0 ? 'bg-black text-white' : 'bg-white text-black hover:bg-black hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          <div className="relative flex-1 md:flex-none">
            <button
              type="button"
              onClick={() => {
                setIsSortOpen(prev => !prev);
                setIsFilterOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 sm:px-6 py-3.5 border-2 border-black text-[10px] font-black uppercase tracking-widest hover:bg-black hover:text-white transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Sort: {sortLabels[sortBy]}</span>
            </button>

            <AnimatePresence>
              {isSortOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="absolute right-0 mt-2 w-56 bg-white border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] z-30"
                >
                  {(Object.keys(sortLabels) as SortOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSortBy(opt);
                        setIsSortOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 text-[11px] font-black uppercase tracking-widest border-b border-gray-100 last:border-b-0 transition-colors ${
                        sortBy === opt ? 'bg-brand-accent text-black' : 'hover:bg-gray-100'
                      }`}
                    >
                      {sortLabels[opt]}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      <AnimatePresence>
        {isFilterOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-10"
          >
            <div className="bg-gray-50 border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-6">
              <div className="flex justify-between items-center border-b border-gray-200 pb-4">
                <h2 className="text-sm font-black uppercase tracking-widest">Refine Collection</h2>
                <div className="flex items-center gap-4">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="text-[10px] font-black uppercase tracking-widest underline text-red-600"
                    >
                      Clear All
                    </button>
                  )}
                  <button type="button" onClick={() => setIsFilterOpen(false)} aria-label="Close filters">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Keyword Search */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Search Keyword</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Name, colour, SKU..."
                      className="w-full pl-9 pr-3 py-2.5 bg-white border-2 border-black text-xs font-bold focus:outline-none"
                    />
                  </div>
                </div>

                {/* Price Range */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Price Range (₦)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="Min"
                      className="w-1/2 p-2.5 bg-white border-2 border-black text-xs font-bold focus:outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="Max"
                      className="w-1/2 p-2.5 bg-white border-2 border-black text-xs font-bold focus:outline-none"
                    />
                  </div>
                </div>

                {/* Availability */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Availability</label>
                  <label className="flex items-center gap-3 p-2.5 bg-white border-2 border-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                      className="w-4 h-4 accent-black"
                    />
                    <span className="text-xs font-black uppercase tracking-wider">In Stock Only</span>
                  </label>
                </div>

                {/* Sizes */}
                {availableSizes.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Sizes</label>
                    <div className="flex flex-wrap gap-1.5">
                      {availableSizes.map(size => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => toggleItem(selectedSizes, setSelectedSizes, size)}
                          className={`px-3 py-1.5 text-[11px] font-black uppercase border-2 transition-colors ${
                            selectedSizes.includes(size) ? 'bg-black text-white border-black' : 'bg-white border-gray-300 hover:border-black'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Category Chips (on All Products) */}
              {isAllCollection && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Categories</label>
                  <div className="flex flex-wrap gap-2">
                    {PRODUCT_CATEGORIES.map(cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleItem(selectedCategories, setSelectedCategories, cat)}
                        className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider border-2 transition-colors ${
                          selectedCategories.includes(cat) ? 'bg-black text-white border-black' : 'bg-white border-gray-300 hover:border-black'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Color Chips */}
              {availableColors.length > 0 && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Colours</label>
                  <div className="flex flex-wrap gap-2">
                    {availableColors.map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => toggleItem(selectedColors, setSelectedColors, color)}
                        className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider border-2 transition-colors ${
                          selectedColors.includes(color) ? 'bg-black text-white border-black' : 'bg-white border-gray-300 hover:border-black'
                        }`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error State */}
      {loadError && (
        <div className="mb-8 p-6 bg-red-50 border-2 border-red-300 text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider">{loadError}</span>
          </div>
          <button
            onClick={() => setRetryToken(t => t + 1)}
            className="px-4 py-2 bg-black text-white text-xs font-black uppercase tracking-widest flex items-center gap-2 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 p-12 sm:p-20 text-center">
          <h3 className="text-xl font-black uppercase italic tracking-tighter mb-2">No Products Found</h3>
          <p className="text-gray-500 text-sm uppercase tracking-widest mb-8">
            {activeFilterCount > 0
              ? 'No items matched your current filters. Try adjusting or clearing them.'
              : "We're currently restocking this collection. Check back soon!"}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-8 py-4 border-2 border-black font-black uppercase tracking-widest text-xs hover:bg-black hover:text-white transition-colors"
              >
                Clear Filters
              </button>
            )}
            <Link
              to="/collections/all"
              className="inline-block px-10 py-4 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-colors"
            >
              Explore All
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 sm:gap-x-8 gap-y-10 sm:gap-y-16">
          {filteredProducts.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.04, 0.3) }}
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </div>
      )}

      {/* SEO / Content Section */}
      <div className="mt-24 pt-24 border-t-2 border-black">
        <div className="max-w-3xl">
          <h2 className="text-3xl font-black uppercase italic tracking-tighter mb-6">Engineered for {displayTitle}</h2>
          <p className="text-gray-600 leading-relaxed font-medium">
            Our {displayTitle} collection is designed with the relentless athlete in mind.
            Every stitch, fabric choice, and cut is optimized for performance, durability, and a bold aesthetic that makes a statement.
            Whether you're hitting the gym or the streets, Relentless.ng ensures you perform at your peak without compromising on style.
          </p>
        </div>
      </div>
    </div>
  );
}
